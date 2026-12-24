import 'server-only';
import {prisma} from '@/prisma/prisma-client';
import {formatPackQuantity} from "@/src/shared/lib/decant-pack";
import {readPricing} from '@/src/shared/lib/tax';
import {accountGiftLines,type AccountData} from '@/src/shared/lib/customer-account';
import {welcomeExpiresAt} from '@/src/shared/lib/europerfume-club';
import {legacyRewardEligible} from '@/src/shared/lib/legacy-newsletter-offer';
import {Prisma} from '@prisma/client';
import {isJardinCode} from '@/src/shared/lib/jardin-coupon';
import {checkCouponPolicy} from '@/src/shared/server-lib/coupon-policies';

// The actual issued coupon is private and belongs only to the verified account being loaded.
// This read does not create, deliver, or redeem any award, even when the campaign is exhausted.
async function loadJardinCoupon(userId:number):Promise<AccountData['jardinCoupon']>{
 try{
  const [award]=await prisma.$queryRaw<{code:string;percentage:number}[]>`
   SELECT code,percentage FROM europerfume_internal.jardin_award
   WHERE user_id=${userId} AND redeemed_at IS NULL LIMIT 1`;
  if(!award||!isJardinCode(award.code))return null;
  const [promo,policy]=await Promise.all([
   prisma.promoCode.findUnique({where:{code:award.code},select:{discount:true,isActive:true,expiresAt:true}}),
   prisma.couponPolicy.findUnique({where:{code:award.code}})
  ]);
  const now=new Date();
  if(!promo?.isActive||promo.discount!==award.percentage||!policy||policy.kind!==`JARDIN:${userId}`||promo.expiresAt&&promo.expiresAt<=now)return null;
  if(await checkCouponPolicy(prisma,policy,userId,now))return null;
  const expiresAt=[promo.expiresAt,policy.endsAt].filter((value):value is Date=>Boolean(value)).sort((a,b)=>a.getTime()-b.getTime())[0]?.toISOString()??null;
  return {code:award.code,percentage:award.percentage,expiresAt};
 }catch(error){
  // A failure in an optional campaign must not block profile, invoices, or orders.
  console.warn('[customer-account] jardin coupon read unavailable',error instanceof Prisma.PrismaClientKnownRequestError?error.code:'unavailable');
  return undefined;
 }
}
export async function loadCustomerAccount(userId:number):Promise<AccountData|null> {
 const user=await prisma.user.findUnique({where:{id:userId},select:{fullName:true,email:true,provider:true,verified:true,createdAt:true,legacyNewsletterReward:{select:{requestedAt:true,code:true,expiresAt:true}},accountConsent:{select:{marketingRequestedAt:true,marketingConfirmedAt:true,marketingWithdrawnAt:true}},addresses:{select:{id:true,fullName:true,street:true,houseNumber:true,city:true,postalCode:true,country:true,phone:true},orderBy:{createdAt:'desc'}}}});
 if(!user?.verified) return null;
 let bonus:AccountData["bonus"]={balancePoints:0,enabled:false};
 let welcome:AccountData["welcome"]=null;
 try{
  const promo=await prisma.promoCode.findFirst({where:{code:{equals:"WELCOME10",mode:"insensitive"}}});
  const [wallet,policy,redemptions,pastOrders]=await Promise.all([
   prisma.loyaltyWallet.findUnique({where:{userId},select:{balancePoints:true}}),
   promo?prisma.couponPolicy.findUnique({where:{code:promo.code}}):Promise.resolve(null),
   promo?prisma.couponRedemption.count({where:{userId,code:promo.code}}):Promise.resolve(0),
   prisma.order.count({where:{userId,status:{not:"CENCELLED"}}})
  ]);
  bonus={balancePoints:wallet?.balancePoints||0,enabled:true};
  const until=welcomeExpiresAt(user.verified,policy?.validDaysAfterVerification||60);
  if(promo?.isActive&&promo.discount===10&&policy?.active&&policy.kind==="WELCOME"&&redemptions===0&&pastOrders===0&&new Date()<until){welcome={code:"WELCOME10",expiresAt:until.toISOString()};}
 }catch(e){if(!(e instanceof Prisma.PrismaClientKnownRequestError&&(e.code==="P2021"||e.code==="P2022")))throw e;}
 let newsletterOffer:AccountData["newsletterOffer"];
 if(legacyRewardEligible(user.createdAt,user.verified)){
  const reward=user.legacyNewsletterReward;
  const redeemed=reward?.code?await prisma.couponRedemption.count({where:{userId,code:reward.code}}):0;
  newsletterOffer={requested:Boolean(reward),code:reward?.code??null,expiresAt:reward?.expiresAt?.toISOString()??null,redeemed:redeemed>0};
 }
 const [jardinCoupon,orders]=await Promise.all([loadJardinCoupon(userId), prisma.order.findMany({where:{userId,createdAt:{gte:user.verified}},orderBy:{createdAt:'desc'},include:{invoice:{select:{id:true}},promotions:{select:{snapshot:true},orderBy:{createdAt:'asc'}},fulfillment:{select:{paymentConfirmedAt:true,shippedConfirmedAt:true}},shipments:{select:{shipmentNo:true,carrier:true,status:true,createdAt:true},orderBy:{createdAt:'desc'}},items:{include:{product:{select:{imageUrl:true,volume:true,productGroup:{select:{onTap:true}}}}}}}})]);
 return {fullName:user.fullName,email:user.email,provider:Boolean(user.provider),bonus,welcome,jardinCoupon,newsletterOffer,newsletter:{requested:Boolean(user.accountConsent?.marketingRequestedAt),confirmed:Boolean(user.accountConsent?.marketingConfirmedAt&&!user.accountConsent?.marketingWithdrawnAt),withdrawn:Boolean(user.accountConsent?.marketingWithdrawnAt)},addresses:user.addresses,orders:orders.map(o=>{
 const pricing=readPricing(o.pricingSnapshot);
 const shipment=o.shipments.find(s=>!['CANCELED','CANCELLED'].includes(s.status));
 return {id:o.id,date:o.createdAt.toISOString(),status:o.status,paymentConfirmed:Boolean(o.fulfillment?.paymentConfirmedAt),handoverConfirmed:Boolean(o.fulfillment?.shippedConfirmedAt),tracking:shipment?.shipmentNo||o.trackingCode,carrier:shipment?.carrier||'DHL',shipmentStatus:shipment?.status||null,shippedAt:o.fulfillment?.shippedConfirmedAt?.toISOString()??null,total:Number(o.totalAmount),subtotal:pricing?pricing.subtotalGrossCents/100:null,shipping:pricing?pricing.shippingGrossCents/100:null,discount:pricing?pricing.discountGrossCents/100:null,loyaltyDiscount:pricing?(pricing.loyaltyDiscountCents??0)/100:null,gifts:accountGiftLines(o.promotions),invoice:Boolean(o.invoice),address:[o.deliveryFullNmae,`${o.deliveryAddress} ${o.deliveryHouseNumber}`,`${o.deliveryZip} ${o.deliveryCity}`,o.deliveryCountry].filter(Boolean).join(' · '),items:o.items.map(i=>{
 const line=pricing?.lines.find(l=>l.productId===i.productId&&l.variationId===i.variationId && (l.packMl??null)===i.packMl && (l.secretBoxDirection??null)===(i.secretBoxDirection??null));
 return {id:i.productId,name:i.name,image:i.product.imageUrl[0]||'',amount:(line?.onTap??i.product.productGroup?.onTap)?formatPackQuantity(i.quantity,true,i.packMl):`${i.quantity} × ${i.product.volume?i.product.volume+' ml':''}`,total:line?line.grossCents/100:null};
 })};
 })};
}
