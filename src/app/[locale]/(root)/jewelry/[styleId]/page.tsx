import { notFound } from "next/navigation";
import { publicJewelryStyles } from "@/src/shared/lib/jewelry-preview";
import { JewelryDetail } from "./jewelry-detail";
export const metadata = {title:"Schmuck | EURO PERFUME",robots:{index:false,follow:false}};
export default async function JewelryDetailPage({params,searchParams}:{params:Promise<{locale:string;styleId:string}>;searchParams:Promise<{sku?:string}>}) {
  const {locale,styleId}=await params;
  const style=publicJewelryStyles.find(s=>s.id===styleId);
  if(!style) notFound();
  const {sku}=await searchParams;
  return <JewelryDetail style={style} locale={locale==="ru"?"ru":"de"} initialSku={sku}/>;
}
