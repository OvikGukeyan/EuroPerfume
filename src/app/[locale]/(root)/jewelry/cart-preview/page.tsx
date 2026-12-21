import { notFound } from "next/navigation";
import { publicJewelryStyles } from "@/src/shared/lib/jewelry-preview";
import { PreviewCart } from "./preview-cart";

export const dynamic = "force-dynamic";
export const metadata = {title:"Schmuckkorb – interne Vorschau",robots:{index:false,follow:false}};

export default async function JewelryCartPreviewPage({params}:{params:Promise<{locale:string}>}) {
 if(process.env.VERCEL_ENV==="production" || (process.env.NODE_ENV!=="development" && process.env.VERCEL_ENV!=="preview")) notFound();
 const {locale}=await params;
 return <PreviewCart locale={locale==="ru"?"ru":"de"} styles={publicJewelryStyles} at={Date.now()}/>;
}
