import assert from "node:assert/strict";
import {test} from "node:test";
import {capturePricing, invoiceTax, manualDiscountBaseCents, priceManualOrderDiscount, readPricing, reviseOrderPricing} from "../src/shared/lib/tax";

const at = new Date("2026-12-10T20:19:00Z");
const items = (amounts:number[]) => amounts.map((price,i) => ({
  productId:i+1, variationId:null, quantity:1,
  product:{name:`Test item ${i+1}`,price,discountPrice:null,promotionExcluded:false},
}));

test("guest enquiry: 10% of €157.25 rounds to €15.73 and persists through snapshot and invoice totals", () => {
  const prior = capturePricing(items([9,22.50,13,25.25,25.50,41,21]), "DEU", 0, at);
  const saved = priceManualOrderDiscount(prior,10);
  assert.equal(prior.discountGrossCents,0);
  assert.equal(saved.discountGrossCents,1573);
  assert.equal(saved.totalGrossCents,14152);
  assert.equal(invoiceTax(saved,at).grossCents,14152);
  assert.equal(readPricing(saved)?.manualDiscountPercent,10);
  assert.deepEqual(saved.lines,prior.lines);
});

test("sale, day-offer, protected, gift and unknown eligibility do not lower shipping or the excluded lines", () => {
  const prior = capturePricing(items([20,10,9,8,7,6]),"DEU",0,at);
  prior.lines[1].couponExcluded = true; // sale
  prior.lines[2].dayOfferPercent = 10;
  prior.lines[3].promotionExcluded = true;
  prior.lines[4].couponExcluded = true; // qualifying gift promotion
  delete prior.lines[5].couponExcluded;
  assert.equal(manualDiscountBaseCents(prior),2000);
  assert.ok(prior.shippingGrossCents>0);
  const saved = priceManualOrderDiscount(prior,10);
  assert.equal(saved.discountGrossCents,200);
  assert.equal(saved.shippingGrossCents,prior.shippingGrossCents);
  assert.equal(saved.totalGrossCents,prior.totalGrossCents-200);
});

test("subsequent item edits recompute the manual percentage; remove preserves the original quoted prices", () => {
  const catalog = items([90,20]);
  const prior = capturePricing(catalog,"DEU",0,at);
  const saved = priceManualOrderDiscount(prior,10);
  const changed = reviseOrderPricing([{...catalog[0],quantity:2},catalog[1]],"DEU",10,at,saved);
  assert.equal(changed.manualDiscountPercent,10);
  assert.equal(changed.discountGrossCents,2000);
  const removed = priceManualOrderDiscount(changed,0);
  assert.equal(removed.manualDiscountPercent,undefined);
  assert.equal(removed.discountGrossCents,0);
  assert.equal(removed.totalGrossCents,20000);
  assert.throws(() => priceManualOrderDiscount(changed,101), /INVALID_MANUAL_PERCENT/);
  assert.throws(() => priceManualOrderDiscount(changed,3.5), /INVALID_MANUAL_PERCENT/);
});

test("protected original bottles remain excluded even if a legacy snapshot flag is stale", () => {
  const prior = capturePricing(items([190,350,20]), "DEU", 0, at);
  prior.lines[0].productId = 711;
  prior.lines[1].productId = 586;
  prior.lines[2].productId = 417; // eligible decant
  assert.equal(priceManualOrderDiscount(prior,10).discountGrossCents,200);
});
