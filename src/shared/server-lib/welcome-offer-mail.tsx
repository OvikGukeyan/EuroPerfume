import "server-only";
import React from "react";
import {readWelcomeEditorialPick} from "@/src/shared/server-lib/welcome-editorial-pick";
import {WelcomeEditorial,welcomePicks} from "@/src/shared/components/shared/email-templates/welcome-editorial";
import {prisma} from "@/prisma/prisma-client";
import {Prisma} from "@prisma/client";
import {sendEmail} from "@/src/shared/lib/send-email";
import {welcomeExpiresAt} from "@/src/shared/lib/europerfume-club";
import {marketingOptOutToken} from "@/src/shared/server-lib/marketing-optout";
const base="https://euro-perfume-inky.vercel.app";
/** Optional one-off offer only for double-opt-in subscribers. Non-subscribers see it in their account. */
export async function sendWelcomeOfferIfConsented(userId:number):Promise<boolean>{
 const user=await prisma.user.findUnique({where:{id:userId},select:{id:true,email:true,fullName:true,verified:true,
  accountConsent:{select:{locale:true,marketingConfirmedAt:true,marketingWithdrawnAt:true}}}});
 if(!user?.verified||!user.accountConsent?.marketingConfirmedAt||user.accountConsent.marketingWithdrawnAt)return false;
 const promo=await prisma.promoCode.findFirst({where:{code:{equals:"WELCOME10",mode:"insensitive"}}});
 if(!promo?.isActive||promo.discount!==10)return false;
 let policy;
 try{policy=await prisma.couponPolicy.findUnique({where:{code:promo.code}});}
 catch(e){if(e instanceof Prisma.PrismaClientKnownRequestError&&(e.code==="P2021"||e.code==="P2022"))return false;throw e;}
 if(!policy?.active||policy.kind!=="WELCOME")return false;
 const expiry=welcomeExpiresAt(user.verified,policy.validDaysAfterVerification||60);
 if(new Date()>=expiry)return false;
 const prior=await prisma.order.count({where:{userId,status:{not:"CENCELLED"}}});
 if(prior)return false;
 try{await prisma.welcomeNotice.create({data:{userId}});}
 catch(e){if(e instanceof Prisma.PrismaClientKnownRequestError&&(e.code==="P2002"||e.code==="P2021"))return false;throw e;}
 const ru=false,locale="de";
 const url=`${base}/${locale}/newsletter/leave?token=${encodeURIComponent(marketingOptOutToken(userId))}`;
 try{
  const editorial=await readWelcomeEditorialPick();
  const picks=editorial.ready?[...(editorial.pick?[editorial.pick]:[]),welcomePicks[1]]:welcomePicks;
  await sendEmail(user.email,ru?"EURO PERFUME — ваш приветственный подарок":"EURO PERFUME — dein Willkommensvorteil",
  <WelcomeEditorial code="WELCOME10" expiry={expiry} unsubscribeUrl={url} locale={locale} picks={picks} />);
  await prisma.welcomeNotice.update({where:{userId},data:{sentAt:new Date()}});
  return true;
 }catch(e){console.error("[WELCOME_COUPON_EMAIL]",e);return false;}
}
