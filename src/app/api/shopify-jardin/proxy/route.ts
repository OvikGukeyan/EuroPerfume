import {NextResponse} from "next/server";
import {randomUUID} from "node:crypto";
import {z} from "zod";
import {isLocale,isUuid,proxyIdentity} from "@/src/shared/server-lib/shopify-jardin/rules";
import {confirmedShopifyEmail,ensureShopifyCode} from "@/src/shared/server-lib/shopify-jardin/providers";
import {active,activeBootstrap,bind,hold,recordUniqueDiscount,reservation,type Row} from "@/src/shared/server-lib/shopify-jardin/store";

import {campaignConfig,campaignBootstrapEvidence,campaignReadinessEvidence,storefrontOriginAllowed,type BootstrapEvidence} from "@/src/shared/server-lib/shopify-jardin/flow";

export const runtime="nodejs";
export const maxDuration=35;
const bodySchema=z.object({
 action:z.enum(["catch","claim"]),token:z.string().refine(isUuid).optional(),clientId:z.string().refine(isUuid).optional(),
 locale:z.custom<"de"|"en"|"ru">(isLocale),
}).strict();
const reply=(body:object,status=200)=>NextResponse.json(body,{status,headers:{"cache-control":"private, no-store","x-content-type-options":"nosniff"}});
const responseFor=(r:Row,state:"held"|"needs_account"|"awarded"|"already",bootstrap=false)=>reply({
 state,percentage:r.percentage,
 ...(state==="held"||state==="needs_account"||state==="awarded"?{token:r.token,expiresAt:r.expires_at.toISOString()}:{}),
 ...(state==="awarded"||state==="already"?bootstrap?{delivery:"not_sent",handoff:"qa_native_no_mail"}:{delivery:"pending",handoff:"shopify_issued"}:{})
});
const previouslyClaimed=(r:Row,bootstrap=false)=>{
 if(r.phase==="minting")return responseFor(r,"held");
 return responseFor(r,"awarded",bootstrap);
};

type Config=NonNullable<ReturnType<typeof campaignConfig>>;
const bootstrapRequested=()=>process.env.EP_SHOPIFY_JARDIN_BOOTSTRAP==="yes";
async function permitBootstrap(config:Config,proof:BootstrapEvidence|null,who:string|null){
 if(!proof||proof.customerId!==who||config.mode!=="test"||!await activeBootstrap(config.shop,proof))return false;
 const email=await confirmedShopifyEmail(config,who);
 return !!email && email.trim().toLowerCase()===config.testEmail;
}

// Read-only gate. GET never reserves, creates a code or dispatches anything.
export async function GET(request:Request){
 const config=campaignConfig(process.env);
 if(!config||!storefrontOriginAllowed(request.headers.get("origin"),config))
  return reply({state:"inactive"});
 const principal=proxyIdentity(new URL(request.url),config.clientSecret,config.shop);
 if(!principal)return reply({state:"inactive"});
 try{
  const ready=bootstrapRequested()
   ? await permitBootstrap(config,campaignBootstrapEvidence(process.env,config),principal.customerId)
   : campaignReadinessEvidence(process.env,config)&&await active(config.shop);
  return reply({state:ready?"ready":"inactive"});
 }catch{
  return reply({state:"inactive"});
 }
}

export async function POST(request:Request){
 const config=campaignConfig(process.env);
 const bootstrap=bootstrapRequested();
 if(!config||(!bootstrap&&!campaignReadinessEvidence(process.env,config)))return reply({state:"inactive"});
 if(!storefrontOriginAllowed(request.headers.get("origin"),config))return reply({state:"inactive"},403);
 if(!/^application\/json(?:\s*;|$)/i.test(request.headers.get("content-type")||""))return reply({state:"inactive"},415);
 const principal=proxyIdentity(new URL(request.url),config.clientSecret,config.shop);
 if(!principal)return reply({state:"inactive"},403);
 if(Number(request.headers.get("content-length")||0)>1536)return reply({state:"inactive"},413);
 let data:string;
 try{data=await request.text();}catch{return reply({state:"inactive"},400);}
 if(data.length>1536)return reply({state:"inactive"},413);
 let raw:unknown;try{raw=JSON.parse(data);}catch{return reply({state:"inactive"},400);}
 const parsed=bodySchema.safeParse(raw);
 if(!parsed.success)return reply({state:"inactive"},400);
 const input=parsed.data;const who=principal.customerId;
 try{
  const proof=bootstrap?campaignBootstrapEvidence(process.env,config):null;
  if(bootstrap ? !await permitBootstrap(config,proof,who) : !await active(config.shop))return reply({state:"inactive"});
  if(input.action==="catch"){
   if(input.token){
    const row=await reservation(input.token,who);
    if(row)return row.phase==="held"?responseFor(row,"held"):previouslyClaimed(row,bootstrap);
   }
   const result=await hold(input.clientId??randomUUID(),who,input.locale);
   if(!result.row)return reply({state:result.reason??"sold_out"});
   return result.prior?previouslyClaimed(result.row,bootstrap):responseFor(result.row,"held");
  }
  if(!input.token)return reply({state:"sold_out"});
  const held=await reservation(input.token,who);
  if(!held)return reply({state:"expired"},410);
  if(!who)return responseFor(held,"needs_account");
  // Resolve only the authenticated claimant's verified Shopify address; never accept an address from JS.
  if(!bootstrap){
   const email=await confirmedShopifyEmail(config,who);
   if(!email)return responseFor(held,"needs_account");
   if(config.mode==="test"&&email.trim().toLowerCase()!==config.testEmail)return reply({state:"inactive"},403);
  }else if(held.customer_id!==who){
   return reply({state:"inactive"});
  }
  const award=await bind(input.token,who,input.locale);
  if(!award.row)return reply({state:"expired"},410);
  if(award.prior)return previouslyClaimed(award.row,bootstrap);
  let row=award.row;
  if(!row.code)return reply({state:"inactive"},503);
  if(award.work){
   if(bootstrap&&(!proof||!await activeBootstrap(config.shop,proof)))return reply({state:"inactive"});
   const discount=await ensureShopifyCode(config,{code:row.code,tier:row.percentage,customerId:who,locale:row.locale,stage:bootstrap?"BOOTSTRAP":config.mode==="test"?"QA":"LIVE"});
   const saved=await recordUniqueDiscount(row.token,who,discount);
   if(!saved)return reply({state:"inactive"},503);
   row=saved;
  }
  // Shopify emits the native Discount code created event as it writes the code.
  // Readback proves the issued code, not that Flow ran or the email was delivered.
  return row.phase==="awarded"?responseFor(row,"awarded",bootstrap):responseFor(row,"held");
 }catch{
  // Do not leak codes, addresses, tokens, or provider responses into public errors/logs.
  console.warn("[SHOPIFY_JARDIN] claim pending or provider unavailable");
  return reply({state:"inactive"},503);
 }
}

