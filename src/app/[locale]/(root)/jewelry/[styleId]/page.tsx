import { notFound } from "next/navigation";
import { publicJewelryStyles } from "@/src/shared/lib/jewelry-preview";
import { JewelryDetail } from "./jewelry-detail";
export const metadata = {title:"Schmuck | EURO PERFUME",robots:{index:false,follow:false}};
export default async function JewelryDetailPage({params,searchParams}:{params:Promise<{locale:string;styleId:string}>;searchParams:Promise<{sku?:string}>}) {
  const {locale,styleId}=await params;
  const style=publicJewelryStyles.find(s=>s.id===styleId);
  if(!style) notFound();
  const {sku}=await searchParams;
  const related=publicJewelryStyles.filter(s=>s.id!==style.id).sort((a,b)=>Number(b.category===style.category)-Number(a.category===style.category)).slice(0,4);
  return <JewelryDetail style={style} locale={locale==="ru"?"ru":"de"} initialSku={sku} related={related}/>;
}
