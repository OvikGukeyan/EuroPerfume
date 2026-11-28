import type { Locale, PublicJewelryStyle } from "./jewelry-preview";

export function matchStyleVariants<T extends PublicJewelryStyle["variants"][number] & {exampleGrossCents?:number}>(style:Omit<PublicJewelryStyle,"variants"> & {variants:T[]}, locale:Locale, filters:{q:string;category:string;material:string;color:string;size:string; max:string}) {
  const normal=(s:string)=>s.normalize("NFKD").replace(/\p{M}/gu,"").toLowerCase();
  const terms=normal(filters.q).trim().split(/\s+/).filter(Boolean);
  const parsedMax = Number(filters.max.replace(",","."));
  if (filters.category && style.category!==filters.category ||
      filters.material && style.material[locale]!==filters.material ||
      filters.size && style.dimensions!==filters.size) return [];
  return style.variants.filter(x=>
    (!filters.color || x.color[locale]===filters.color) &&
    (!filters.max || !Number.isFinite(parsedMax) || (x.exampleGrossCents!=null&&x.exampleGrossCents<=Math.round(parsedMax*100))) &&
    terms.every(t=>normal([style.title.ru,style.title.de,style.brand,x.sku,x.option.ru,x.option.de,style.material.ru,style.material.de].join(" ")).includes(t)));
}
