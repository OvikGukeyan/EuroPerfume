import "server-only";
import { createHash, randomBytes, randomInt } from "node:crypto";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/prisma/prisma-client";
import { buildJardinMail } from "../lib/jardin-mail";
import {bindJardinGuestHold,lockAndExpireJardinGuestHolds,takeJardinGuestHold} from "./jardin-guest-hold";
import { marketingOptOutToken } from "./marketing-optout";

type Percentage = 5 | 10 | 15;
type Settings = { mode: "staging" | "live"; origin: string };
type Award = { status: "awarded"; percent: Percentage; delivery: "queued" | "sent" };
export type ClaimResult = Award | { status: "verify-email" | "sold-out" | "disabled" | "no-intent" | "expired" | "limited" };
const productionOrigin = "https://euro-perfume-inky.vercel.app";
const sender = "Euro Perfume <info@euro-perfume.com>";

export function jardinSettings(): Settings | null {
  if (process.env.JARDIN_CAMPAIGN_ENABLED !== "1" ||
      process.env.JARDIN_CAMPAIGN_SCOPE !== "FULL_PRICE" ||
      process.env.JARDIN_CAMPAIGN_STACKING !== "NONE") return null;
  const mode = process.env.JARDIN_CAMPAIGN_MODE;
  const raw = process.env.JARDIN_CAMPAIGN_ORIGIN ?? "";
  let origin: string;
  try { origin = new URL(raw).origin; } catch { return null; }
  if (origin !== raw) return null;
  if (mode === "live" && process.env.VERCEL_ENV === "production" &&
      origin === productionOrigin && process.env.RESEND_API_KEY) return { mode,origin };
  if (mode !== "staging" || process.env.VERCEL_ENV === "production" ||
      origin === productionOrigin || !process.env.DATABASE_URL) return null;
  const dbFingerprint = createHash("sha256").update(process.env.DATABASE_URL).digest("hex");
  return dbFingerprint === process.env.JARDIN_STAGING_DATABASE_SHA256 ? { mode,origin } : null;
}

type Db = Prisma.TransactionClient;
export async function saveJardinSignupIntent(tx: Db,userId: number,ticket?:string) {
  if (!jardinSettings() || !await bindJardinGuestHold(tx,userId,ticket)) return;
  await tx.$executeRaw`INSERT INTO europerfume_internal.jardin_intent (user_id)
    VALUES (${userId}) ON CONFLICT (user_id) DO NOTHING`;
}

export async function claimJardinAward(userId: number, viaSignup: boolean, _requestedLocale: string | null = null, guestTicket?:string|null): Promise<ClaimResult> {
  const cfg = jardinSettings();
  if (!cfg) return {status:"disabled"};
  if (!Number.isSafeInteger(userId) || userId < 1) return {status:"verify-email"};
  let phase = "transaction-start";
  const result = await prisma.$transaction(async tx => {
    phase = "verified-account";
    const [user] = await tx.$queryRaw<{email:string; verified: Date|null; opted_in:boolean}[]>`
      SELECT u.email, u.verified, (c."marketingConfirmedAt" IS NOT NULL AND c."marketingWithdrawnAt" IS NULL) AS opted_in FROM public."User" u
      LEFT JOIN public."AccountConsent" c ON c."userId"=u.id WHERE u.id=${userId} FOR UPDATE OF u`;
    if (!user?.verified) return {status:"verify-email"} as const;
    phase = "signup-intent";
    if (viaSignup) {
      const intent = await tx.$queryRaw<{user_id:number}[]>`
        SELECT user_id FROM europerfume_internal.jardin_intent WHERE user_id=${userId}`;
      if (!intent.length) return {status:"no-intent"} as const;
    }
    phase = "existing-award";
    const [prior] = await tx.$queryRaw<{percentage:Percentage; delivered:boolean}[]>`
      SELECT a.percentage, (m.accepted_at IS NOT NULL OR m.captured_at IS NOT NULL) AS delivered
      FROM europerfume_internal.jardin_award a JOIN europerfume_internal.jardin_outbox m USING(user_id)
      WHERE a.user_id=${userId}`;
    if (prior) return {status:"awarded",percent:prior.percentage,delivery:prior.delivered?"sent":"queued"} as const;

    // Single deterministic pool lock order, acquired after the canonical account lock.
    phase = "pool-lock";
    await lockAndExpireJardinGuestHolds(tx);
    const hold=await takeJardinGuestHold(tx,userId,guestTicket,!viaSignup);
    if(hold==="expired"||hold==="unavailable")return {status:"expired"} as const;
    let percentage:Percentage;
    if(hold!==null)percentage=hold;
    else {
      const pool = await tx.$queryRaw<{percentage:Percentage;remaining:number}[]>`
        SELECT percentage,remaining FROM europerfume_internal.jardin_pool ORDER BY percentage FOR UPDATE`;
      const total = pool.reduce((sum,tier)=>sum+Number(tier.remaining),0);
      if (!total) {
        const [inventory]=await tx.$queryRaw<{held:boolean}[]>`SELECT
          EXISTS(SELECT 1 FROM europerfume_internal.jardin_guest_hold WHERE state='held') AS held`;
        return {status:inventory.held?"limited":"sold-out"} as const;
      }
      let slot = randomInt(total);
      const tier = pool.find(item => { if(slot<Number(item.remaining))return true; slot-=Number(item.remaining); return false; });
      if (!tier) throw Error("JARDIN_INVENTORY");
      percentage=Number(tier.percentage) as Percentage;
      phase = "pool-reserve";
      const reserved = await tx.$queryRaw<{percentage:number}[]>`UPDATE europerfume_internal.jardin_pool SET remaining=remaining-1
        WHERE percentage=${percentage} AND remaining>0 RETURNING percentage`;
      if (reserved.length !== 1 || Number(reserved[0].percentage) !== percentage) throw Error("JARDIN_INVENTORY");
    }

    phase = "code-generation";
    const code = "JARDIN-" + randomBytes(10).toString("hex").toUpperCase();

    phase = "promo-code";
    await tx.promoCode.create({data:{code,discount:percentage,isActive:true,disposable:false,expiresAt:null}});
    phase = "coupon-policy";
    await tx.couponPolicy.create({data:{code,kind:`JARDIN:${userId}`,perUserLimit:1,globalLimit:1,endsAt:null}});
    phase = "award-record";
    await tx.$executeRaw`INSERT INTO europerfume_internal.jardin_award (user_id,percentage,code)
      VALUES (${userId},${percentage},${code})`;
    phase = "email-render";
    const message = buildJardinMail({percentage:percentage,code,origin:cfg.origin});
    let enriched = null;
    if (user.opted_in) {
      let unsubscribeUrl: string | null = null;
      try {
        unsubscribeUrl = `${cfg.origin}/de/newsletter/leave?token=${encodeURIComponent(marketingOptOutToken(userId))}`;
      } catch { /* No valid opt-out link: still deliver the earned code without recommendations. */ }
      if (unsubscribeUrl) {
        phase = "opted-in-products";
        const products = await tx.$queryRaw<{id:number;name:string;brand:string;image:string}[]>`
          SELECT p.id,p.name,b.name AS brand,p."imageUrl"[1] AS image
          FROM public."Product" p JOIN public."Brand" b ON b.id=p."brandId"
          JOIN public."ProductGroup" g ON g.id=p."productGroupId"
          WHERE p.id IN (92,184,369,389)
          AND p.available AND p."isBestseller" AND p."bottleParentId" IS NULL AND g."onTap"
          AND (p."discountPrice" IS NULL OR p."discountPrice"=0) AND NOT p."promotionExcluded"
          AND (p."dayOfferEndsAt" IS NULL OR p."dayOfferEndsAt"<=now())
          AND COALESCE(p."imageUrl"[1],'')<>''
          ORDER BY p.id`;
        if (products.length) enriched = buildJardinMail({percentage:percentage,code,origin:cfg.origin,products,unsubscribeUrl});
      }
    }
    phase = "outbox-record";
    await tx.$executeRaw`INSERT INTO europerfume_internal.jardin_outbox (user_id,recipient,locale,subject,body,html,promotional_body,promotional_html)
      VALUES (${userId},${user.email},'de',${message.subject},${message.text},${message.html},${enriched?.text??null},${enriched?.html??null})`;
    phase = "transaction-commit";
    return {status:"awarded",percent:percentage,delivery:"queued"} as const;
  },{maxWait:5000,timeout:12000}).catch(error=>{
    console.error("[jardin] award stage:",phase,jardinSafeError(error));
    throw error;
  });
  if (result.status !== "awarded" || result.delivery==="sent") return result;
  return { ...result, delivery:(await dispatchJardinMail(userId,cfg).catch(()=>false)) ? "sent" : "queued" };
}

export function jardinSafeError(error: unknown): string {
  if (error === null || typeof error !== "object") return "unexpected";
  if ("code" in error && typeof error.code === "string" &&
    (/^P[0-9]{4}$/.test(error.code) || ["ERR_INVALID_ARG_TYPE","ERR_OUT_OF_RANGE"].includes(error.code))) return error.code;
  if (error instanceof Error && error.message === "JARDIN_INVENTORY") return "inventory-invariant";
  if (error instanceof TypeError) return "type-error";
  if (error instanceof RangeError) return "range-error";
  if ("name" in error && typeof error.name === "string" &&
    ["DriverAdapterError","PrismaClientValidationError","PrismaClientUnknownRequestError","PrismaClientInitializationError"].includes(error.name)) return error.name;
  return "unexpected";
}

type Job = {recipient:string;subject:string;body:string;html:string};
async function dispatchJardinMail(userId:number,cfg:Settings):Promise<boolean> {
  const [job] = await prisma.$queryRaw<Job[]>`
    WITH leased AS (
      UPDATE europerfume_internal.jardin_outbox m
      SET lease_until=now()+interval '2 minutes',first_attempt_at=coalesce(m.first_attempt_at,now())
      FROM europerfume_internal.jardin_award a JOIN public."PromoCode" p ON p.code=a.code
      JOIN public."User" u ON u.id=a.user_id
      LEFT JOIN public."AccountConsent" c ON c."userId"=u.id
      WHERE m.user_id=${userId} AND m.user_id=a.user_id AND m.recipient=u.email
        AND u.verified IS NOT NULL AND p."isActive" AND (p."expiresAt" IS NULL OR p."expiresAt">now())
        AND m.accepted_at IS NULL AND m.captured_at IS NULL
        AND (m.lease_until IS NULL OR m.lease_until<now())
        AND (m.first_attempt_at IS NULL OR m.first_attempt_at>now()-interval '23 hours')
      RETURNING m.recipient,m.subject,
        CASE WHEN c."marketingConfirmedAt" IS NOT NULL AND c."marketingWithdrawnAt" IS NULL THEN coalesce(m.promotional_body,m.body) ELSE m.body END AS body,
        CASE WHEN c."marketingConfirmedAt" IS NOT NULL AND c."marketingWithdrawnAt" IS NULL THEN coalesce(m.promotional_html,m.html) ELSE m.html END AS html
    ) SELECT * FROM leased`;
  if (!job) return false;
  if (cfg.mode==="staging") {
    // No provider call in staging. Local tests can capture the rendered payload.
    await prisma.$executeRaw`UPDATE europerfume_internal.jardin_outbox SET captured_at=now(),lease_until=NULL
      WHERE user_id=${userId} AND captured_at IS NULL`;
    return true;
  }
  // The installed SDK predates support for the option; use Resend's documented HTTP header.
  const response=await fetch("https://api.resend.com/emails",{
    method:"POST",headers:{
      Authorization:`Bearer ${process.env.RESEND_API_KEY}`,"Content-Type":"application/json",
      "Idempotency-Key":`ep-jardin-${userId}-v1`
    },body:JSON.stringify({from:sender,to:[job.recipient],subject:job.subject,text:job.body,html:job.html}),signal:AbortSignal.timeout(6000),
  });
  if(!response.ok)return false;
  const receipt:unknown=await response.json();
  if(!receipt || typeof receipt!=="object" || !("id" in receipt) || typeof receipt.id!=="string" || !receipt.id)return false;
  await prisma.$executeRaw`UPDATE europerfume_internal.jardin_outbox SET accepted_at=now(),provider_id=${receipt.id},lease_until=NULL,recipient='',body='',html='',promotional_body=NULL,promotional_html=NULL
    WHERE user_id=${userId} AND accepted_at IS NULL`;
  return true;
}

export async function runJardinOutbox() {
  const cfg=jardinSettings();
  if (!cfg) return {status:"disabled",accepted:0};
  await prisma.$transaction(tx=>lockAndExpireJardinGuestHolds(tx),{maxWait:5000,timeout:12000});
  // Recover verified signup intents if the verification request died before allocation.
  const pendingSignup=await prisma.$queryRaw<{user_id:number}[]>`
    SELECT i.user_id FROM europerfume_internal.jardin_intent i
     JOIN public."User" u ON u.id=i.user_id
     LEFT JOIN europerfume_internal.jardin_award a ON a.user_id=i.user_id
    WHERE a.user_id IS NULL AND u.verified IS NOT NULL
       AND NOT EXISTS(SELECT 1 FROM europerfume_internal.jardin_guest_hold h WHERE h.user_id=i.user_id AND h.state='released')
       AND (EXISTS(SELECT 1 FROM europerfume_internal.jardin_pool WHERE remaining>0)
         OR EXISTS(SELECT 1 FROM europerfume_internal.jardin_guest_hold h WHERE h.user_id=i.user_id AND h.state='held'))
    ORDER BY u.verified,i.user_id LIMIT 4`;
  const recovered=await Promise.all(pendingSignup.map(x=>claimJardinAward(x.user_id,true).catch(()=>null)));
  const jobs=await prisma.$queryRaw<{user_id:number}[]>`
    SELECT m.user_id FROM europerfume_internal.jardin_outbox m
      JOIN europerfume_internal.jardin_award a USING (user_id)
      JOIN public."PromoCode" p ON p.code=a.code
      JOIN public."User" u ON u.id=a.user_id
    WHERE m.accepted_at IS NULL AND m.captured_at IS NULL AND m.recipient=u.email
      AND u.verified IS NOT NULL AND p."isActive" AND (p."expiresAt" IS NULL OR p."expiresAt">now())
      AND (m.lease_until IS NULL OR m.lease_until<now())
      AND (m.first_attempt_at IS NULL OR m.first_attempt_at>now()-interval '23 hours')
    ORDER BY m.first_attempt_at NULLS FIRST, m.user_id LIMIT 8`;
  const result=await Promise.all(jobs.map(x=>dispatchJardinMail(x.user_id,cfg).catch(()=>false)));
  return {status:"ok",accepted:result.filter(Boolean).length,recovered:recovered.filter(x=>x?.status==="awarded").length};
}
