import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { capturePricing, reviseOrderPricing, readPricing } from "../src/shared/lib/tax";
import { copyJardinVoucherCode } from "../src/shared/lib/jardin-copy";
import { couponQuote } from "../src/shared/lib/coupon-eligibility";

const code="JARDIN-TEST";
const at=new Date("2026-12-20T14:00:00Z");
const item=(id:number,price:number,discountPrice:number|null=null,categoryId=1)=>({
  productId:id,variationId:null,quantity:1,product:{name:"Example",price,discountPrice,categoryId}
});
test("all exact Jardin tiers apply only to regular-price eligible lines, including other categories",()=>{
  for(const percentage of [5,10,15]){
    const priced=capturePricing([item(710,70),item(1,30,20),item(2,20,null,5),item(3,10)],"DEU",percentage,at,undefined,false,new Set([3]),code);
    assert.deepEqual(priced.lines.map(x=>x.couponExcluded),[false,true,false,true]);
    assert.equal(priced.discountGrossCents,90*percentage);
    const quote=couponQuote(priced.lines.map(l=>({productId:l.productId,grossCents:l.grossCents,excluded:!!l.couponExcluded})),percentage,code,at.getTime());
    assert.equal(quote.discountCents,priced.discountGrossCents);
    assert.equal(priced.totalGrossCents,priced.subtotalGrossCents+priced.shippingGrossCents-priced.discountGrossCents);
    assert.ok(readPricing(priced)?.jardinOffer);
  }
});
test("shipping alone cannot be discounted; original exclusion persists through pre-invoice edits",()=>{
  const onlySale=capturePricing([item(1,30,20)],"DEU",15,at,undefined,false,new Set(),code);
  assert.ok(onlySale.shippingGrossCents>0);
  assert.equal(onlySale.discountGrossCents,0);
  const initial=capturePricing([item(710,70),item(1,30,20)],"DEU",15,at,undefined,false,new Set(),code);
  const after=reviseOrderPricing([item(1,30),item(2,100)],"DEU",15,at,readPricing(initial));
  assert.equal(after.discountGrossCents,0);
});
test("actual API and checkout require a managed policy; checkout locks and consumes once",()=>{
  const read=(name:string)=>readFileSync(new URL("../"+name,import.meta.url),"utf8");
  const validation=read("src/app/api/promocode/validate/route.ts");
  const checkout=read("src/app/actions.ts");
  const policy=read("src/shared/server-lib/coupon-policies.ts");
  assert.match(validation,/jardin&&!policy/);
  assert.match(checkout,/jardin&&\(!couponPolicy/);
  assert.match(checkout,/requestedPoints&&\(subscriber\|\|jardin\)/);
  assert.match(checkout,/FROM "CouponPolicy" WHERE "code"=.*FOR UPDATE/);
  assert.match(checkout,/UPDATE europerfume_internal\.jardin_award SET redeemed_at=now\(\)[\s\S]+redeemed_at IS NULL/);
  assert.match(policy,/award\.percentage!==award\.discount/);
  assert.match(policy,/policy\.kind!==`JARDIN:\$\{userId\}`/);
});


test("copy writes exactly the displayed code and only reports success after clipboard write", async () => {
  const example = "TEST-JARDIN-COPY";
  let written = "";
  assert.equal(await copyJardinVoucherCode(example, {
    async writeText(value) { written = value; },
  }, () => assert.fail("successful write must not trigger manual selection")), "copied");
  assert.equal(written, example);
});

test("absent or blocked clipboard selects the code without claiming success", async () => {
  const example = "TEST-JARDIN-COPY";
  const blocked = { async writeText() { throw new Error("clipboard permission denied"); } };
  for (const clipboard of [undefined, blocked]) {
    let selected = false;
    assert.equal(await copyJardinVoucherCode(example, clipboard, () => { selected = true; }), "manual");
    assert.equal(selected, true);
  }
});
