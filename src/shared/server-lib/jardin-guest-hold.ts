import "server-only";

import {createHmac,randomBytes,randomInt,timingSafeEqual} from "node:crypto";
import {isIP} from "node:net";
import type {Prisma} from "@prisma/client";
import {prisma} from "@/prisma/prisma-client";

export type JardinPercentage=5|10|15;
export const jardinGuestCookie="ep_jardin_hold";
export const jardinGuestCookieSeconds=24*60*60;
const holdMinutes=15;
const activeLimit=12;
const activeNetworkLimit=3;
const hourlyNetworkLimit=6;

type Db=Prisma.TransactionClient;
type Hold={ticket_hash:string;user_id:number|null;percentage:JardinPercentage;expires_at:Date;state:"held"|"released"|"consumed"};
type PoolTier={percentage:JardinPercentage;remaining:number};
export type GuestHoldResult={status:"held";percent:JardinPercentage;expiresAt:string}|{status:"sold-out"|"limited"|"expired"};
const hmac=(scope:string,value:string)=>{
 const secret=process.env.NEXTAUTH_SECRET;
 if(!secret)throw Error("JARDIN_GUEST_CONFIG");
 return createHmac("sha256",secret).update(scope).update(":").update(value).digest("hex");
};
export const newJardinGuestTicket=()=>{
 const id=randomBytes(24).toString("base64url");
 return id+"."+hmac("jardin-ticket",id);
};
function ticketHash(ticket?:string|null){
 const match=/^([A-Za-z0-9_-]{32})\.([a-f0-9]{64})$/u.exec(ticket??"");
 if(!match||!timingSafeEqual(Buffer.from(match[2],"hex"),Buffer.from(hmac("jardin-ticket",match[1]),"hex")))return null;
 return hmac("jardin-ticket-storage",match[1]);
}
export const isJardinGuestTicket=(ticket?:string|null)=>Boolean(ticketHash(ticket));

function networkHash(headers:Headers){
 // Vercel injects this header; do not fall back to caller-supplied forwarding headers.
 const address=headers.get("x-vercel-forwarded-for")?.split(",")[0]?.trim()??"";
 // IPv6 privacy addresses rotate their local identifier; retain only the routing prefix.
 // URL canonicalizes compressed/equivalent addresses first.
 const ipType=isIP(address);
 let subnet=ipType===4?address:"shared";
 if(ipType===6){
  const canonical=new URL("http://["+address+"]:80").hostname.slice(1,-1);
  const [head,tail]=canonical.split("::");
  const left=head?head.split(":"):[],right=tail?tail.split(":"):[];
  const expanded=tail===undefined?left:[...left,...Array.from({length:8-left.length-right.length},()=>"0"),...right];
  subnet=expanded.slice(0,4).map(part=>part.padStart(4,"0")).join(":");
 }
 return hmac("jardin-network",subnet);
}
async function lockedPool(tx:Db){
 return tx.$queryRaw<PoolTier[]> `
   SELECT percentage,remaining FROM europerfume_internal.jardin_pool ORDER BY percentage FOR UPDATE`;
}

/** All hold mutations and verified debit operations hold the pool rows in
 * percentage order. Redeeming a hold never decrements the same slot twice. */
export async function lockAndExpireJardinGuestHolds(tx:Db){
 await lockedPool(tx);
 await tx.$executeRaw`WITH released AS (
   UPDATE europerfume_internal.jardin_guest_hold SET state='released'
   WHERE state='held' AND expires_at <= clock_timestamp() RETURNING percentage
 ), counts AS (SELECT percentage,COUNT(*)::integer AS slots FROM released GROUP BY percentage)
 UPDATE europerfume_internal.jardin_pool p SET remaining=p.remaining+counts.slots FROM counts WHERE p.percentage=counts.percentage`;
 await tx.$executeRaw`DELETE FROM europerfume_internal.jardin_guest_hold
   WHERE user_id IS NULL AND state<>'held' AND created_at<clock_timestamp()-interval '24 hours'`;
 // Account tombstones prevent an expired bound slot becoming a new signup
 // draw; network data is unnecessary once that browser cooldown passes.
 await tx.$executeRaw`UPDATE europerfume_internal.jardin_guest_hold SET network_hash=NULL
   WHERE user_id IS NOT NULL AND network_hash IS NOT NULL AND created_at<clock_timestamp()-interval '24 hours'`;
}

export async function reserveJardinGuestHold(ticket:string,headers:Headers):Promise<GuestHoldResult>{
 const key=ticketHash(ticket);
 if(!key)return {status:"limited"};
 const network=networkHash(headers);
 return prisma.$transaction(async tx=>{
  await lockAndExpireJardinGuestHolds(tx);
  const [existing]=await tx.$queryRaw<Hold[]>`SELECT ticket_hash,user_id,percentage,expires_at,state
    FROM europerfume_internal.jardin_guest_hold WHERE ticket_hash=${key}`;
  if(existing)return existing.state==="held"?{status:"held",percent:existing.percentage,expiresAt:existing.expires_at.toISOString()}:{status:"expired"};
  const [usage]=await tx.$queryRaw<{active:number; network_active:number; recent:number}[]>`
   SELECT COUNT(*) FILTER(WHERE state='held')::integer AS active,
    COUNT(*) FILTER(WHERE state='held' AND network_hash=${network})::integer AS network_active,
    COUNT(*) FILTER(WHERE network_hash=${network} AND created_at>clock_timestamp()-interval '1 hour')::integer AS recent
   FROM europerfume_internal.jardin_guest_hold`;
  if(usage.active>=activeLimit||usage.network_active>=activeNetworkLimit||usage.recent>=hourlyNetworkLimit)return {status:"limited"};
  // Keep the rare 15% tranche from being monopolized by anonymous holds.
  const tiers=await tx.$queryRaw<PoolTier[]>`
   SELECT p.percentage,p.remaining FROM europerfume_internal.jardin_pool p
   WHERE p.remaining > 0 AND
    (SELECT COUNT(*) FROM europerfume_internal.jardin_guest_hold h WHERE h.state='held' AND h.percentage=p.percentage) < CASE p.percentage WHEN 15 THEN 2 WHEN 10 THEN 3 ELSE 12 END
   ORDER BY p.percentage`;
  const total=tiers.reduce((n,r)=>n+Number(r.remaining),0);
  if(!total){
   const [state]=await tx.$queryRaw<{held:boolean;unallocated:boolean}[]>`SELECT
    EXISTS(SELECT 1 FROM europerfume_internal.jardin_guest_hold WHERE state='held') AS held,
    EXISTS(SELECT 1 FROM europerfume_internal.jardin_pool WHERE remaining>0) AS unallocated`;
   return {status:state.held||state.unallocated?"limited":"sold-out"};
  }
  let slot=randomInt(total);
  const chosen=tiers.find(t=>{if(slot<Number(t.remaining))return true;slot-=Number(t.remaining);return false;});
  if(!chosen)throw Error("JARDIN_INVENTORY");
  const debit=await tx.$queryRaw<{percentage:number}[]>`UPDATE europerfume_internal.jardin_pool SET remaining=remaining-1
   WHERE percentage=${chosen.percentage} AND remaining>0 RETURNING percentage`;
  if(debit.length!==1||Number(debit[0].percentage)!==Number(chosen.percentage))throw Error("JARDIN_INVENTORY");
  const [hold]=await tx.$queryRaw<Hold[]>`
   INSERT INTO europerfume_internal.jardin_guest_hold(ticket_hash,network_hash,percentage,expires_at)
    VALUES(${key},${network},${chosen.percentage},clock_timestamp() + (${holdMinutes}::integer * interval '1 minute'))
    RETURNING percentage,expires_at`;
  return {status:"held",percent:hold.percentage,expiresAt:hold.expires_at.toISOString()};
 },{maxWait:5000,timeout:12000});
}

export async function bindJardinGuestHold(tx:Db,userId:number,ticket?:string){
 const key=ticketHash(ticket);
 if(!key)return false;
 await lockAndExpireJardinGuestHolds(tx);
 const changed=await tx.$queryRaw<{user_id:number}[]>`UPDATE europerfume_internal.jardin_guest_hold SET user_id=${userId}
  WHERE ticket_hash=${key} AND user_id IS NULL AND state='held' RETURNING user_id`;
 return changed.length===1&&Number(changed[0].user_id)===userId;
}

/** Must follow the user lock and lockAndExpireJardinGuestHolds. */
export async function takeJardinGuestHold(tx:Db,userId:number,ticket?:string|null,allowNewAfterCooldown=false){
 const key=ticketHash(ticket);
 const [hold]=await tx.$queryRaw<(Hold&{cooldown_finished:boolean})[]>`
   SELECT ticket_hash,user_id,percentage,expires_at,state,
    created_at<=clock_timestamp()-interval '24 hours' AS cooldown_finished
   FROM europerfume_internal.jardin_guest_hold
   WHERE user_id=${userId} OR (${key}::text IS NOT NULL AND ticket_hash=${key}
     AND (user_id IS NULL OR user_id=${userId}))
   ORDER BY (user_id IS NOT NULL) DESC LIMIT 1`;
 if(!hold)return key?"unavailable":null;
 // No fresh award from an old verification link. A new explicit catch
 // by an eligible signed-in account can enter once the cooldown has ended.
 if(hold.state==="released"&&(hold.user_id===null||(allowNewAfterCooldown&&hold.cooldown_finished)))return null;
 if(hold.state!=="held")return "expired";
 const consumed=await tx.$queryRaw<{percentage:number}[]>`UPDATE europerfume_internal.jardin_guest_hold SET user_id=${userId},state='consumed'
  WHERE ticket_hash=${hold.ticket_hash} AND state='held' RETURNING percentage`;
 if(consumed.length!==1||Number(consumed[0].percentage)!==Number(hold.percentage))throw Error("JARDIN_INVENTORY");
 return Number(hold.percentage) as JardinPercentage;
}
