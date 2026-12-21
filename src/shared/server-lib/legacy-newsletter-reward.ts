import "server-only";
import React from "react";
import {randomBytes} from "node:crypto";
import {prisma} from "@/prisma/prisma-client";
import type {Prisma} from "@prisma/client";
import {sendEmail} from "@/src/shared/lib/send-email";
import {LegacyNewsletterRewardTemplate} from "@/src/shared/components/shared/email-templates/newsletter-consent";
import {legacyRewardEligible,legacyRewardExpiry} from "@/src/shared/lib/legacy-newsletter-offer";
import {marketingOptOutToken} from "@/src/shared/server-lib/marketing-optout";
const BASE="https://euro-perfume-inky.vercel.app";
export type RewardGrant={code:string;expiresAt:Date}|null;
/** Call only inside the transaction that confirms newsletter consent, or after confirmed pre-existing consent. */
export async function grantLegacyNewsletterReward(tx:Prisma.TransactionClient,userId:number,now=new Date()):Promise<RewardGrant>{
 const user=await tx.user.findUnique({where:{id:userId},select:{createdAt:true,verified:true,accountConsent:{select:{marketingConfirmedAt:true,marketingWithdrawnAt:true}}}});
 if(!user||!legacyRewardEligible(user.createdAt,user.verified)||!user.accountConsent?.marketingConfirmedAt||user.accountConsent.marketingWithdrawnAt)return null;
 // Serialize concurrent requests from different devices; one reward per account.
 await tx.$queryRaw`SELECT "userId" FROM "LegacyNewsletterReward" WHERE "userId"=${userId} FOR UPDATE`;
 const reward=await tx.legacyNewsletterReward.findUnique({where:{userId}});
 if(!reward)return null; // No unsolicited reward creation. User must request the offer.
 if(reward.code && reward.expiresAt)return {code:reward.code,expiresAt:reward.expiresAt};
 const code="EP15-"+randomBytes(8).toString("hex").toUpperCase();
 const expiresAt=legacyRewardExpiry(now);
 // Unique user row and coupon code; atomic with confirmation so no duplicate grants.
 await tx.promoCode.create({data:{code,discount:15,isActive:true,disposable:false,expiresAt}});
 await tx.couponPolicy.create({data:{code,kind:"PER_ACCOUNT",perUserLimit:1,active:true,endsAt:expiresAt}});
 await tx.legacyNewsletterReward.update({where:{userId},data:{code,grantedAt:now,expiresAt}});
 return {code,expiresAt};
}
/** Only after independent double opt-in has been saved and verified. */
export async function emailLegacyNewsletterReward(userId:number):Promise<boolean>{
 const reward=await prisma.legacyNewsletterReward.findUnique({where:{userId},include:{user:{select:{email:true,verified:true,accountConsent:{select:{marketingConfirmedAt:true,marketingWithdrawnAt:true}}}}}});
 if(!reward?.code||!reward.expiresAt||!reward.user.verified||!reward.user.accountConsent?.marketingConfirmedAt||reward.user.accountConsent.marketingWithdrawnAt||reward.emailSentAt||new Date()>=reward.expiresAt)return false;
 try{
  // Build the signed link and message before acquiring the delivery claim.
  // Configuration/rendering failures cannot leave a voucher claimed but unsent.
  const unsubscribe=`${BASE}/de/newsletter/leave?token=${encodeURIComponent(marketingOptOutToken(userId))}`;
  const message=React.createElement(LegacyNewsletterRewardTemplate,{
   code:reward.code,expires:reward.expiresAt.toLocaleDateString("de-DE",{timeZone:"Europe/Berlin"}),
   accountUrl:`${BASE}/de/profile`,unsubscribeUrl:unsubscribe,
   impressumUrl:`${BASE}/de/impressum`,privacyUrl:`${BASE}/de/data-protection`,
  });
  const now=new Date();
  const claimed=await prisma.legacyNewsletterReward.updateMany({
   where:{userId,code:reward.code,expiresAt:{gt:now},emailClaimedAt:null,emailSentAt:null,
    user:{is:{verified:{not:null},accountConsent:{is:{marketingConfirmedAt:{not:null},marketingWithdrawnAt:null}}}}},
   data:{emailClaimedAt:now},
  });
  if(!claimed.count)return false;
  // Keep a claim on ambiguous provider outcomes so retries cannot send duplicates.
  const accepted=await sendEmail(reward.user.email,"EURO PERFUME — Dein persönlicher 15 %-Gutschein",message);
  if(!accepted?.id)throw new Error("Reward email acceptance not confirmed");
  await prisma.legacyNewsletterReward.update({where:{userId},data:{emailSentAt:new Date()}});
  return true;
 }catch(e){console.error("[LEGACY_REWARD_EMAIL]",e);return false;}
}
