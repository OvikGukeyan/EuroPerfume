import "server-only";
import {randomUUID} from "node:crypto";
import type {OrderStatus,Prisma} from "@prisma/client";
import type {PricingSnapshot} from "@/src/shared/lib/tax";
import {z} from "zod";
import {readPricing,reviseOrderPricing} from "@/src/shared/lib/tax";

type DB=Prisma.TransactionClient;
const releasedCouponSchema=z.object({
 code:z.string().min(1),epoch:z.number().int().positive(),userId:z.number().int().positive(),
 discountCents:z.number().int().positive(),redeemedAt:z.string().datetime(),
});
type OrderRow={id:number;userId:number|null;status:string;createdAt:Date;deliveryCountry:string;discount:number|null;pricingSnapshot:Prisma.JsonValue|null};
type PriceableItem=Parameters<typeof reviseOrderPricing>[0][number];

/** Every edit or cancellation must serialize against the Order row before calling this helper. */
export async function lockEditableOrder(tx:DB,orderId:number){
 await tx.$queryRaw`SELECT id FROM "Order" WHERE id=${orderId} FOR UPDATE`;
 const order=await tx.order.findUnique({where:{id:orderId},include:{fulfillment:true,invoice:true}});
 if(!order)throw Error("ORDER_NOT_FOUND");
 if(order.invoice)throw Error("INVOICE_ALREADY_ISSUED");
 if(order.fulfillment?.paymentConfirmedAt)throw Error("PAYMENT_ALREADY_CONFIRMED");
 if(order.fulfillment?.shippedConfirmedAt || order.status==="SUCCEEDED" || order.status==="CENCELLED")throw Error("ORDER_NOT_EDITABLE");
 return order;
}

/** Audit the original debit and accumulated pre-invoice returns before crediting. */
async function reservedFromLedger(tx:DB,orderId:number,userId:number):Promise<number>{
 const entries=await tx.loyaltyEntry.findMany({where:{orderId},select:{kind:true,points:true,userId:true}});
 if(entries.some(e=>e.userId!==userId))throw Error("LOYALTY_LEDGER_MISMATCH");
 const originalDebit=-entries.filter(e=>e.kind==="RESERVE"||e.kind==="SPEND").reduce((a,e)=>a+e.points,0);
 const restored=-entries.filter(e=>e.kind==="RESERVATION_RESTORED").reduce((a,e)=>a+e.points,0);
 const debit=originalDebit+restored;
 const releases=entries.filter(e=>e.kind==="RESERVATION_RELEASE"||e.kind==="RESERVATION_CANCELLED").reduce((a,e)=>a+e.points,0);
 if(originalDebit<=0||restored<0||releases<0||releases>debit)throw Error("LOYALTY_LEDGER_MISMATCH");
 return debit-releases;
}

async function creditReservation(tx:DB,orderId:number,userId:number,points:number,cancel=false){
 if(!Number.isSafeInteger(points)||points<0)throw Error("INVALID_POINTS");
 if(!points)return;
 await tx.loyaltyEntry.create({data:{userId,orderId,
  kind:cancel?"RESERVATION_CANCELLED":"RESERVATION_RELEASE",points,
  idempotencyKey:cancel?`order:${orderId}:cancel-reservation:${randomUUID()}`:`order:${orderId}:release:${randomUUID()}`,
  note:cancel?"Unpaid enquiry cancelled without invoice":"Items revised before invoice; unused reservation released"
 }});
 await tx.loyaltyWallet.update({where:{userId},data:{balancePoints:{increment:points}}});
}

/** Managed coupon is consumed at enquiry time. Release if no eligible discounted items remain. */
async function reconcileCoupon(tx:DB,orderId:number,discountCents:number){
 const redemption=await tx.couponRedemption.findUnique({where:{orderId}});
 if(!redemption)return;
 if(discountCents){
  if(discountCents!==redemption.discountCents)await tx.couponRedemption.update({where:{id:redemption.id},data:{discountCents}});
  return;
 }
 await tx.couponRedemption.delete({where:{id:redemption.id}});
 // A coupon can be restarted with a new epoch while an old enquiry remains open.
 // Its old redemption must not decrement the NEW epoch's use counter.
 const policy=await tx.couponPolicy.findUnique({where:{code:redemption.code},select:{epoch:true}});
 if(policy?.epoch===redemption.epoch){
  const updated=await tx.couponPolicy.updateMany({where:{code:redemption.code,epoch:redemption.epoch,usedCount:{gt:0}},data:{usedCount:{decrement:1}}});
  if(updated.count!==1)throw Error("COUPON_COUNTER_MISMATCH");
 }
 return {code:redemption.code,epoch:redemption.epoch,userId:redemption.userId,discountCents:redemption.discountCents,redeemedAt:redemption.redeemedAt.toISOString()};
}

/** Repricing must happen within the item-mutation transaction, after locking Order. */
export async function updatePreinvoiceOrder(tx:DB,order:OrderRow,items:PriceableItem[]){
 if(!items.length)throw Error("EMPTY_ENQUIRY_CANCEL_INSTEAD");
 const prior=readPricing(order.pricingSnapshot);
 if(!prior && order.pricingSnapshot!==null)throw Error("PRICING_SNAPSHOT_INVALID");
 const pricing=reviseOrderPricing(items,order.deliveryCountry,order.discount??0,order.createdAt,prior);
 const previousPoints=prior?.loyaltyDiscountCents??0;
 const newPoints=pricing.loyaltyDiscountCents??0;
 if(newPoints>previousPoints)throw Error("ADDITIONAL_POINTS_REQUIRE_BUYER_APPROVAL");
 if(previousPoints){
  if(order.userId===null)throw Error("LOYALTY_ACCOUNT_REQUIRED");
  if(await reservedFromLedger(tx,order.id,order.userId)!==previousPoints)throw Error("LOYALTY_LEDGER_MISMATCH");
 }
 // Same row-lock order as checkout: coupon policy before customer wallet,
 // avoiding a policy/wallet deadlock if another request is submitting an order.
 await reconcileCoupon(tx,order.id,pricing.discountGrossCents);
 if(previousPoints && order.userId!==null)await creditReservation(tx,order.id,order.userId,previousPoints-newPoints);
 const couponStillApplies=pricing.discountGrossCents>0;
 await tx.order.update({where:{id:order.id},data:{
  totalAmount:pricing.totalGrossCents/100,pricingSnapshot:pricing,
  ...(couponStillApplies?{}:{discount:0,promocode:null})
 }});
 return pricing;
}

async function lockStatusOrder(tx:DB,orderId:number){
 await tx.$queryRaw`SELECT id FROM "Order" WHERE id=${orderId} FOR UPDATE`;
 const order=await tx.order.findUnique({where:{id:orderId},include:{
  invoice:{select:{id:true}},fulfillment:true,shipments:{select:{status:true}}
 }});
 if(!order)throw Error("ORDER_NOT_FOUND");
 return order;
}
type StatusOrder=Awaited<ReturnType<typeof lockStatusOrder>>;

function requireUnsettled(order:StatusOrder){
 if(order.invoice)throw Error("INVOICE_EXISTS_USE_STORNO");
 if(order.fulfillment?.paymentConfirmedAt||order.peymentId)throw Error("PAYMENT_EXISTS_REFUND_PROCEDURE");
 if(order.fulfillment?.shippedConfirmedAt||order.fulfillment?.loyaltyAwardedAt||
    order.shipments.some(shipment=>!["CREATED","CANCELED","CANCELLED"].includes(shipment.status)))throw Error("SHIPPING_ALREADY_CONFIRMED");
}

/** Unpaid, uninvoiced cancellation. Repeated attempts return without another credit. */
export async function cancelUnpaidEnquiry(tx:DB,orderId:number){
 const order=await lockStatusOrder(tx,orderId);
 if(order.status==="CENCELLED")return {status:"CENCELLED" as const,alreadyCancelled:true,returnedPoints:0};
 requireUnsettled(order);
 const pricing=readPricing(order.pricingSnapshot);
 if(!pricing && order.pricingSnapshot!==null)throw Error("PRICING_SNAPSHOT_INVALID");
 const reserved=pricing?.loyaltyDiscountCents??0;
 if(reserved){
  if(order.userId===null||await reservedFromLedger(tx,order.id,order.userId)!==reserved)throw Error("LOYALTY_LEDGER_MISMATCH");
 }
 const releasedCoupon=await reconcileCoupon(tx,order.id,0);
 if(reserved&&order.userId!==null)await creditReservation(tx,order.id,order.userId,reserved,true);
 await tx.order.update({where:{id:order.id},data:{
  status:"CENCELLED",
  ...(pricing&&releasedCoupon?{pricingSnapshot:{...(order.pricingSnapshot as Prisma.JsonObject),releasedCoupon}}:{})
 }});
 return {status:"CENCELLED" as const,alreadyCancelled:false,returnedPoints:reserved};
}

/** Restore the original discount, not a new checkout. Expiry does not reprice it. */
async function restoreCoupon(tx:DB,order:StatusOrder,pricing:PricingSnapshot|null){
 const code=order.promocode?.trim().toUpperCase();
 if(!code)return;
 // Keep the printed BRANCH15 cap serialized with new checkouts.
 if(code==="BRANCH15"){
  const promo=await tx.promoCode.findFirst({where:{code:{equals:code,mode:"insensitive"}},select:{id:true}});
  if(promo){
   await tx.$queryRaw`SELECT id FROM "PromoCode" WHERE id=${promo.id} FOR UPDATE`;
   const count=await tx.order.count({where:{promocode:{equals:code,mode:"insensitive"},status:{not:"CENCELLED"}}});
   if(count>=100)throw Error("RESTORE_COUPON_LIMIT");
  }
 }
 const raw=order.pricingSnapshot;
 const marker=raw&&typeof raw==="object"&&!Array.isArray(raw)?raw.releasedCoupon:undefined;
 const archive=marker===undefined?null:releasedCouponSchema.parse(marker);
 if(archive&&(archive.code!==code||archive.userId!==order.userId||archive.discountCents!==pricing?.discountGrossCents)){
  throw Error("RESTORE_COUPON_MISMATCH");
 }
 if(order.userId===null||!pricing?.discountGrossCents)return;

 // Lock the policy in the same order as checkout, before the customer wallet.
 await tx.$queryRaw`SELECT "code" FROM "CouponPolicy" WHERE "code"=${code} FOR UPDATE`;
 const policy=await tx.couponPolicy.findUnique({where:{code}});
 if(!policy){
  if(archive)throw Error("RESTORE_COUPON_MISMATCH");
  return; // ordinary promo (including expired codes) has no managed redemption
 }
 const existing=await tx.couponRedemption.findUnique({where:{orderId:order.id}});
 if(existing){
  if(archive||existing.code!==code||existing.userId!==order.userId||existing.discountCents!==pricing.discountGrossCents)throw Error("RESTORE_COUPON_MISMATCH");
  return; // a legacy cancellation that did not release this redemption
 }
 if(!archive&&policy.createdAt>order.createdAt)return; // coupon pre-dates its managed policy
 const epoch=archive?.epoch??policy.epoch;
 if(epoch>policy.epoch)throw Error("RESTORE_COUPON_MISMATCH");
 const usedByCustomer=await tx.couponRedemption.count({where:{code,epoch,userId:order.userId}});
 if(usedByCustomer>=policy.perUserLimit)throw Error("RESTORE_COUPON_REUSED");
 if(epoch===policy.epoch&&policy.globalLimit!==null&&policy.usedCount>=policy.globalLimit)throw Error("RESTORE_COUPON_LIMIT");
 await tx.couponRedemption.create({data:{
  orderId:order.id,userId:order.userId,code,epoch,discountCents:pricing.discountGrossCents,
  redeemedAt:archive?new Date(archive.redeemedAt):order.createdAt
 }});
 if(epoch===policy.epoch)await tx.couponPolicy.update({where:{code},data:{usedCount:{increment:1}}});
}

/** Status display is separate from actual payment/DHL confirmation and earned points. */
export async function changeEnquiryStatus(tx:DB,orderId:number,status:OrderStatus){
 if(status==="CENCELLED")return cancelUnpaidEnquiry(tx,orderId);
 const order=await lockStatusOrder(tx,orderId);
 if(order.status===status)return {status};
 let restoredPoints=0;
 if(order.status==="CENCELLED"){
  requireUnsettled(order);
  const pricing=readPricing(order.pricingSnapshot);
  if(!pricing&&order.pricingSnapshot!==null)throw Error("PRICING_SNAPSHOT_INVALID");
  const points=pricing?.loyaltyDiscountCents??0;
  await restoreCoupon(tx,order,pricing);
  if(points){
   if(order.userId===null)throw Error("LOYALTY_ACCOUNT_REQUIRED");
   const held=await reservedFromLedger(tx,order.id,order.userId);
   if(held!==0&&held!==points)throw Error("LOYALTY_LEDGER_MISMATCH");
   if(held===0){
    // Checkout also uses this guarded debit; concurrent spending cannot take the balance negative.
    const debit=await tx.loyaltyWallet.updateMany({where:{userId:order.userId,balancePoints:{gte:points}},data:{balancePoints:{decrement:points}}});
    if(debit.count!==1)throw Error("RESTORE_POINTS_UNAVAILABLE");
    await tx.loyaltyEntry.create({data:{
     userId:order.userId,orderId:order.id,kind:"RESERVATION_RESTORED",points:-points,
     idempotencyKey:`order:${order.id}:restore-reservation:${randomUUID()}`,
     note:"Originally agreed points reserved again when restoring the enquiry"
    }});
    restoredPoints=points;
   }
  }
  const raw=order.pricingSnapshot;
  const restoredSnapshot=raw&&typeof raw==="object"&&!Array.isArray(raw)&&"releasedCoupon" in raw
   ? Object.fromEntries(Object.entries(raw).filter(([key])=>key!=="releasedCoupon")) as Prisma.InputJsonObject
   : undefined;
  await tx.order.update({where:{id:order.id},data:{status,...(restoredSnapshot?{pricingSnapshot:restoredSnapshot}:{})}});
  return {status,reopened:true,restoredPoints};
 }
 await tx.order.update({where:{id:order.id},data:{status}});
 return {status};
}

/** Settle reservation and final SPEND together with immutable Invoice issuance. 
 * The +finalized/-spent pair has zero net wallet effect: points were already held.
 * Always call with the order locked, inside the same transaction as Invoice creation.
 */
export async function settlePointsAtInvoice(tx:DB,orderId:number,userId:number|null,pricing:PricingSnapshot){
 const finalPoints=pricing.loyaltyDiscountCents??0;
 const entries=await tx.loyaltyEntry.findMany({where:{orderId},select:{kind:true,points:true,userId:true}});
 const holds=-entries.filter(e=>e.kind==="RESERVE").reduce((sum,e)=>sum+e.points,0);
 if(!holds){
  // Historical orders with immediate SPEND were settled at checkout.
  if(finalPoints>0){
   if(!userId || await reservedFromLedger(tx,orderId,userId)!==finalPoints)throw Error("LOYALTY_LEDGER_MISMATCH");
  }
  return;
 }
 if(userId===null||entries.some(e=>e.userId!==userId))throw Error("LOYALTY_ACCOUNT_REQUIRED");
 if(await reservedFromLedger(tx,orderId,userId)!==finalPoints)throw Error("LOYALTY_RESERVATION_MISMATCH");
 if(finalPoints>0){
  await tx.loyaltyEntry.create({data:{
   userId,orderId,kind:"RESERVATION_FINALIZED",points:finalPoints,
   idempotencyKey:`order:${orderId}:reservation-finalized:v1`,
   note:"Reserved points released into final invoice SPEND"
  }});
  await tx.loyaltyEntry.create({data:{
   userId,orderId,kind:"SPEND",points:-finalPoints,
   idempotencyKey:`order:${orderId}:invoice-spend:v1`,
   note:"Final spend on agreed Invoice"
  }});
 }
}
