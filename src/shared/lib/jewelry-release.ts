import { jewelryCategories, jewelryPriceFloor, type JewelrySourceVariant } from "./jewelry-catalog-draft";

type Party = { name:string; postalAddress:string; electronicAddress:string };
type DatedEvidence = { checkedAt:string; evidence:string };
export type JewelryReleaseRow = JewelrySourceVariant & {
  unitSize?: number;
  priceForUnit?: DatedEvidence;
  landedCost?: DatedEvidence;
  inventory?: DatedEvidence & { sellableUnits:number };
  manufacturer?: Party & { establishedInEU:boolean };
  euResponsiblePerson?: Party;
  safety?: { evidence:string; status:"not-required"|"provided"; de?:string };
  textileComposition?: {de:string; evidence:string};
  eyewear?: {declarationOfConformity:string; instructionsDe:string};
  jewelryMaterialEvidence?: string;
  approvedRetailGrossCents?: number;
  unresolvedConflict?: boolean;
};

const isText=(s:unknown):s is string=>typeof s==="string"&&s.trim().length>0;
const validInt=(n:unknown):n is number=>typeof n==="number"&&Number.isSafeInteger(n);
const partyComplete=(p:Party|undefined)=>Boolean(p&&[p.name,p.postalAddress,p.electronicAddress].every(isText));
const jewelry=new Set(["earrings","necklaces","bracelets","rings","anklets","charms","brooches","sets"]);
const maxDays=7;
const maxStockHours=24;

function fresh(e:DatedEvidence|undefined, now:number, maxAgeHours:number) {
  if (!e||!isText(e.evidence)||!/T.*(?:Z|[+-]\d{2}:\d{2})$/i.test(e.checkedAt)) return false;
  const checked=Date.parse(e.checkedAt), age=now-checked;
  return Number.isFinite(checked)&&age>=0&&age<=maxAgeHours*3_600_000;
}

export function assessJewelryRelease(row:JewelryReleaseRow, now:number, rateBasisPoints:number) {
  if(!Number.isFinite(now)||!Number.isInteger(rateBasisPoints)||rateBasisPoints<0||rateBasisPoints>10_000) {
    throw new Error("Explicit pricing regime and verification clock required");
  }
  const missing:string[]=[];
  if(!isText(row.supplierSku)||!isText(row.styleId)||!Object.hasOwn(jewelryCategories,row.category)||
     !isText(row.sourceUrl)||!isText(row.brand)||!isText(row.title?.de)||!isText(row.title?.ru)||
     !isText(row.description?.de)||!isText(row.description?.ru)||!isText(row.material?.de)) missing.push("identity-and-copy");
  if(!Array.isArray(row.images)||!row.images.length||!row.images.every(isText)) missing.push("variant-images");
  if(!validInt(row.unitSize)||row.unitSize<1||!isText(row.unit?.de)||
      !fresh(row.priceForUnit,now,maxDays*24)||!validInt(row.wholesaleNetCents)||row.wholesaleNetCents<1) missing.push("unit-and-current-cost");
  const allocation=row.costAllocationCents;
  const priceable=validInt(allocation)&&allocation>=0&&validInt(row.wholesaleNetCents)&&row.wholesaleNetCents>0&&row.wholesaleNetCents+allocation<=1_000_000_000;
  if(!priceable||!fresh(row.landedCost,now,maxDays*24)) missing.push("landed-cost");
  if((row.warehouse!=="EU"&&row.warehouse!=="China")||!fresh(row.inventory,now,maxStockHours)||
     !validInt(row.inventory?.sellableUnits)||row.inventory.sellableUnits<1) missing.push("confirmed-warehouse-and-stock");
  if(!partyComplete(row.manufacturer)||typeof row.manufacturer?.establishedInEU!=="boolean") missing.push("manufacturer");
  if(row.manufacturer?.establishedInEU===false&&!partyComplete(row.euResponsiblePerson)) missing.push("eu-responsible-person");
  if(!row.safety||!isText(row.safety.evidence)||!
     (row.safety.status==="not-required"||(row.safety.status==="provided"&&isText(row.safety.de)))) missing.push("safety-review");
  if(row.category==="scarves"&&(!isText(row.textileComposition?.de)||!isText(row.textileComposition?.evidence))) missing.push("fibres");
  if(row.category==="sunglasses"&&(!isText(row.eyewear?.declarationOfConformity)||!isText(row.eyewear?.instructionsDe))) missing.push("eyewear-documents");
  if(jewelry.has(row.category)&&!isText(row.jewelryMaterialEvidence)) missing.push("jewelry-material-review");
  if(row.unresolvedConflict) missing.push("supplier-conflict");
  const priceFloor=priceable&&fresh(row.priceForUnit,now,maxDays*24)&&fresh(row.landedCost,now,maxDays*24)
    ?jewelryPriceFloor(row.wholesaleNetCents+allocation,rateBasisPoints):null;
  if(!priceFloor||!validInt(row.approvedRetailGrossCents)||row.approvedRetailGrossCents<priceFloor.grossCents) missing.push("approved-retail-price");
  return {sku:row.supplierSku,ready:missing.length===0,missing,priceFloor};
}
