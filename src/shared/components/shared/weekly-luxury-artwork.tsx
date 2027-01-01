"use client";

import {DEFAULT_WEEK_SCENE,type WeekArtwork} from "@/src/shared/lib/week-artwork";
import {ArrowUpRight} from "lucide-react";

const money=(value:number)=>new Intl.NumberFormat("de-DE",{style:"currency",currency:"EUR",minimumFractionDigits:Number.isInteger(value)?0:2,maximumFractionDigits:2}).format(value);

type WeekArtworkProps={
 name:string;brand:string;image:string;productId:number;salePrice:number;regularPrice:number;
 volume:number;ru:boolean;until?:string;preview?:boolean;showPriceComparison?:boolean;exactTen?:boolean;artwork?:WeekArtwork
};

function WeeklyEditorial({artwork,name,brand,image,productId,salePrice,regularPrice,volume,ru,until,preview,showPriceComparison,exactTen=true}:WeekArtworkProps&{artwork:WeekArtwork}){
 return <div className={`weekly-editorial-artwork ${preview?"weekly-editorial-preview":""}`}>
  <picture className="weekly-editorial-background" aria-hidden="true">
   <source media="(max-width:767px)" srcSet={artwork.mobile}/>
   <img src={artwork.desktop} alt=""/>
  </picture>
  <div className="weekly-editorial-layout">
   <div className="weekly-editorial-intro">
    <p className="weekly-editorial-kicker">EURO PERFUME <span aria-hidden="true">/</span> {ru?"АРОМАТ НЕДЕЛИ":"DUFT DER WOCHE"}</p>
    <p className="weekly-editorial-brand">{brand}</p>
    <h2 className="weekly-editorial-title">{name}</h2>
    <p className="weekly-editorial-description">{ru?artwork.copyRu:artwork.copyDe}</p>
   </div>
   <div className="weekly-editorial-stage" aria-hidden="true">
    {image&&productId>0&&<img key={productId} src={`/api/weekly-bottle/${productId}`} alt="" loading={preview?"lazy":"eager"}
     onError={event=>{event.currentTarget.style.opacity="0"}} className="weekly-editorial-bottle"/>}
   </div>
   <div className="weekly-editorial-offer">
    <div className="weekly-editorial-price">
     <strong>{money(salePrice)}</strong>{showPriceComparison&&<del>{money(regularPrice)}</del>}<span>{volume} ml</span>
     {showPriceComparison&&<span className="weekly-editorial-savings">{exactTen ? "−10%" : (ru?"АКЦИЯ":"ANGEBOT")}</span>}
    </div>
    <span className="weekly-editorial-action">{ru?"Открыть аромат":"Duft entdecken"} <ArrowUpRight aria-hidden="true" size={16}/></span>
    {until&&<p className="weekly-editorial-until">{ru?"Акция до":"Angebot bis"} {until}</p>}
   </div>
  </div>
 </div>;
}

/**
 * Visual component shared by storefront and weekly-offer admin preview.
 * The photographic architecture is an empty scene; never use baked-in fragrance images or text.
 * Dynamic bottle images are composited as multiply to eliminate ordinary white packshot backgrounds.
 */
export function WeeklyLuxuryArtwork(props:WeekArtworkProps){
 const {name,brand,image,productId,salePrice,regularPrice,volume,ru,until,preview=false,showPriceComparison=true,exactTen=true,artwork}=props;
 if(artwork)return <WeeklyEditorial {...props} artwork={artwork} showPriceComparison={showPriceComparison}/>;
 return <div className={`weekly-luxury-artwork storefront-desktop-hero relative isolate w-full overflow-hidden text-[#fff5e9] ${preview?"weekly-luxury-preview":""}`}>
  <img src={DEFAULT_WEEK_SCENE} alt="" aria-hidden="true"
   className="weekly-luxury-scene pointer-events-none absolute inset-0 h-full w-full object-cover"/>
  <div aria-hidden="true" className="weekly-luxury-vignette pointer-events-none absolute inset-0"/>
  <div className="weekly-luxury-copy relative z-20 flex min-w-0 flex-col items-start justify-center">
   <p className="weekly-luxury-eyebrow">EURO PERFUME <span aria-hidden="true">·</span> {ru?"АРОМАТ НЕДЕЛИ":"DUFT DER WOCHE"}</p>
   <h2 className="weekly-luxury-title font-serif" title={name}>{name}</h2>
   <p className="weekly-luxury-brand">{brand}</p>
   <div className="weekly-luxury-price">
    {showPriceComparison&&<p className="weekly-luxury-discount font-serif">{exactTen ? "−10%" : (ru?"АКЦИЯ":"ANGEBOT")}</p>}
    <div className="weekly-luxury-amount">
     <strong>{money(salePrice)}</strong>{showPriceComparison&&<del>{money(regularPrice)}</del>}<span>{volume} ml</span>
    </div>
   </div>
   <span className="weekly-luxury-action">
    {ru?"ОТКРЫТЬ АРОМАТ":"DUFT ENTDECKEN"} <ArrowUpRight aria-hidden="true" size={16}/>
   </span>
   {until&&<p className="weekly-luxury-until">{ru?"Акция до":"Angebot bis"} {until}</p>}
  </div>
  <div className="weekly-luxury-bottle-wrap pointer-events-none absolute z-10 flex items-center justify-center" aria-hidden="true">
   {image&&productId>0?<img key={productId} src={`/api/weekly-bottle/${productId}`} alt="" loading={preview?"lazy":"eager"}
    onError={event=>{event.currentTarget.style.opacity="0"}}
    className="weekly-luxury-bottle h-full w-full object-contain"/>:<span className="weekly-luxury-placeholder"/>}
  </div>
 </div>;
}
