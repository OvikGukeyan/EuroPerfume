import { publicJewelryStyles } from "@/src/shared/lib/jewelry-preview";
import { readJewelryFilters, jewelryFilterQuery, type JewelryQuery } from "@/src/shared/lib/jewelry-filter-url";
import { JewelryCatalog } from "./jewelry-catalog";

export const metadata = { title:"Schmuck & Accessoires | EURO PERFUME", robots:{ index:false, follow:false } };

export default async function JewelryPage({params,searchParams}:{params:Promise<{locale:string}>;searchParams:Promise<JewelryQuery>}) {
  const {locale}=await params;
  const displayLocale=locale==="ru"?"ru":"de";
  const filters=readJewelryFilters(await searchParams, publicJewelryStyles, displayLocale);
  return <JewelryCatalog key={JSON.stringify(jewelryFilterQuery(filters))} locale={displayLocale} styles={publicJewelryStyles} initial={filters}/>;
}
