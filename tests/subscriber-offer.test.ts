import assert from 'node:assert/strict';
import test from 'node:test';
import { couponQuote } from '../src/shared/lib/coupon-eligibility';
import { SUBSCRIBER_OFFER, subscriberOfferSendOpen } from '../src/shared/lib/subscriber-offer';
const now=Date.parse(SUBSCRIBER_OFFER.startsAt);
const code='EPDEC10-FIXTURE';
const line=(grossCents:number,excluded=false,newsletterPerfume=true)=>({productId:1,grossCents,excluded,newsletterPerfume});
const quote=(lines:ReturnType<typeof line>[], at=now)=>couponQuote(lines,10,code,at);

test('€79.99 fails and exactly €80 qualifies', ()=>{
 assert.equal(quote([line(7999)]).discountCents,0);
 assert.equal(quote([line(8000)]).discountCents,800);
});
test('no sale or nonperfume subsidy toward minimum',()=>{
 assert.equal(quote([line(7999),line(1,true),line(1,false,false)]).discountCents,0);
 assert.equal(quote([line(8000),line(9000,true),line(5000,false,false)]).discountCents,800);
 assert.equal(quote([line(15000,true)]).discountCents,0);
});
test('Berlin start inclusive, next midnight exclusive',()=>{
 assert.equal(quote([line(8000)],now-1).discountCents,0);
 assert.equal(quote([line(8000)],Date.parse(SUBSCRIBER_OFFER.endsAt)-1).discountCents,800);
 assert.equal(quote([line(8000)],Date.parse(SUBSCRIBER_OFFER.endsAt)).discountCents,0);
});
test('regular coupon unaffected and new campaign fails closed without an eligibility flag',()=>{
 const item={productId:1,grossCents:9500,excluded:false};
 assert.equal(couponQuote([item],10,code,now).discountCents,0);
 assert.equal(couponQuote([item],10,'GENERIC10',now).discountCents,950);
});

import { capturePricing, reviseOrderPricing, readPricing } from '../src/shared/lib/tax';
import { renderSubscriberNewsletter } from '../src/shared/lib/subscriber-newsletter-template';
const item=(id:number,price:number,discountPrice:number|null=null,categoryId=1)=>({
 productId:id,variationId:null,quantity:1,product:{name:'Example',price,discountPrice,categoryId}
});
test('checkout snapshots match quote; shipping, sale and other category never qualify',()=>{
 const priced=capturePricing([item(710,80),item(1,30,20),item(2,200,null,5)],'DEU',10,new Date(now),undefined,false,new Set(),code);
 assert.equal(priced.discountGrossCents,800);
 const beforeThreshold=capturePricing([item(710,79.99)],'DEU',10,new Date(now),undefined,false,new Set(),code);
 assert.ok(beforeThreshold.shippingGrossCents>0);
 assert.equal(beforeThreshold.discountGrossCents,0);
 assert.ok(readPricing(priced)?.subscriberOffer);
});
test('pre-invoice changes preserve eligibility and never maintain a discount below the threshold',()=>{
 const previous=capturePricing([item(710,78),item(709,2),item(588,99,15)],'DEU',10,new Date(now),undefined,false,new Set(),code);
 assert.equal(previous.discountGrossCents,800);
 assert.equal(reviseOrderPricing([item(710,80),item(588,99,15),item(777,100)],'DEU',10,new Date(now),readPricing(previous)).discountGrossCents,0);
});
test('real German email has packshots, exact dates, exclusions and a personalized opt-out',()=>{
 const html=renderSubscriberNewsletter('EPDEC10-ABCDEF0123456789ABCD','test_token');
 assert.match(html,/EPDEC10-ABCDEF0123456789ABCD/);
 assert.match(html,/newsletter\/leave\?token=test_token/);
 assert.match(html,/11\.12\.2026, 23:59 Uhr \(MEZ\)/);
 assert.match(html,/Ausgenommen sind Sale-Artikel und andere Aktionsprodukte/);
 assert.equal((html.match(/<img /g)||[]).length,4);
 assert.doesNotMatch(html,/data:image|__PERSONAL_CODE__|__UNSUB_URL__/);
});

test('released subscriber discount does not return on a second pre-invoice edit',()=>{
 const single=item(710,40);
 const double={...single,quantity:2};
 const at=new Date(now);
 const afterOffer=new Date(SUBSCRIBER_OFFER.endsAt);
 const initial=capturePricing([double],'DEU',10,at,undefined,false,new Set(),code);
 assert.equal(initial.discountGrossCents,800);
 assert.equal(reviseOrderPricing([double],'DEU',10,afterOffer,initial).discountGrossCents,800);
 const released=reviseOrderPricing([single],'DEU',10,at,initial);
 assert.equal(released.discountGrossCents,0);
 const restored=reviseOrderPricing([double],'DEU',0,at,readPricing(released));
 assert.equal(restored.subtotalGrossCents,8000);
 assert.equal(restored.discountGrossCents,0);
});

test('email can go out tonight without enabling checkout before Berlin midnight',()=>{
 const sendAt=Date.parse('2026-12-08T18:00:00+01:00');
 assert.equal(subscriberOfferSendOpen(sendAt-1),false);
 assert.equal(subscriberOfferSendOpen(sendAt),true);
 assert.equal(subscriberOfferSendOpen(now-1),true);
 assert.equal(quote([line(8000)],now-1).discountCents,0);
 assert.equal(quote([line(8000)],now).discountCents,800);
 assert.equal(subscriberOfferSendOpen(Date.parse(SUBSCRIBER_OFFER.endsAt)),false);
});
