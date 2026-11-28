import fs from "node:fs";
import path from "node:path";
import {jewelryCategories} from "../src/shared/lib/jewelry-catalog-draft";
import type {PublicJewelryStyle} from "../src/shared/lib/jewelry-preview";

type Category=PublicJewelryStyle["category"];
type Copy={ru:string;de:string};
type BatchRow={supplierSku?:unknown;styleId?:unknown;category?:unknown;brand?:unknown;title?:unknown;description?:unknown;material?:unknown;option?:unknown;color?:unknown;photos?:unknown;dimensions?:unknown};
type Result={sku:string;reason:string};
const text=(s:unknown)=>typeof s==="string"?s.trim():"";
const copy=(v:unknown):Copy|null=>{
  if(!v||typeof v!=="object"||Array.isArray(v)) return null;
  const p=v as Record<string,unknown>;
  const ru=text(p.ru),de=text(p.de);
  return ru&&de?{ru,de}:null;
};
export function stageYehwangLookbook(rows:readonly BatchRow[], photoExists:(photo:string)=>boolean){
  const excluded:Result[]=[],held:Result[]=[],sameDuplicates:string[]=[];
  const identities=new Map<string,{style:Omit<PublicJewelryStyle,"variants">;variant:PublicJewelryStyle["variants"][number]}>();
  const conflicts=new Set<string>();
  for(const r of rows){
    const sku=text(r.supplierSku).toUpperCase(),id=text(r.styleId),category=text(r.category),brand=text(r.brand);
    if(!Object.hasOwn(jewelryCategories,category)||category==="other"){excluded.push({sku,reason:"outside-allowed-accessory-categories"});continue}
    if(sku==="0606359-552"||id==="74993"){held.push({sku,reason:"supplier-textile-composition-conflict"});continue}
    const title=copy(r.title),description=copy(r.description),material=copy(r.material),option=copy(r.option),color=copy(r.color);
    const photos=Array.isArray(r.photos)?[...new Set(r.photos.map(text))]:[];
    if(!/^[A-Z0-9][A-Z0-9-]{0,63}$/.test(sku)||!/^[a-zA-Z0-9][a-zA-Z0-9-]{0,63}$/.test(id) || !brand||!title||!description||!material||!option||!color||!photos.length||!photos.every(q=>/^\/assets\/jewelry(?:-preview)?\/[a-zA-Z0-9/_-]+\.(?:png|jpg|jpeg|webp)$/i.test(q)&&photoExists(q))){
      held.push({sku,reason:"missing-or-invalid-card-data"}); continue;
    }
    const style={id,category:category as Category,brand,title,description,material};
    const variant={sku,option,color,photos};
    const current={style,variant};
    const old=identities.get(sku);
    if(conflicts.has(sku)) continue;
    if(old){
      if(JSON.stringify(old)===JSON.stringify(current)) sameDuplicates.push(sku);
      else {identities.delete(sku);conflicts.add(sku);held.push({sku,reason:"conflicting-sku-rows"});}
      continue;
    }
    identities.set(sku,current);
  }
  const styles=new Map<string,PublicJewelryStyle>(), styleConflicts=new Set<string>();
  for(const {style,variant} of identities.values()){
    const existing=styles.get(style.id);
    if(existing&&(existing.category!==style.category||existing.brand!==style.brand||JSON.stringify(existing.title)!==JSON.stringify(style.title)))styleConflicts.add(style.id);
    if(existing)existing.variants.push(variant);
    else styles.set(style.id,{...style,variants:[variant]});
  }
  for(const id of styleConflicts){for(const v of styles.get(id)?.variants??[])held.push({sku:v.sku,reason:"conflicting-model-rows"});styles.delete(id)}
  const catalog=[...styles.values()];
  return {sourceRows:rows.length,models:catalog.length,variants:catalog.reduce((n,s)=>n+s.variants.length,0),excluded,held,sameDuplicates,catalog};
}

if(process.argv[1]&&path.basename(process.argv[1])==="stage-yehwang-lookbook.ts"){
  const [input]=process.argv.slice(2);
  if(!input) throw Error("Usage: node --import tsx scripts/stage-yehwang-lookbook.ts normalized-private-feed.json");
  const json:unknown=JSON.parse(fs.readFileSync(input,"utf8"));
  if(!Array.isArray(json)||!json.length||json.some(r=>!r||typeof r!=="object"||Array.isArray(r))) throw Error("Expected a non-empty array of normalized supplier rows");
  console.log(JSON.stringify(stageYehwangLookbook(json,photo=>fs.existsSync(path.join("public",photo))),null,2));
}
