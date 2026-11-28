import { notFound } from "next/navigation";
import { jewelryPreviewEnabled } from "@/src/shared/lib/jewelry-preview-enabled";
import { styles } from "@/src/shared/lib/jewelry-preview";
import { JewelryCatalog } from "./jewelry-catalog";

export const metadata = { title:"Schmuck & Accessoires | EURO PERFUME", robots:{ index:false, follow:false } };

export default async function JewelryPage({params}:{params:Promise<{locale:string}>}) {
  if (!jewelryPreviewEnabled) notFound();
  const {locale}=await params;
  return <JewelryCatalog locale={locale==="ru"?"ru":"de"} styles={styles}/>;
}
