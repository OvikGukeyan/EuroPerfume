'use server';
import {prisma} from '@/prisma/prisma-client';
import {getUserSession} from '@/src/shared/server-lib/get-user-session';
import {lockShippingOrder} from '@/src/shared/server-lib/shipping-order-guard';
import {deliveryAddressEditSchema,editableGermanHomeShipment} from '@/src/shared/lib/delivery-address-edit';
import {normalizeDhlGermanHouseNumber} from '@/src/shared/lib/dhl-german-house-number';
type ErrorCode='FORBIDDEN'|'INVALID_INPUT'|'UNSUPPORTED'|'NOT_FOUND'|'STALE'|'LOCKED'|'UNAVAILABLE';
export async function editOrderDeliveryAddress(input:unknown):Promise<{ok:true;changed:boolean}|{ok:false;error:ErrorCode}>{
 const user=await getUserSession(),actor=Number(user?.id);
 if(!user||user.role!=='ADMIN'||!Number.isSafeInteger(actor)||actor<1)return {ok:false,error:'FORBIDDEN'};
 if(process.env.ORDER_DELIVERY_ADDRESS_EDIT_ENABLED!=='yes')return {ok:false,error:'UNAVAILABLE'};
 const parsed=deliveryAddressEditSchema.safeParse(input);
 if(!parsed.success)return {ok:false,error:'INVALID_INPUT'};
 const d=parsed.data,next={deliveryAddress:d.street,deliveryHouseNumber:normalizeDhlGermanHouseNumber(d.street,d.house)!,deliveryZip:d.zip,deliveryCity:d.city};
 try{return await prisma.$transaction(async tx=>{
  const locked=await lockShippingOrder(tx,d.orderId);
  if(!locked)return {ok:false,error:'NOT_FOUND'};
  const old=locked.order;
  if(!editableGermanHomeShipment(old.deliveryCountry,old.shippingMethod))return {ok:false,error:'UNSUPPORTED'};
  if(old.anyShipment||old.trackingCode||old.handover||locked.attempt||old.status==='CENCELLED'||old.status==='SUCCEEDED')return {ok:false,error:'LOCKED'};
  if(old.updatedAt.getTime()!==Date.parse(d.updatedAt))return {ok:false,error:'STALE'};
  const before={deliveryAddress:old.deliveryAddress,deliveryHouseNumber:old.deliveryHouseNumber,deliveryZip:old.deliveryZip,deliveryCity:old.deliveryCity};
  if(Object.keys(next).every(k=>next[k as keyof typeof next]===before[k as keyof typeof before]))return {ok:true,changed:false};
  await tx.order.update({where:{id:d.orderId},data:next,select:{id:true}});
  await tx.$executeRaw`INSERT INTO europerfume_internal.delivery_address_audit (order_id,actor_user_id,reason,old_address,new_address) VALUES (${d.orderId},${actor},${d.reason},${JSON.stringify(before)}::jsonb,${JSON.stringify(next)}::jsonb)`;
  return {ok:true,changed:true};
 },{isolationLevel:"ReadCommitted"});}catch{console.warn('[delivery-address] edit unavailable');return {ok:false,error:'UNAVAILABLE'};}
}
