import assert from "node:assert/strict";
import test from "node:test";
import { jewelryPriceFloor, searchJewelry, stageJewelry, type JewelrySourceVariant } from "../src/shared/lib/jewelry-catalog-draft";

const row: JewelrySourceVariant = {
  supplierSku:"0297408-188", styleId:"75769", gtin:"8721199273823",
  sourceUrl:"https://de.yehwang.com/edelstahl-creolen-in-geometrischer-form-schlichte-alltags-serie-damenschmuck-75769.html",
  category:"earrings",title:{ru:"Геометрические серьги-кольца",de:"Geometrische Creolen"},
  brand:"lumé",color:{ru:"Золотистый",de:"Goldfarben"},size:{ru:"1,8 × 0,7 × 2 см",de:"1,8 × 0,7 × 2 cm"},
  material:{ru:"Нержавеющая сталь",de:"Edelstahl"},wholesaleNetCents:750,
};
const silver: JewelrySourceVariant = {...row,supplierSku:"0297408-118",gtin:undefined,color:{ru:"Серебристый",de:"Silberfarben"}};

test("the minimum is double landed costs before VAT, never rounded below the floor", () => {
  assert.deepEqual(jewelryPriceFloor(500,1900),{netCents:1000,grossCents:1190});
  assert.deepEqual(jewelryPriceFloor(501,1900),{netCents:1002,grossCents:1193});
  assert.deepEqual(jewelryPriceFloor(500,0),{netCents:1000,grossCents:1000});
  assert.throws(()=>jewelryPriceFloor(0,1900));
});
test("stock and sourcing costs are not invented; colors stay distinct by supplier SKU", () => {
  const draft=stageJewelry([row,row,silver],1900);
  assert.equal(draft.variants.length,2);
  assert.ok(draft.variants.every(v=>v.status==="draft" && v.priceFloor===null && v.stock===undefined));
  assert.equal(draft.variants[0].styleId,draft.variants[1].styleId);
  const conflicts=stageJewelry([row,{...row,wholesaleNetCents:1000},silver],1900);
  assert.deepEqual(conflicts.conflictingSkus,[row.supplierSku]);
  assert.equal(conflicts.variants.length,1);
});
test("searches both languages and SKU, then filters material, color and real price", () => {
  const {variants}=stageJewelry([{...row,costAllocationCents:50},{...silver,costAllocationCents:50}],1900);
  assert.equal(searchJewelry(variants,{query:"серьги lume",category:"earrings",attributes:{material:"Edelstahl",color:"Silberfarben"}},"de")[0]?.supplierSku,silver.supplierSku);
  assert.equal(searchJewelry(variants,{query:row.supplierSku},"ru").length,1);
  assert.equal(searchJewelry(variants,{grossPriceTo:1903},"ru").length,0);
  assert.equal(searchJewelry(variants,{grossPriceTo:1904},"ru").length,2);
  assert.equal(searchJewelry(variants,{category:"rings"},"de").length,0);
});

test("switching variant resets gallery and selects the same SKU's own price", async () => {
  const { variantDisplay } = await import("../src/shared/lib/jewelry-catalog-draft");
  const rows = [
    { supplierSku: "gold", images: ["gold.webp"], priceFloor: { grossCents: 2000 } },
    { supplierSku: "silver", images: ["silver.webp", "silver-side.webp"], priceFloor: { grossCents: 1750 } },
    { supplierSku: "unknown-cost", priceFloor: null },
  ];
  assert.equal(variantDisplay(rows, "gold")?.grossCents, 2000);
  assert.deepEqual(variantDisplay(rows, "silver")?.images, ["silver.webp", "silver-side.webp"]);
  assert.equal(variantDisplay(rows, "silver")?.grossCents, 1750);
  assert.equal(variantDisplay(rows, "silver")?.activeImageIndex, 0);
  assert.deepEqual(variantDisplay(rows, "unknown-cost")?.images, []);
  assert.equal(variantDisplay(rows, "unknown-cost")?.grossCents, null);
  assert.equal(variantDisplay(rows, "not-a-sku"), null);
});

test("targets 150% markup and never recommends a price below the 100% floor",async()=>{
 const {jewelryMarkupOptions}=await import("../src/shared/lib/jewelry-catalog-draft");
 assert.deepEqual(jewelryMarkupOptions(500,1900),{minimumGrossCents:1190,targetGrossCents:1488,recommendedGrossCents:1488});
 assert.equal(jewelryMarkupOptions(500,1900,1350).recommendedGrossCents,1350);
 assert.equal(jewelryMarkupOptions(500,1900,1189).recommendedGrossCents,null);
});
