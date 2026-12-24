import assert from 'node:assert/strict';
import {deliveryStage,trackingUrl,demoAccount,accountOrderStatusLabel,accountGiftLines} from '../src/shared/lib/customer-account';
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
for(const order of demoAccount().orders){assert.equal(Math.round(((order.subtotal||0)+(order.shipping||0)-(order.discount||0)-(order.loyaltyDiscount||0))*100),Math.round(order.total*100));assert.equal(Math.round(order.items.reduce((sum,i)=>sum+(i.total||0),0)*100),Math.round((order.subtotal||0)*100));}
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

import {accountRewardExamples,accountSavingsProgress} from '../src/shared/lib/customer-account-overview';
import {pointRedemptionQuote} from '../src/shared/lib/loyalty-arithmetic';
import {readFileSync} from 'node:fs';
const examples=accountRewardExamples();
assert.deepEqual(examples,[{points:200,euros:2,minEligibleEuros:10},{points:1000,euros:10,minEligibleEuros:50},{points:2000,euros:20,minEligibleEuros:100}]);
for(const example of examples){
 assert.equal(pointRedemptionQuote({balancePoints:10000,eligibleAfterCouponCents:example.minEligibleEuros*100}).discountCents,example.points);
 assert.equal(pointRedemptionQuote({balancePoints:10000,eligibleAfterCouponCents:example.minEligibleEuros*100-1}).discountCents,example.points-1);
}
assert.deepEqual(accountSavingsProgress(137),{earnedInStep:37,pointsToNextEuro:63});
assert.deepEqual(accountSavingsProgress(1000),{earnedInStep:0,pointsToNextEuro:100});
assert.deepEqual(accountSavingsProgress(-5),{earnedInStep:0,pointsToNextEuro:100});
const accountUI=readFileSync(new URL('../src/shared/components/shared/customer-account.tsx',import.meta.url),'utf8');
assert.match(accountUI,/Примеры списания, не отдельные купоны/);
assert.match(accountUI,/Beispiele für die Einlösung, keine separaten Gutscheine/);
assert.match(accountUI,/href="\/checkout"/);
assert.match(accountUI,/href="\/withdrawal"/);
assert.doesNotMatch(accountUI,/Sparkles|FourPointStar|StarIcon/);
const loader=readFileSync(new URL('../src/shared/server-lib/customer-account.ts',import.meta.url),'utf8');
assert.match(loader,/WHERE user_id=\$\{userId\} AND redeemed_at IS NULL LIMIT 1/);
assert.match(loader,/policy.kind!==`JARDIN:\$\{userId\}`/);
assert.match(loader,/checkCouponPolicy\(prisma,policy,userId,now\)/);
assert.match(loader,/if\(!user\?\.verified\) return null;/);
assert.doesNotMatch(loader,/claimJardinAward|dispatchJardinMail/);
console.log('Account overview: flexible examples use the actual 20% cap, progress milestones, verified-account coupon scope and preserved withdrawal/checkout routes passed (pure/static).');

// A gift remains a stored historic order line, not a clickable catalog item or a new reward.
const snapshots=[{snapshot:{giftName:'Montale Mukhallat',giftMl:2,giftGrossCents:0}}, {snapshot:null}, {snapshot:{giftName:'Invalid',giftMl:0}}, {snapshot:{giftName:'Invalid',giftMl:'2'}}];
assert.deepEqual(accountGiftLines(snapshots),[{name:'Montale Mukhallat',ml:2}]);
assert.deepEqual(accountGiftLines([]),[]);
for(const baseline of demoAccount().orders){assert.equal(baseline.loyaltyDiscount,0);assert.deepEqual(baseline.gifts,[]);}
assert.match(loader,/where:\{userId,createdAt:\{gte:user.verified\}\}/);
assert.match(loader,/promotions:\{select:\{snapshot:true\}/);
assert.match(loader,/gifts:accountGiftLines\(o.promotions\)/);
assert.match(loader,/loyaltyDiscount:pricing\?\(pricing.loyaltyDiscountCents\?\?0\)\/100:null/);
assert.match(accountUI,/Списано баллами','Mit Punkten eingelöst/);
assert.match(accountUI,/gift.name\} · \{gift.ml\} ml<\/span><p>\{t\('Подарок к заказу','Geschenk zur Bestellung'\)/);
console.log('Stored gift and loyalty deduction display regression checks passed (pure/static).');
