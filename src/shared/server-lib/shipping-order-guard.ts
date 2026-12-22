import 'server-only';
import {randomUUID} from 'node:crypto';
import type {Prisma} from '@prisma/client';
import {prisma} from '@/prisma/prisma-client';
type Tx=Prisma.TransactionClient;
export type ShippingBlock='INVALID_ORDER'|'DHL_STALE_ADDRESS'|'DHL_ALREADY_CREATED'|'DHL_ATTEMPT_PENDING'|'DHL_RESULT_UNCONFIRMED';
type OrderShippingLock={updatedAt:Date;status:string;shippingMethod:string;deliveryCountry:string;trackingCode:string|null;deliveryAddress:string;deliveryHouseNumber:string;deliveryZip:string;deliveryCity:string;anyShipment:boolean;activeShipment:boolean;handover:boolean};

export async function lockShippingOrder(tx:Tx,orderId:number){
 const [locked]=await tx.$queryRaw<{id:number}[]>`SELECT id FROM public."Order" WHERE id=${orderId} FOR UPDATE`;
 if(!locked)return null;
 // Separate statement sees the committed shipment/attempt after waiting for row lock.
 const [order]=await tx.$queryRaw<OrderShippingLock[]>`SELECT o."updatedAt",o.status::text AS status,o."shippingMethod"::text AS "shippingMethod",o."deliveryCountry",o."trackingCode",o."deliveryAddress",o."deliveryHouseNumber",o."deliveryZip",o."deliveryCity",EXISTS(SELECT 1 FROM public."Shipment" s WHERE s."orderId"=o.id) AS "anyShipment",EXISTS(SELECT 1 FROM public."Shipment" s WHERE s."orderId"=o.id AND upper(s.status) NOT IN ('CANCELLED','CANCELED')) AS "activeShipment",EXISTS(SELECT 1 FROM public."OrderFulfillment" f WHERE f."orderId"=o.id AND f."shippedConfirmedAt" IS NOT NULL) AS handover FROM public."Order" o WHERE o.id=${orderId}`;
 const [attempt]=await tx.$queryRaw<{state:'CREATING'|'UNCONFIRMED'}[]>`SELECT state FROM europerfume_internal.dhl_label_attempt WHERE order_id=${orderId}`;
 const version=await tx.order.findUnique({where:{id:orderId},select:{updatedAt:true}});
 if(!version)return null;
 return {order:{...order,updatedAt:version.updatedAt},attempt:attempt?.state??null};
}
export async function reserveDhlLabel(orderId:number,version:Date):Promise<{ok:true;token:string}|{ok:false;error:ShippingBlock}>{
 const token=randomUUID();
 return prisma.$transaction(async tx=>{
  const locked=await lockShippingOrder(tx,orderId);
  if(!locked||locked.order.status==='CENCELLED'||locked.order.status==='SUCCEEDED')return {ok:false,error:'INVALID_ORDER'};
  if(locked.order.activeShipment||locked.order.trackingCode||locked.order.handover)return {ok:false,error:'DHL_ALREADY_CREATED'};
  if(locked.attempt)return {ok:false,error:locked.attempt==='CREATING'?'DHL_ATTEMPT_PENDING':'DHL_RESULT_UNCONFIRMED'};
  if(locked.order.updatedAt.getTime()!==version.getTime())return {ok:false,error:'DHL_STALE_ADDRESS'};
  await tx.$executeRaw`INSERT INTO europerfume_internal.dhl_label_attempt (order_id,token) VALUES (${orderId},${token}::uuid)`;
  return {ok:true,token};
 },{isolationLevel:"ReadCommitted"});
}
export async function releaseDhlLabel(tx:Tx,orderId:number,token:string){
 const n=await tx.$executeRaw`DELETE FROM europerfume_internal.dhl_label_attempt WHERE order_id=${orderId} AND token=${token}::uuid`;
 if(n!==1)throw Error('DHL attempt ownership mismatch');
}
export async function markDhlUnconfirmed(orderId:number,token:string){
 // If database temporarily unreachable, existing CREATING row still blocks retries.
 await prisma.$executeRaw`UPDATE europerfume_internal.dhl_label_attempt SET state='UNCONFIRMED' WHERE order_id=${orderId} AND token=${token}::uuid`;
}
