import "server-only";
import {prisma} from "@/prisma/prisma-client";
import {buildLifecycleMail} from "@/src/shared/lib/lifecycle-email";

const slots = ["cart_ru","restock_de"] as const;
type Slot = typeof slots[number];
type Result = "accepted"|"failed"|"uncertain";
const fixedProduct = {id:514,name:"Chergui",brand:"Serge Lutens"};
const fixture = {
  cart_ru:()=>buildLifecycleMail("cart","ru",[fixedProduct]),
  restock_de:()=>buildLifecycleMail("restock","de",[fixedProduct]),
};

function proofMessage(slot:Slot) {
  const mail=fixture[slot]();
  const notice=slot==="cart_ru" ? "Тестовое письмо. Корзина не изменена; товар приведён только для примера."
    : "Testmail. Diese Nachricht meldet keinen tatsächlichen Wareneingang; der Artikel dient nur als Beispiel.";
  return {...mail,subject:"[TEST] "+mail.subject,text:notice+"\n\n"+mail.text,
    html:mail.html.replace('<h1 ', '<p style="font-size:13px;font-weight:600;margin:0 0 15px">'+notice+'</p><h1 ')};
}

async function claim(slot:Slot) {
  // Fixed SQL column per allowed slot. No request-body data can select a target.
  return slot==="cart_ru" ? prisma.$queryRaw<{recipient:string}[]>`
    UPDATE europerfume_internal.lifecycle_owner_mail_proof SET cart_ru='claimed'
    WHERE id=1 AND cart_ru='pending' AND expires_at>now() AND recipient IS NOT NULL AND restock_de<>'claimed' RETURNING recipient`
    : prisma.$queryRaw<{recipient:string}[]>`
    UPDATE europerfume_internal.lifecycle_owner_mail_proof SET restock_de='claimed'
    WHERE id=1 AND restock_de='pending' AND expires_at>now() AND recipient IS NOT NULL AND cart_ru<>'claimed' RETURNING recipient`;
}
async function finish(slot:Slot, result:Result) {
  if(slot==="cart_ru") {
    await prisma.$executeRaw`UPDATE europerfume_internal.lifecycle_owner_mail_proof SET cart_ru=${result},
      recipient=CASE WHEN restock_de='pending' THEN recipient ELSE NULL END WHERE id=1 AND cart_ru='claimed'`;
  } else {
    await prisma.$executeRaw`UPDATE europerfume_internal.lifecycle_owner_mail_proof SET restock_de=${result},
      recipient=CASE WHEN cart_ru='pending' THEN recipient ELSE NULL END WHERE id=1 AND restock_de='claimed'`;
  }
}
async function expire() {
  await prisma.$executeRaw`UPDATE europerfume_internal.lifecycle_owner_mail_proof SET recipient=NULL,
    cart_ru=CASE WHEN cart_ru='pending' THEN 'expired' WHEN cart_ru='claimed' THEN 'uncertain' ELSE cart_ru END,
    restock_de=CASE WHEN restock_de='pending' THEN 'expired' WHEN restock_de='claimed' THEN 'uncertain' ELSE restock_de END
    WHERE id=1 AND expires_at<now()-interval '1 minute' AND recipient IS NOT NULL`;
}

export async function runOwnerLifecycleMailProof() {
  const key=process.env.RESEND_API_KEY;
  if(process.env.VERCEL_ENV!=="production" || !key || process.env.EP_LIFECYCLE_MODE==="live") return;
  await expire();
  for(const slot of slots) {
    const [claimed]=await claim(slot);
    if(!claimed) continue;
    let result:Result="uncertain";
    try {
      const response=await fetch("https://api.resend.com/emails",{
        method:"POST",headers:{Authorization:`Bearer ${key}`,"Content-Type":"application/json","Idempotency-Key":`ep-owner-lifecycle-proof-dec21-2026-${slot}-v1`},
        body:JSON.stringify({from:"Euro Perfume <info@euro-perfume.com>",to:[claimed.recipient],...proofMessage(slot)}),
        signal:AbortSignal.timeout(6000),
      });
      if(response.ok) {
        const receipt=await response.json();
        if(typeof receipt?.id==="string" && receipt.id.length>0 && receipt.id.length<=128) result="accepted";
      } else if(response.status < 500) result="failed";
    } catch { /* No automatic retry when acceptance cannot be verified. */ }
    await finish(slot,result);
    if(slot==="cart_ru") await new Promise(resolve=>setTimeout(resolve,575));
  }
}

/** One separately approved DE redesign test; never changes the original two proof slots. */
export async function runOwnerRestockDesignProof() {
  const key=process.env.RESEND_API_KEY;
  if(process.env.VERCEL_ENV!=="production" || !key || process.env.EP_LIFECYCLE_MODE==="live") return;
  await prisma.$executeRaw`UPDATE europerfume_internal.lifecycle_owner_restock_design_proof SET recipient=NULL,
     status=CASE WHEN status='pending' THEN 'expired' ELSE 'uncertain' END
     WHERE id=1 AND ((status='pending' AND expires_at<=now()) OR (status='claimed' AND claimed_at<now()-interval '1 minute'))`;
  // Claim once and remove the address in the same statement; retain only outcome in the DB.
  const [target]=await prisma.$queryRaw<{recipient:string}[]>`
    WITH permit AS (
      SELECT id,recipient FROM europerfume_internal.lifecycle_owner_restock_design_proof
      WHERE id=1 AND status='pending' AND recipient IS NOT NULL AND expires_at>now() FOR UPDATE
    )
    UPDATE europerfume_internal.lifecycle_owner_restock_design_proof proof
    SET status='claimed',recipient=NULL,claimed_at=now() FROM permit
    WHERE proof.id=permit.id AND proof.status='pending' RETURNING permit.recipient`;
  if(!target) return;
  let result:Result="uncertain";
  try {
    const response=await fetch("https://api.resend.com/emails",{
      method:"POST", headers:{Authorization:`Bearer ${key}`,"Content-Type":"application/json","Idempotency-Key":"ep-owner-restock-design-proof-dec21-2026-v2"},
      body:JSON.stringify({from:"Euro Perfume <info@euro-perfume.com>",to:[target.recipient],...proofMessage("restock_de")}),
      signal:AbortSignal.timeout(6000),
    });
    if(response.ok) {
      const receipt=await response.json();
      if(typeof receipt?.id==="string" && receipt.id.length>0 && receipt.id.length<=128) result="accepted";
    } else if(response.status < 500) result="failed";
  } catch { /* No retry, even if the provider receipt is lost. */ }
  await prisma.$executeRaw`UPDATE europerfume_internal.lifecycle_owner_restock_design_proof SET status=${result} WHERE id=1 AND status='claimed'`;
}

function taupeProofMessage() {
  const mail=fixture.restock_de();
  const notice="Testmail · Beispielartikel";
  return {...mail,subject:"[TEST] "+mail.subject,text:notice+"\n\n"+mail.text,
    html:mail.html.replace('<h1 ', '<p style="font-size:12px;margin:0 0 12px">'+notice+'</p><h1 ')};
}

/** Third approval, dedicated one-shot permit; no access to either older proof row. */
export async function runOwnerRestockTaupeProof() {
  const key=process.env.RESEND_API_KEY;
  if(process.env.VERCEL_ENV!=="production" || !key || process.env.EP_LIFECYCLE_MODE==="live") return;
  await prisma.$executeRaw`UPDATE europerfume_internal.lifecycle_owner_restock_taupe_proof SET recipient=NULL,
     status=CASE WHEN status='pending' THEN 'expired' ELSE 'uncertain' END
     WHERE id=1 AND ((status='pending' AND expires_at<=now()) OR (status='claimed' AND claimed_at<now()-interval '1 minute'))`;
  // Claim once and remove the address in the same statement; retain only outcome in the DB.
  const [target]=await prisma.$queryRaw<{recipient:string}[]>`
    WITH permit AS (
      SELECT id,recipient FROM europerfume_internal.lifecycle_owner_restock_taupe_proof
      WHERE id=1 AND status='pending' AND recipient IS NOT NULL AND expires_at>now() FOR UPDATE
    )
    UPDATE europerfume_internal.lifecycle_owner_restock_taupe_proof proof
    SET status='claimed',recipient=NULL,claimed_at=now() FROM permit
    WHERE proof.id=permit.id AND proof.status='pending' RETURNING permit.recipient`;
  if(!target) return;
  let result:Result="uncertain";
  try {
    const response=await fetch("https://api.resend.com/emails",{
      method:"POST", headers:{Authorization:`Bearer ${key}`,"Content-Type":"application/json","Idempotency-Key":"ep-owner-restock-taupe-proof-dec21-2026-v3"},
      body:JSON.stringify({from:"Euro Perfume <info@euro-perfume.com>",to:[target.recipient],...taupeProofMessage()}),
      signal:AbortSignal.timeout(6000),
    });
    if(response.ok) {
      const receipt=await response.json();
      if(typeof receipt?.id==="string" && receipt.id.length>0 && receipt.id.length<=128) result="accepted";
    } else if(response.status < 500) result="failed";
  } catch { /* No retry, even if the provider receipt is lost. */ }
  await prisma.$executeRaw`UPDATE europerfume_internal.lifecycle_owner_restock_taupe_proof SET status=${result} WHERE id=1 AND status='claimed'`;
}

function shopifyProofMessage(){
 const mail=fixture.restock_de();
 const notice="Testmail · Beispielartikel";
 return {...mail,subject:"[TEST] "+mail.subject,text:notice+"\n\n"+mail.text,
   html:mail.html
    // Keep this one owner-approved preview in the default dark palette, even
    // when the mail client ignores prefers-color-scheme. Do not recolor the
    // fixed wordmark, CTA or the separate white social strip.
    .replace('body style="margin:0;padding:0;background:#edeef0"', 'body style="margin:0;padding:0;background:#242424"')
    .replace(/(<table class="ep-restock-frame"[^>]+bgcolor=")#ffffff("[^>]+background:)#ffffff/, '$1#1b1b1b$2#1b1b1b')
    .replace(/(<td class="ep-restock-footer"[^>]+bgcolor=")#fafafa("[^>]+background:)#fafafa/, '$1#efefef$2#efefef')
    .replace('<h1 ', '<p style="font-size:12px;margin:0 0 10px;color:#dfdbd3">'+notice+'</p><h1 ')};
}
// An independent owner-only permit. All older receipts/rows remain immutable.
export async function runOwnerRestockShopifyProof() {
  const key=process.env.RESEND_API_KEY;
  if(process.env.VERCEL_ENV!=="production" || !key || process.env.EP_LIFECYCLE_MODE==="live") return;
  await prisma.$executeRaw`UPDATE europerfume_internal.lifecycle_owner_restock_shopify_proof SET recipient=NULL,
     status=CASE WHEN status='pending' THEN 'expired' ELSE 'uncertain' END
     WHERE id=1 AND ((status='pending' AND expires_at<=now()) OR (status='claimed' AND claimed_at<now()-interval '1 minute'))`;
  // Claim once and remove the address in the same statement; retain only outcome in the DB.
  const [target]=await prisma.$queryRaw<{recipient:string}[]>`
    WITH permit AS (
      SELECT id,recipient FROM europerfume_internal.lifecycle_owner_restock_shopify_proof
      WHERE id=1 AND status='pending' AND recipient IS NOT NULL AND expires_at>now() FOR UPDATE
    )
    UPDATE europerfume_internal.lifecycle_owner_restock_shopify_proof proof
    SET status='claimed',recipient=NULL,claimed_at=now() FROM permit
    WHERE proof.id=permit.id AND proof.status='pending' RETURNING permit.recipient`;
  if(!target) return;
  let result:Result="uncertain";
  try {
    const response=await fetch("https://api.resend.com/emails",{
      method:"POST", headers:{Authorization:`Bearer ${key}`,"Content-Type":"application/json","Idempotency-Key":"ep-owner-restock-shopify-proof-dec21-2026-v4"},
      body:JSON.stringify({from:"Euro Perfume <info@euro-perfume.com>",to:[target.recipient],...shopifyProofMessage()}),
      signal:AbortSignal.timeout(6000),
    });
    if(response.ok) {
      const receipt=await response.json();
      if(typeof receipt?.id==="string" && receipt.id.length>0 && receipt.id.length<=128) result="accepted";
    } else if(response.status < 500) result="failed";
  } catch { /* No retry, even if the provider receipt is lost. */ }
  await prisma.$executeRaw`UPDATE europerfume_internal.lifecycle_owner_restock_shopify_proof SET status=${result} WHERE id=1 AND status='claimed'`;
}
