import fs from "node:fs";
import {jewelryMarkupOptions} from "../src/shared/lib/jewelry-catalog-draft";
import {assessJewelryRelease,type JewelryReleaseRow} from "../src/shared/lib/jewelry-release";

const [input, rateArg, clockArg] = process.argv.slice(2);
if (!input || !rateArg || !clockArg) throw new Error("Usage: tsx scripts/check-jewelry-release.ts private-review.json VAT-basis-points ISO-timestamp");
const rows:unknown=JSON.parse(fs.readFileSync(input,"utf8"));
if(!Array.isArray(rows)||rows.length===0||rows.some(r=>!r||typeof r!=="object"||Array.isArray(r))) throw new Error("Expected a non-empty array of variant evidence records");
const rate=Number(rateArg),now=Date.parse(clockArg);
const normalizedSkus=rows.map(r=>typeof r.supplierSku==="string"?r.supplierSku.trim().toUpperCase():"");
const seen=new Set<string>(),duplicates=new Set<string>();
for (const sku of normalizedSkus) {if(seen.has(sku)) duplicates.add(sku); seen.add(sku);}
const report=rows.map((row:JewelryReleaseRow,i)=>{
  const result=assessJewelryRelease(row,now,rate);
  if(duplicates.has(normalizedSkus[i])) {result.missing.push("duplicate-sku");result.ready=false;}
  return {...result,markup:result.priceFloor?jewelryMarkupOptions(result.priceFloor.netCents/2,rate):null};
});
console.log(JSON.stringify({total:report.length,ready:report.filter(r=>r.ready).length,onHold:report.filter(r=>!r.ready).length,report},null,2));
if(report.some(r=>!r.ready)) process.exitCode=2;
