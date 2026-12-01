import assert from 'node:assert/strict';
import {deliveryStage,trackingUrl,demoAccount,accountOrderStatusLabel} from '../src/shared/lib/customer-account';
const noEvidence={paymentConfirmed:false,handoverConfirmed:false};
assert.equal(deliveryStage({...noEvidence,status:'NEW',shipmentStatus:null}),0);
assert.equal(deliveryStage({...noEvidence,status:'PENDING',shipmentStatus:null}),0);
assert.equal(deliveryStage({...noEvidence,status:'SUCCEEDED',shipmentStatus:'CREATED'}),0,'a label alone proves neither payment nor handover');
assert.equal(deliveryStage({...noEvidence,status:'SUCCEEDED',paymentConfirmed:true,shipmentStatus:'CREATED'}),1);
assert.equal(deliveryStage({...noEvidence,status:'SUCCEEDED',shipmentStatus:'IN_TRANSIT'}),2);
assert.equal(deliveryStage({...noEvidence,status:'SUCCEEDED',shipmentStatus:'DELIVERED'}),3);
assert.equal(deliveryStage({...noEvidence,status:'CENCELLED',shipmentStatus:'DELIVERED'}),-1);
assert.equal(trackingUrl('unknown','123'),null);
assert.equal(trackingUrl('DHL',null),null);
assert.ok(trackingUrl('DHL','a&b')?.endsWith('a%26b'));
for(const order of demoAccount().orders){assert.equal(Math.round(((order.subtotal||0)+(order.shipping||0)-(order.discount||0))*100),Math.round(order.total*100));assert.equal(Math.round(order.items.reduce((sum,i)=>sum+(i.total||0),0)*100),Math.round((order.subtotal||0)*100));}
console.log('Customer account status, tracking and demo totals passed');
const restoredUnpaid={status:"SUCCEEDED",shipmentStatus:null,paymentConfirmed:false,handoverConfirmed:false};
for(const ru of [true,false]){
 assert.equal(accountOrderStatusLabel(restoredUnpaid,ru),ru?"В обработке":"In Bearbeitung");
 assert.equal(accountOrderStatusLabel({...restoredUnpaid,shipmentStatus:"CREATED"},ru),ru?"В обработке":"In Bearbeitung");
 assert.equal(accountOrderStatusLabel({...restoredUnpaid,status:"PENDING"},ru),ru?"Ожидает оплаты":"Zahlung ausstehend");
 assert.equal(accountOrderStatusLabel({...restoredUnpaid,paymentConfirmed:true},ru),ru?"Оплачен · готовится к отправке":"Bezahlt · wird vorbereitet");
 assert.equal(accountOrderStatusLabel({...restoredUnpaid,handoverConfirmed:true},ru),ru?"Отправлен":"Versendet");
 assert.equal(accountOrderStatusLabel({...restoredUnpaid,shipmentStatus:"IN_TRANSIT"},ru),ru?"Отправлен":"Versendet");
 assert.equal(deliveryStage({...restoredUnpaid,shipmentStatus:"DELIVERED"}),3);
 assert.equal(deliveryStage({...restoredUnpaid,status:"CENCELLED",shipmentStatus:"DELIVERED"}),-1);
}
console.log("Customer order status: verified payment, handover and carrier stages remain distinct in RU and DE.");
