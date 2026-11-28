import assert from "node:assert/strict";
import test from "node:test";
import {assessJewelryRelease,type JewelryReleaseRow} from "../src/shared/lib/jewelry-release";
const now=Date.parse("2026-11-28T22:32:00Z");
const evidence={checkedAt:"2026-11-28T21:00:00Z",evidence:"synthetic evidence"};
const copy={ru:"Серьги",de:"Ohrringe"};
const row:JewelryReleaseRow={supplierSku:"test",styleId:"test",category:"earrings",sourceUrl:"https://supplier.example/item",title:copy,description:copy,material:copy,images:["/test.jpg"],brand:"test",unit:{ru:"пара",de:"Paar"},unitSize:1,warehouse:"EU",wholesaleNetCents:500,costAllocationCents:50,priceForUnit:evidence,landedCost:evidence,inventory:{...evidence,sellableUnits:2},manufacturer:{name:"test",postalAddress:"test",electronicAddress:"test@example.com",establishedInEU:true},safety:{status:"not-required",evidence:"checked"},jewelryMaterialEvidence:"checked",approvedRetailGrossCents:1309};
test("synthetic complete record meets the floor; no cents lost to rounding",()=>{
 assert.deepEqual(assessJewelryRelease(row,now,1900),{sku:"test",ready:true,missing:[],priceFloor:{netCents:1100,grossCents:1309}});
 assert(assessJewelryRelease({...row,approvedRetailGrossCents:1308},now,1900).missing.includes("approved-retail-price"));
});
test("preview prices/stock cannot be used as facts",()=>{
 const draft=assessJewelryRelease({...row,landedCost:undefined,inventory:undefined,priceForUnit:undefined,manufacturer:undefined},now,1900);
 assert.equal(draft.priceFloor,null);
 assert.equal(draft.ready,false);
 assert(draft.missing.includes("confirmed-warehouse-and-stock"));
 assert(draft.missing.includes("manufacturer"));
});
test("stale, future, sold out, conflicted, and certain missing category data stay blocked",()=>{
 assert(assessJewelryRelease({...row,inventory:{...evidence,checkedAt:"2026-11-27T20:00:00Z",sellableUnits:4}},now,1900).missing.includes("confirmed-warehouse-and-stock"));
 assert(assessJewelryRelease({...row,inventory:{...evidence,sellableUnits:0}},now,1900).missing.includes("confirmed-warehouse-and-stock"));
 assert(assessJewelryRelease({...row,inventory:{...evidence,checkedAt:"2026-11-29T00:00:00Z",sellableUnits:4}},now,1900).missing.includes("confirmed-warehouse-and-stock"));
 assert(assessJewelryRelease({...row,category:"scarves",unresolvedConflict:true},now,1900).missing.includes("supplier-conflict"));
 assert(assessJewelryRelease({...row,category:"scarves"},now,1900).missing.includes("fibres"));
 assert(assessJewelryRelease({...row,category:"sunglasses"},now,1900).missing.includes("eyewear-documents"));
 assert(assessJewelryRelease({...row,manufacturer:{...row.manufacturer!,establishedInEU:false}},now,1900).missing.includes("eu-responsible-person"));
});

test("production Vercel refuses demo pricing even if preview override is left on",async()=>{
 const {canShowJewelryDemo}=await import("../src/shared/lib/jewelry-preview-enabled");
 assert.equal(canShowJewelryDemo("production","production","1"),false);
 assert.equal(canShowJewelryDemo("production","preview",undefined),true);
 assert.equal(canShowJewelryDemo("development",undefined,undefined),true);
 assert.equal(canShowJewelryDemo("production",undefined,undefined),false);
});
