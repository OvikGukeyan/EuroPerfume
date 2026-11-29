import type { Locale, PublicJewelryStyle } from "./jewelry-preview";
import { jewelryFacetKeys, jewelryFilterOptions } from "./jewelry-lookbook-filter";

export type JewelryQuery = Record<string, string | string[] | undefined>;
const facets = {color:[] as string[], material:[] as string[], size:[] as string[], ringSize:[] as string[]};
export const emptyJewelryFilters = {q:"",category:"",max:"",...facets};
export const jewelryQueryKeys = ["q","category",...jewelryFacetKeys] as const;
export type JewelryFilterState = typeof emptyJewelryFilters;
const first = (value:JewelryQuery[string])=>Array.isArray(value)?value[0]:value;

export function readJewelryFilters(query:JewelryQuery, styles:PublicJewelryStyle[], locale:Locale):JewelryFilterState {
  const selected=first(query.category);
  const category=selected && styles.some(s=>s.category===selected)?selected:"";
  const result={...emptyJewelryFilters, category, q:(first(query.q)??"").slice(0,120)};
  const options=jewelryFilterOptions(styles,locale,{...emptyJewelryFilters,category});
  for(const k of jewelryFacetKeys){
    const raw=query[k];
    result[k]=Array.from(new Set(Array.isArray(raw)?raw:raw?[raw]:[])).filter(value=>options[k].includes(value));
  }
  return result;
}

export function jewelryFilterQuery(state:JewelryFilterState):Record<string,string|string[]> {
  const result:Record<string,string|string[]>={};
  if(state.q.trim()) result.q=state.q.trim().slice(0,120);
  if(state.category) result.category=state.category;
  for(const k of jewelryFacetKeys) if(state[k].length) result[k]=state[k];
  return result;
}
