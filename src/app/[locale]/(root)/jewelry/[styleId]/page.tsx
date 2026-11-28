import { notFound } from "next/navigation";
import { jewelryPreviewEnabled } from "@/src/shared/lib/jewelry-preview-enabled";
import { styles } from "@/src/shared/lib/jewelry-preview";
import { JewelryDetail } from "./jewelry-detail";
export const metadata = {title:"Schmuck | EURO PERFUME",robots:{index:false,follow:false}};
export default async function JewelryDetailPage({params,searchParams}:{params:Promise<{locale:string;styleId:string}>;searchParams:Promise<{sku?:string}>}) {
  if(!jewelryPreviewEnabled) notFound();
  const {locale,styleId}=await params;
  const style=styles.find(s=>s.id===styleId);
  if(!style) notFound();
  const {sku}=await searchParams;
  return <JewelryDetail style={style} locale={locale==="ru"?"ru":"de"} initialSku={sku}/>;
}
