import assert from "node:assert/strict";
import {register} from "node:module";
import type {Prisma} from "@prisma/client";
import {capturePricing} from "../src/shared/lib/tax";

// The empty export replaces Next's server boundary marker only in this standalone test runner.
register("data:text/javascript,"+encodeURIComponent(`export function resolve(s,c,next){
 if(s==="server-only")return {url:"data:text/javascript,export{}",shortCircuit:true};
 return next(s,c);
}`),import.meta.url);


const at=new Date("2026-11-22T12:00:00Z");
const quote=capturePricing([{productId:17,variationId:null,quantity:1,product:{name:"Test",price:60,discountPrice:null,productGroup:{onTap:false}}}],"DEU",10,at);
quote.loyaltyDiscountCents=100;
quote.totalGrossCents-=100;
const order={id:123,userId:8 as number|null,createdAt:at,status:"PENDING",invoice:null as null|{id:number},
 fulfillment:null as null|{paymentConfirmedAt?:Date;shippedConfirmedAt?:Date},shipments:[] as {status:string}[],
 promocode:"WELCOME10",discount:10,totalAmount:quote.totalGrossCents/100,peymentId:null,pricingSnapshot:{...quote}};
const policy={code:"WELCOME10",epoch:1,perUserLimit:1,globalLimit:100,usedCount:1,active:false,createdAt:new Date("2026-09-01")};
const firstRedemption={id:"redemption",orderId:123,userId:8,code:"WELCOME10",epoch:1,discountCents:quote.discountGrossCents,redeemedAt:at};
type Entry={kind:string;points:number;userId:number;idempotencyKey:string};
type State={order:typeof order;policy:typeof policy|null;redemption:typeof firstRedemption|null;wallet:number;usedByOtherOrder:number;branchUses:number;entries:Entry[]};
function fixture(patch:Partial<State>={}){
 let state:State={order,policy,redemption:firstRedemption,wallet:500,usedByOtherOrder:0,branchUses:0,
  entries:[{kind:"RESERVE",points:-100,userId:8,idempotencyKey:"order:123:reserve:v1"}],...patch};
 state=structuredClone(state);
 let tail:Promise<unknown>=Promise.resolve();
 const log:string[]=[];
 const apply=async <T>(operation:(tx:Prisma.TransactionClient)=>Promise<T>)=>{
  const run=tail.then(async()=>{
   const txState=structuredClone(state);
   const tx={
    $queryRaw:async (s:TemplateStringsArray)=>{log.push(s.join("?"));return [];},
    order:{
     findUnique:async()=>txState.order,
     count:async()=>txState.branchUses,
     update:async({data}:{data:Partial<typeof order>})=>Object.assign(txState.order,data),
    },
    promoCode:{findFirst:async()=>({id:17})},
    couponPolicy:{
     findUnique:async({where}:{where:{code:string}})=>txState.policy?.code===where.code?txState.policy:null,
     updateMany:async({where}:{where:{epoch:number}})=>{
      if(!txState.policy||txState.policy.epoch!==where.epoch||!txState.policy.usedCount)return {count:0};
      txState.policy.usedCount--;return {count:1};
     },
     update:async()=>{txState.policy!.usedCount++;},
    },
    couponRedemption:{
     findUnique:async()=>txState.redemption,
     count:async()=>txState.usedByOtherOrder,
     delete:async()=>{txState.redemption=null;},
     create:async({data}:{data:Omit<typeof firstRedemption,"id">})=>{assert.equal(txState.redemption,null);txState.redemption={id:"new",...data};},
    },
    loyaltyEntry:{
     findMany:async()=>txState.entries,
     create:async({data}:{data:Entry})=>{
      assert.ok(!txState.entries.some(row=>row.idempotencyKey===data.idempotencyKey));
      txState.entries.push(data);
     },
    },
    loyaltyWallet:{
     update:async({data}:{data:{balancePoints:{increment:number}}})=>{txState.wallet+=data.balancePoints.increment;},
     updateMany:async({where,data}:{where:{balancePoints:{gte:number}};data:{balancePoints:{decrement:number}}})=>{
      if(txState.wallet<where.balancePoints.gte)return {count:0};
      txState.wallet-=data.balancePoints.decrement;return {count:1};
     },
    },
   };
   const result=await operation(tx as unknown as Prisma.TransactionClient);
   state=txState;
   return result;
  });
  tail=run.catch(()=>{});
  return run;
 };
 return {apply,read:()=>state,log};
}

export async function testOrderRestoration(){
const {changeEnquiryStatus,settlePointsAtInvoice}=await import("../src/shared/server-lib/preinvoice-loyalty");
const normal=fixture();
const original=structuredClone(normal.read().order);
for(const returnTo of ["PENDING","SUCCEEDED"] as const){
 await Promise.all([1,2].map(()=>normal.apply(tx=>changeEnquiryStatus(tx,123,"CENCELLED"))));
 assert.equal(normal.read().wallet,600);
 assert.equal(normal.read().redemption,null);
 assert.equal(normal.read().policy?.usedCount,0);
 assert.equal(normal.read().order.totalAmount,original.totalAmount);
 await Promise.all([1,2].map(()=>normal.apply(tx=>changeEnquiryStatus(tx,123,returnTo))));
 assert.deepEqual(normal.read().order,{...original,status:returnTo});
 assert.equal(normal.read().wallet,500);
 assert.equal(normal.read().policy?.usedCount,1);
 assert.equal(normal.read().redemption?.discountCents,quote.discountGrossCents);
 assert.equal(normal.read().redemption?.redeemedAt.toISOString(),at.toISOString());
 assert.equal(normal.read().entries.filter(e=>e.kind==="EARN").length,0);
}
await normal.apply(tx=>changeEnquiryStatus(tx,123,"CENCELLED"));
await normal.apply(tx=>changeEnquiryStatus(tx,123,"PENDING"));
await normal.apply(tx=>settlePointsAtInvoice(tx,123,8,quote));
assert.equal(normal.read().entries.filter(e=>e.kind==="RESERVATION_CANCELLED").length,3);
assert.equal(normal.read().entries.filter(e=>e.kind==="RESERVATION_RESTORED").length,3);
assert.equal(normal.read().entries.filter(e=>e.kind==="SPEND").reduce((n,e)=>n+e.points,0),-100);
assert.match(normal.log[0],/Order.*FOR UPDATE/);

const old=fixture({order:{...order,status:"CENCELLED"},wallet:600,redemption:null,policy:{...policy,usedCount:0},
 entries:[{kind:"RESERVE",points:-100,userId:8,idempotencyKey:"old-hold"},{kind:"RESERVATION_CANCELLED",points:100,userId:8,idempotencyKey:"order:123:cancel-reservation:v1"}]});
await old.apply(tx=>changeEnquiryStatus(tx,123,"PENDING"));
assert.equal(old.read().wallet,500);
assert.equal(old.read().policy?.usedCount,1);

const blocked=fixture({order:{...order,status:"CENCELLED"},wallet:99,redemption:null,policy:{...policy,usedCount:0},
 entries:[{kind:"RESERVE",points:-100,userId:8,idempotencyKey:"original"},{kind:"RESERVATION_CANCELLED",points:100,userId:8,idempotencyKey:"cancelled"}]});
await assert.rejects(blocked.apply(tx=>changeEnquiryStatus(tx,123,"PENDING")),/RESTORE_POINTS_UNAVAILABLE/);
assert.equal(blocked.read().order.status,"CENCELLED");
assert.equal(blocked.read().policy?.usedCount,0);
assert.equal(blocked.read().redemption,null);
assert.equal(blocked.read().wallet,99);

const noLedger=fixture({order:{...order,status:"CENCELLED"},redemption:null,entries:[]});
await assert.rejects(noLedger.apply(tx=>changeEnquiryStatus(tx,123,"PENDING")),/LOYALTY_LEDGER_MISMATCH/);
assert.equal(noLedger.read().wallet,500);
assert.equal(noLedger.read().redemption,null);

const reused=fixture({order:{...order,status:"CENCELLED"},redemption:null,usedByOtherOrder:1});
await assert.rejects(reused.apply(tx=>changeEnquiryStatus(tx,123,"PENDING")),/RESTORE_COUPON_REUSED/);

const expiredGuest=fixture({order:{...order,status:"CENCELLED",userId:null,promocode:"BLACK15",pricingSnapshot:{...quote,loyaltyDiscountCents:0,totalGrossCents:quote.totalGrossCents+100},totalAmount:(quote.totalGrossCents+100)/100},
 policy:null,redemption:null,entries:[]});
await expiredGuest.apply(tx=>changeEnquiryStatus(tx,123,"SUCCEEDED"));
assert.equal(expiredGuest.read().order.status,"SUCCEEDED");
assert.equal(expiredGuest.read().order.promocode,"BLACK15");
assert.equal(expiredGuest.read().entries.length,0);

const legacyPaid=fixture({order:{...order,status:"CENCELLED",invoice:{id:1}}});
await assert.rejects(legacyPaid.apply(tx=>changeEnquiryStatus(tx,123,"PENDING")),/INVOICE_EXISTS_USE_STORNO/);
const confirmed=fixture({order:{...order,fulfillment:{paymentConfirmedAt:at}}});
await assert.rejects(confirmed.apply(tx=>changeEnquiryStatus(tx,123,"CENCELLED")),/PAYMENT_EXISTS_REFUND_PROCEDURE/);
const carrier=fixture({order:{...order,shipments:[{status:"IN_TRANSIT"}]}});
await assert.rejects(carrier.apply(tx=>changeEnquiryStatus(tx,123,"CENCELLED")),/SHIPPING_ALREADY_CONFIRMED/);

console.log("Order restoration: original totals, repeated/concurrent transitions, coupon bookkeeping, points settlement, rollback and shipping/payment guards passed (isolated transaction fixtures).");
}
