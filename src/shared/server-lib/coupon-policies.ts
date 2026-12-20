import "server-only";
import {isJardinCode} from "@/src/shared/lib/jardin-coupon";
import {isSubscriberOfferCode} from "@/src/shared/lib/subscriber-offer";
import {Prisma} from "@prisma/client";
import {legacyRewardUsable} from "@/src/shared/lib/legacy-newsletter-offer";
import {couponPolicyFailure} from "@/src/shared/lib/europerfume-club";
import {prisma} from "@/prisma/prisma-client";

type Db=typeof prisma|Prisma.TransactionClient;
export async function findCouponPolicy(db:Db,code:string){
 try{return await db.couponPolicy.findUnique({where:{code}});}
 catch(e){
  if(e instanceof Prisma.PrismaClientKnownRequestError && (e.code==="P2021"||e.code==="P2022")) return null;
  throw e;
 }
}
export async function checkCouponPolicy(db:Db,policy:NonNullable<Awaited<ReturnType<typeof findCouponPolicy>>>,userId:number|null,now:Date){
 const user=userId===null?null:await db.user.findUnique({where:{id:userId},select:{verified:true}});
 const [priorUses,accountOrderCount]=userId===null?[0,0]:await Promise.all([
  db.couponRedemption.count({where:{code:policy.code,epoch:policy.epoch,userId}}),
  policy.kind==="WELCOME"?db.order.count({where:{userId,status:{not:"CENCELLED"}}}):Promise.resolve(0)
 ]);
 const baseFailure=couponPolicyFailure(policy,{now,userId,verifiedAt:user?.verified||null,priorUses,accountOrderCount});
 if(baseFailure)return baseFailure;
 if(isSubscriberOfferCode(policy.code)){
  if(userId===null || policy.kind!==`SUBSCRIBER:${userId}` || policy.globalLimit!==1 || policy.perUserLimit!==1)return "ACCOUNT_REQUIRED";
  const consent=await db.accountConsent.findUnique({where:{userId},select:{marketingConfirmedAt:true,marketingWithdrawnAt:true}});
  return consent?.marketingConfirmedAt&&!consent.marketingWithdrawnAt?null:"DISABLED";
 }
 if(isJardinCode(policy.code)){
   if(userId===null || policy.kind!==`JARDIN:${userId}` || policy.globalLimit!==1 || policy.perUserLimit!==1)return "ACCOUNT_REQUIRED";
   const [award]=await db.$queryRaw<{percentage:number;discount:number;redeemed_at:Date|null}[]>`
     SELECT a.percentage,p.discount,a.redeemed_at
     FROM europerfume_internal.jardin_award a JOIN public."PromoCode" p ON p.code=a.code
     WHERE a.code=${policy.code} AND a.user_id=${userId} AND p."isActive" AND (p."expiresAt" IS NULL OR p."expiresAt">${now})`;
   if(!award || award.percentage!==award.discount)return "DISABLED";
   if(award.redeemed_at)return "USED";
   return null;
 }
 const personal=await db.legacyNewsletterReward.findUnique({where:{code:policy.code}});
 if(personal && (userId===null || !legacyRewardUsable(userId,personal.userId,personal.grantedAt,personal.expiresAt,now)))return "ACCOUNT_REQUIRED";
 return null;
}
export function normalizeCode(code:string){return code.trim().toUpperCase();}
