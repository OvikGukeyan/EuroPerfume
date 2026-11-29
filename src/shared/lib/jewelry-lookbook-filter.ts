import type { Locale, PublicJewelryStyle } from "./jewelry-preview";

import { catalogGrossPrice } from "./day-offer";
import { departmentOfJewelry } from "./jewelry-departments";

export const jewelryFacetKeys=["color","material","size","ringSize"] as const;
export type JewelryFacetKey=typeof jewelryFacetKeys[number];
type Values=string | readonly string[];
type Filters={q:string;category:string;section?:string;material:Values;color:Values;size:Values;ringSize?:Values;max:string;at?:number};
export const facetSelection=(value:Values):readonly string[]=>typeof value==="string"?(value?[value]:[]):value;
const includesAny=(selected:Values,values:string[])=>!facetSelection(selected).length || facetSelection(selected).some(value=>values.includes(value));
const materials=(style:PublicJewelryStyle,locale:Locale)=>style.material[locale].split(",").map(x=>x.trim()).filter(Boolean);

export function matchStyleVariants<T extends PublicJewelryStyle["variants"][number]>(style:Omit<PublicJewelryStyle,"variants"> & {variants:T[]}, locale:Locale, filters:Filters) {
  const normal=(s:string)=>s.normalize("NFKD").replace(/\p{M}/gu,"").toLowerCase();
  const terms=normal(filters.q).trim().split(/\s+/).filter(Boolean);
  const parsedMax = Number(filters.max.replace(",","."));
  if (filters.section && departmentOfJewelry(style.category)!==filters.section ||
      filters.category && style.category!==filters.category ||
      !includesAny(filters.material,materials(style,locale)) ||
      !includesAny(filters.size,style.dimensions?[style.dimensions]:[])) return [];
  return style.variants.filter(x=>
    includesAny(filters.color,[x.color[locale]]) &&
    includesAny(filters.ringSize??[],x.ringSize?[x.ringSize]:[]) &&
    (!filters.max || !Number.isFinite(parsedMax) || catalogGrossPrice(x.retailBaseCents/100,filters.at)<=parsedMax) &&
    terms.every(t=>normal([style.title.ru,style.title.de,style.brand,style.id,x.sku,x.option.ru,x.option.de,style.material.ru,style.material.de].join(" ")).includes(t)));
}

const distinct=(entries:string[],locale:Locale)=>[...new Set(entries.filter(Boolean))].sort((a,b)=>a.localeCompare(b,locale));
export function jewelryFilterOptions(styles:PublicJewelryStyle[],locale:Locale,filters:Filters) {
  const options:Record<JewelryFacetKey,string[]>={material:[],color:[],size:[],ringSize:[]};
  for(const key of jewelryFacetKeys) {
    const values=styles.flatMap(style=>{
      const hits=matchStyleVariants(style,locale,{...filters,[key]:""});
      if(!hits.length) return [];
      if(key==="material") return materials(style,locale);
      if(key==="size") return style.dimensions?[style.dimensions]:[];
      if(key==="ringSize") return hits.flatMap(v=>v.ringSize?[v.ringSize]:[]);
      return hits.map(v=>v.color[locale]).filter(color=>!/^(?:вариант|variante)\s+\d+$/i.test(color));
    });
    options[key]=distinct([...values,...facetSelection(filters[key]??[])],locale);
  }
  return options;
}

// A facet with nothing to choose does not help; keep it if selected or if another facet
// temporarily narrowed its available choices, so a filter never gets trapped.
export function visibleJewelryFacets(styles:PublicJewelryStyle[],locale:Locale,filters:Filters) {
  const cleared={...filters,material:[],color:[],size:[],ringSize:[]};
  const base=jewelryFilterOptions(styles,locale,cleared);
  const count=(selection:Filters)=>styles.reduce((sum,s)=>sum+matchStyleVariants(s,locale,selection).length,0);
  const total=count(cleared);
  return jewelryFacetKeys.filter(k=>facetSelection(filters[k]??[]).length>0 ||
    (base[k].length>1 && base[k].some(value=>count({...cleared,[k]:[value]})<total)));

}
