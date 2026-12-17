"use client";

import {ArrowUpRight} from "lucide-react";
import type {ComponentPropsWithoutRef} from "react";
import {MOBILE_STOREFRONT_REEL} from "./storefront-mobile-reel";

const TRANSPARENT_PIXEL="data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7";

function WeeklyImage({src,desktopImagesOnly,...imageProps}:ComponentPropsWithoutRef<"img">&{src:string;desktopImagesOnly:boolean}){
 // The preload scanner picks the desktop source only when the reel's
 // mobile media query does not match; CSS hiding alone still downloads it.
 const image=<img {...imageProps} src={desktopImagesOnly?TRANSPARENT_PIXEL:src}/>;
 return desktopImagesOnly?<picture className="contents">
  <source media={`not all and ${MOBILE_STOREFRONT_REEL}`} srcSet={src}/>
  {image}
 </picture>:image;
}


const money=(value:number)=>new Intl.NumberFormat("de-DE",{style:"currency",currency:"EUR"}).format(value);

/**
 * Visual component shared by storefront and weekly-offer admin preview.
 * The photographic architecture is an empty scene; never use baked-in fragrance images or text.
 * Dynamic bottle images are composited as multiply to eliminate ordinary white packshot backgrounds.
 */
export function WeeklyLuxuryArtwork({
 name,brand,image,productId,salePrice,regularPrice,volume,ru,until,preview=false,showPriceComparison=true,desktopImagesOnly=false
}:{
 name:string;brand:string;image:string;productId:number;salePrice:number;regularPrice:number;
 volume:number;ru:boolean;until?:string;preview?:boolean;showPriceComparison?:boolean;desktopImagesOnly?:boolean
}){
 return <div className={`weekly-luxury-artwork storefront-desktop-hero relative isolate w-full overflow-hidden text-[#fff5e9] ${preview?"weekly-luxury-preview":""}`}>
  <WeeklyImage desktopImagesOnly={desktopImagesOnly} src="/assets/day-offers/initio-desktop-wide-scene.webp" alt="" aria-hidden="true"
   className="weekly-luxury-scene pointer-events-none absolute inset-0 h-full w-full object-cover"/>
  <div aria-hidden="true" className="weekly-luxury-vignette pointer-events-none absolute inset-0"/>
  <div className="weekly-luxury-copy relative z-20 flex min-w-0 flex-col items-start justify-center">
   <p className="weekly-luxury-eyebrow">EURO PERFUME <span aria-hidden="true">·</span> {ru?"АРОМАТ НЕДЕЛИ":"DUFT DER WOCHE"}</p>
   <h2 className="weekly-luxury-title font-serif" title={name}>{name}</h2>
   <p className="weekly-luxury-brand">{brand}</p>
   <div className="weekly-luxury-price">
    {showPriceComparison&&<p className="weekly-luxury-discount font-serif">−10%</p>}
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
   {image&&productId>0?<WeeklyImage desktopImagesOnly={desktopImagesOnly} key={productId} src={`/api/weekly-bottle/${productId}`} alt="" loading={preview?"lazy":"eager"}
    onError={event=>{event.currentTarget.style.opacity="0"}}
    className="weekly-luxury-bottle h-full w-full object-contain"/>:<span className="weekly-luxury-placeholder"/>}
  </div>
 </div>;
}
