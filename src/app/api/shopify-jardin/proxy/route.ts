import {NextResponse} from "next/server";
import {randomUUID} from "node:crypto";
import {z} from "zod";
import {isLocale,isUuid,proxyIdentity} from "@/src/shared/server-lib/shopify-jardin/rules";
import {confirmedShopifyEmail,ensureShopifyCode,sendShopifyJardinFlow} from "@/src/shared/server-lib/shopify-jardin/providers";
import {active,beginEmail,bind,finishEmail,hold,recordUniqueDiscount,reservation,type Row} from "@/src/shared/server-lib/shopify-jardin/store";

import {campaignConfig,storefrontOriginAllowed} from "@/src/shared/server-lib/shopify-jardin/flow";

export const runtime="nodejs";
export const maxDuration=35;
const bodySchema=z.object({
 action:z.enum(["catch","claim"]),token:z.string().refine(isUuid).optional(),clientId:z.string().refine(isUuid).optional(),
 locale:z.custom<"de"|"en"|"ru">(isLocale),
}).strict();
const reply=(body:object,status=200)=>NextResponse.json(body,{status,headers:{"cache-control":"private, no-store","x-content-type-options":"nosniff"}});
const responseFor=(r:Row,state:"held"|"needs_account"|"awarded"|"already")=>reply({
 state,percentage:r.percentage,
 ...(state==="held"||state==="needs_account"||state==="awarded"?{token:r.token,expiresAt:r.expires_at.toISOString()}:{}),
 ...(state==="awarded"||state==="already"?{delivery:"pending",handoff:r.delivery==="accepted"?"flow_accepted":r.delivery==="rejected"?"flow_rejected":r.delivery==="unknown"?"flow_unknown":"not_confirmed"}:{})
});
const previouslyClaimed=(r:Row)=>{
 if(r.phase==="minting")return responseFor(r,"held");
 return responseFor(r,"awarded");
};

export async function POST(request:Request){
 const config=campaignConfig(process.env);
 if(!config)return reply({state:"inactive"});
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
  if(!await active(config.shop))return reply({state:"inactive"});
  if(input.action==="catch"){
   if(input.token){
    const row=await reservation(input.token,who);
    if(row)return row.phase==="held"?responseFor(row,"held"):previouslyClaimed(row);
   }
   const result=await hold(input.clientId??randomUUID(),who,input.locale);
   if(!result.row)return reply({state:result.reason??"sold_out"});
   return result.prior?previouslyClaimed(result.row):responseFor(result.row,"held");
  }
  if(!input.token)return reply({state:"sold_out"});
  const held=await reservation(input.token,who);
  if(!held)return reply({state:"expired"},410);
  if(!who)return responseFor(held,"needs_account");
  // Resolve only the authenticated claimant's verified Shopify address; never accept an address from JS.
  const email=await confirmedShopifyEmail(config,who);
  if(!email)return responseFor(held,"needs_account");
  if(config.mode==="test"&&email.trim().toLowerCase()!==config.testEmail)return reply({state:"inactive"},403);
  const award=await bind(input.token,who,input.locale);
  if(!award.row)return reply({state:"expired"},410);
  if(award.prior)return previouslyClaimed(award.row);
  let row=award.row;
  if(!row.code)return reply({state:"inactive"},503);
  if(award.work){
   const discount=await ensureShopifyCode(config,{code:row.code,tier:row.percentage,customerId:who});
   const saved=await recordUniqueDiscount(row.token,who,discount);
   if(!saved)return reply({state:"inactive"},503);
   row=saved;
  }
  if(row.phase==="awarded"&&row.code&&await beginEmail(row.token,who)){
   const result=await sendShopifyJardinFlow(config,{customerId:who,code:row.code,tier:row.percentage,locale:row.locale,awardReference:row.discount_id??""});
   // Stored legacy status `accepted` records Flow-level acknowledgement only.
   const delivery=result==="flow_accepted"?"accepted":result==="flow_rejected"?"rejected":"unknown";
   await finishEmail(row.token,who,delivery);
   return responseFor({...row,delivery},"awarded");
  }
  return row.phase==="awarded"?responseFor(row,"awarded"):responseFor(row,"held");
 }catch{
  // Do not leak codes, addresses, tokens, or provider responses into public errors/logs.
  console.warn("[SHOPIFY_JARDIN] claim pending or provider unavailable");
  return reply({state:"inactive"},503);
 }
}

