import assert from "node:assert/strict";
import test from "node:test";
import { catalogGrossPrice, offerPrices, CATALOG_ROUNDING_START_MS as at, isExactTenPercent } from "../src/shared/lib/day-offer";
import { capturePricing, invoiceTax, readPricing, reviseOrderPricing, splitGross } from "../src/shared/lib/tax";
import { minimumOrderGoodsCents, meetsMinimumOrder } from "../src/shared/lib/minimum-order";
import { formatRetailPrice } from "../src/shared/lib/money";
const before = new Date(at-1), after = new Date(at);
const item=(price:number,quantity=1,onTap=false,packMl?:number,id=1,extra:Record<string,unknown>={})=>({productId:id,variationId:null,quantity,packMl,product:{name:"Fixture",price,discountPrice:null,productGroup:{onTap},...extra}});

test("nearest whole euro exactly as approved; historical VAT prices stay in cents",()=>{
 for(const [basis,old,expected] of [[25,29.75,30],[13.5,16.07,16],[8.8,10.47,10],[4.9,5.83,6],[65,77.35,77],[302.52,360,360],[10.92,12.99,13],[25.63,30.5,31]]) {
  assert.equal(catalogGrossPrice(basis,at-1),old);
  assert.equal(catalogGrossPrice(basis,at),expected);
  assert.equal(formatRetailPrice(expected),String(expected));
 }
 assert.equal(catalogGrossPrice(0,at),0);
 assert.equal(catalogGrossPrice(.1,at),1);
});
test("each 2/3/5/10/20/30 ml package rounds once; multiple packs and bottles multiply the actual selling price",()=>{
 for(const ml of [2,3,5,10,20,30]){
  const one=offerPrices({price:3.9},ml,true,at,true,ml), three=offerPrices({price:3.9},3*ml,true,at,true,ml);
  assert.equal(one.effective,Math.round(offerPrices({price:3.9},ml,true,at-1).effective));
  assert.equal(three.effective,3*one.effective);
 }
 assert.equal(offerPrices({price:4.9},2,false,at).effective,12);
 assert.equal(offerPrices({price:4.9},2,false,at-1).effective,11.66);
 assert.equal(offerPrices({price:25},1,false,at,false).effective,25);
});
test("Siwa and fixed sales round independently; no new coupon eligibility, no false percentage",()=>{
 const week={dayOfferStartsAt:new Date(at-86400000),dayOfferEndsAt:new Date(at+86400000)};
 const siwa=offerPrices({price:2.8,...week},5,true,at,true,5);
 assert.equal(siwa.regular,18); assert.equal(siwa.effective,16); assert.equal(siwa.dayOffer,true); assert.equal(isExactTenPercent(18,16),false);
 const tiny=offerPrices({price:10.92,discountPrice:10.9},1,false,at);
 assert.equal(tiny.effective,13); assert.equal(tiny.discounted,false); assert.equal(tiny.discountRule,true);
 const q=capturePricing([item(10.92,1,false,undefined,1,{discountPrice:10.9}),item(25,1,false,undefined,2)],"DEU",10,after);
 assert.equal(q.lines[0].couponExcluded,true);assert.equal(q.discountGrossCents,300);
});
test("rounded cart, threshold, shipping, coupons and invoice use one posted gross amount",()=>{
 const items=[item(3.9,4,true,2,1),item(65,1,false,undefined,251),item(4.9,1,false,undefined,2)];
 const q=capturePricing(items,"DEU",0,after);
 assert.deepEqual(q.lines.map(x=>x.grossCents),[2000,7700,600]);assert.equal(q.subtotalGrossCents,10300);assert.equal(q.shippingGrossCents,0);assert.equal(q.totalGrossCents,10300);
 assert.equal(minimumOrderGoodsCents(items,at),10300);
 assert.equal(meetsMinimumOrder(minimumOrderGoodsCents([item(3.9,4,true,2)],at)),true);
 assert.equal(capturePricing([item(4.9)],"DEU",0,after).shippingGrossCents,495);
 const tax=invoiceTax(q,after);assert.equal(tax.netCents+tax.vatCents,10300);assert.equal(tax.rateBasisPoints,1900);
 assert.equal(splitGross(1300,1900).netCents,1092);assert.equal(splitGross(1300,1900).vatCents,208);
 assert.deepEqual(readPricing(q),q);
 const prior=capturePricing([item(4.9),item(3.9,2,true,2,2)],"DEU",0,before);
 const edited=reviseOrderPricing([item(99),item(99,2,true,2,2)],"DEU",0,after,prior);
 assert.deepEqual(edited.lines,prior.lines);
 const newq=capturePricing([item(4.9),item(3.9,2,true,2,2)],"DEU",0,after);
 const newEdited=reviseOrderPricing([item(99,3),item(99,6,true,2,2)],"DEU",0,after,newq);
 assert.deepEqual(newEdited.lines.map(l=>l.grossCents),[1800,3000]);
});
