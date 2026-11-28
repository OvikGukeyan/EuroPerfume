import { publicJewelryStyles } from "@/src/shared/lib/jewelry-preview";
import { JewelryCatalog } from "./jewelry-catalog";

export const metadata = { title:"Schmuck & Accessoires | EURO PERFUME", robots:{ index:false, follow:false } };

export default async function JewelryPage({params}:{params:Promise<{locale:string}>}) {
  const {locale}=await params;
  return <JewelryCatalog locale={locale==="ru"?"ru":"de"} styles={publicJewelryStyles}/>;
}
