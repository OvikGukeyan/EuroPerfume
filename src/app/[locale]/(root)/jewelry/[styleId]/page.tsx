import { notFound } from "next/navigation";
import { publicJewelryStyles } from "@/src/shared/lib/jewelry-preview";
import { readJewelryFilters, jewelryFilterQuery, type JewelryQuery } from "@/src/shared/lib/jewelry-filter-url";
import { JewelryDetail } from "./jewelry-detail";
export const metadata = {title:"Schmuck | EURO PERFUME",robots:{index:false,follow:false}};
export default async function JewelryDetailPage({params,searchParams}:{params:Promise<{locale:string;styleId:string}>;searchParams:Promise<JewelryQuery>}) {
  const {locale,styleId}=await params;
  const style=publicJewelryStyles.find(s=>s.id===styleId);
  if(!style) notFound();
  const query=await searchParams;
  const sku=typeof query.sku==="string"?query.sku:undefined;
  const displayLocale=locale==="ru"?"ru":"de";
  const catalogQuery=jewelryFilterQuery(readJewelryFilters(query,publicJewelryStyles,displayLocale));
  const related=publicJewelryStyles.filter(s=>s.id!==style.id).sort((a,b)=>Number(b.category===style.category)-Number(a.category===style.category)).slice(0,4);
  return <JewelryDetail style={style} locale={displayLocale} initialSku={sku} catalogQuery={catalogQuery} related={related}/>;
}
