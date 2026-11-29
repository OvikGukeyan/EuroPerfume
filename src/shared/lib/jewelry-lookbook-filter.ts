import type { Locale, PublicJewelryStyle } from "./jewelry-preview";

type Filters={q:string;category:string;material:string;color:string;size:string;max:string};
const materials=(style:PublicJewelryStyle,locale:Locale)=>style.material[locale].split(",").map(x=>x.trim()).filter(Boolean);

export function matchStyleVariants<T extends PublicJewelryStyle["variants"][number] & {exampleGrossCents?:number}>(style:Omit<PublicJewelryStyle,"variants"> & {variants:T[]}, locale:Locale, filters:Filters) {
  const normal=(s:string)=>s.normalize("NFKD").replace(/\p{M}/gu,"").toLowerCase();
  const terms=normal(filters.q).trim().split(/\s+/).filter(Boolean);
  const parsedMax = Number(filters.max.replace(",","."));
  if (filters.category && style.category!==filters.category ||
      filters.material && !materials(style,locale).includes(filters.material) ||
      filters.size && style.dimensions!==filters.size) return [];
  return style.variants.filter(x=>
    (!filters.color || x.color[locale]===filters.color) &&
    (!filters.max || !Number.isFinite(parsedMax) || (x.exampleGrossCents!=null&&x.exampleGrossCents<=Math.round(parsedMax*100))) &&
    terms.every(t=>normal([style.title.ru,style.title.de,style.brand,style.id,x.sku,x.option.ru,x.option.de,style.material.ru,style.material.de].join(" ")).includes(t)));
}

const distinct=(entries:string[],locale:Locale)=>[...new Set(entries.filter(Boolean))].sort((a,b)=>a.localeCompare(b,locale));
const dimensions=["material","color","size"] as const;
export function jewelryFilterOptions(styles:PublicJewelryStyle[],locale:Locale,filters:Filters) {
  const options:{material:string[];color:string[];size:string[]}={material:[],color:[],size:[]};
  for(const key of dimensions) {
    const values=styles.flatMap(style=>{
      const hits=matchStyleVariants(style,locale,{...filters,[key]:""});
      if(!hits.length) return [];
      if(key==="material") return materials(style,locale);
      if(key==="size") return style.dimensions?[style.dimensions]:[];
      return hits.map(v=>v.color[locale]).filter(color=>!/^(?:вариант|variante)\s+\d+$/i.test(color));
    });
    options[key]=distinct([...values,filters[key]],locale);
  }
  return options;
}
