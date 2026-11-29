"use client";
import Image from "next/image";
import { jewelrySwatches } from "@/src/shared/lib/jewelry-colors";
import { jewelryPhotoTone } from "@/src/shared/lib/jewelry-photo-tone";
import { useRef, useState } from "react";
import { Link } from "@/src/i18n/navigation";
import { type PublicJewelryStyle, type Locale } from "@/src/shared/lib/jewelry-preview";

export function JewelryDetail({style,locale,initialSku,related,catalogQuery}:{style:PublicJewelryStyle;locale:Locale;initialSku?:string;related:PublicJewelryStyle[];catalogQuery:Record<string,string|string[]>}) {
  const [sku,setSku]=useState(initialSku);
  const [photo,setPhoto]=useState(0);
  const touchX=useRef<number|null>(null);
  const variant=style.variants.find(v=>v.sku===sku) ?? style.variants[0];
  const stepPhoto=(delta:number)=>setPhoto(i=>(i+variant.photos.length+delta)%variant.photos.length);
  const hasRingSizes=style.category==="rings" && style.variants.some(v=>v.ringSize);
  const t=locale==="ru"?{
    back:"Бижутерия и аксессуары",recommend:"Смотрите также",description:"Описание",details:"Характеристики",prev:"Предыдущее фото",next:"Следующее фото",color:"Цвет",lens:"Цвет линз",ringSize:"Размер кольца",material:"Материал",size:"Размер",sku:"Артикул",photo:"Фото",cm:"см",
  }:{
    back:"Schmuck & Accessoires",recommend:"Das könnte dir auch gefallen",description:"Beschreibung",details:"Produktdetails",prev:"Vorheriges Bild",next:"Nächstes Bild",color:"Farbe",lens:"Glasfarbe",ringSize:"Ringgröße",material:"Material",size:"Maße",sku:"Artikelnummer",photo:"Bild",cm:"cm",
  };
  return <main className="mx-auto max-w-[1200px] px-4 pb-16 pt-7 text-neutral-900 sm:px-8">
    <Link href={{pathname:"/jewelry",query:catalogQuery}} className="inline-flex min-h-10 items-center text-sm text-neutral-600 underline underline-offset-4">‹ {t.back}</Link>
    <div className="mt-4 grid gap-8 lg:grid-cols-2 lg:gap-16">
      <div>
        <div className="relative aspect-square touch-pan-y overflow-hidden rounded-sm border border-[#e5e5e5] bg-white lg:max-h-[540px]"
          onTouchStart={e=>{touchX.current=e.touches[0].clientX}}
          onTouchCancel={()=>{touchX.current=null}}
          onTouchEnd={e=>{if(touchX.current!=null){const dx=e.changedTouches[0].clientX-touchX.current;if(Math.abs(dx)>45&&variant.photos.length>1)stepPhoto(dx<0?1:-1)}touchX.current=null}}>
          <Image priority fill src={variant.photos[photo]} alt={`${style.title[locale]} · ${variant.option[locale]} · ${t.photo} ${photo+1}`} sizes="(max-width: 1024px) 100vw, 550px" className={`object-contain${jewelryPhotoTone(variant.photos[photo])}`}/>
          {variant.photos.length>1 && <>
            <button type="button" aria-label={t.prev} className="absolute left-3 top-1/2 flex size-11 items-center justify-center rounded-full bg-white text-xl shadow-sm" onClick={()=>stepPhoto(-1)}>‹</button>
            <button type="button" aria-label={t.next} className="absolute right-3 top-1/2 flex size-11 items-center justify-center rounded-full bg-white text-xl shadow-sm" onClick={()=>stepPhoto(1)}>›</button>
            <span className="absolute bottom-3 right-3 rounded-full bg-white/95 px-2.5 py-1 text-xs ring-1 ring-black/10" aria-live="polite">{photo+1} / {variant.photos.length}</span>
          </>}
        </div>
        {variant.photos.length>1 && <div className="mt-3 flex flex-wrap gap-2">{variant.photos.map((url,i)=><button type="button" key={url} onClick={()=>setPhoto(i)} aria-label={`${t.photo} ${i+1}`} aria-pressed={photo===i} className="relative size-16 overflow-hidden rounded border bg-white border-[#e1e1e1] aria-pressed:border-2 aria-pressed:border-[#424242]">
          <Image fill src={url} alt="" sizes="64px" className={`object-contain${jewelryPhotoTone(url)}`}/>
        </button>)}</div>}
        <div className="mt-4 space-y-3 border-t border-neutral-200 pt-3">
          <fieldset>
            <legend className="text-sm font-semibold">{hasRingSizes?t.ringSize:style.category==="sunglasses"?t.lens:t.color}</legend>
            {style.variants.length>1
              ? <div className="mt-2 flex flex-wrap gap-2">{style.variants.map(v=><button type="button" key={v.sku} onClick={()=>{setPhoto(0);setSku(v.sku)}} aria-pressed={v.sku===variant.sku} aria-label={hasRingSizes&&v.ringSize?`${t.ringSize} ${v.ringSize} · ${v.color[locale]}`:v.option[locale]} className="inline-flex min-h-10 items-center gap-1.5 rounded-sm border border-neutral-200 bg-white px-2.5 text-sm aria-pressed:border-neutral-800 aria-pressed:bg-neutral-50">
                  <span aria-hidden="true" className="size-3 rounded-full border border-black/10" style={{background:jewelrySwatches[v.color.de]??"#eee"}}/>{hasRingSizes&&v.ringSize?v.ringSize:v.option[locale]}
                </button>)}</div>
              : <p className="mt-1.5 inline-flex items-center gap-1.5 text-sm text-neutral-700"><span aria-hidden="true" className="size-3 rounded-full border border-black/10" style={{background:jewelrySwatches[variant.color.de]??"#eee"}}/>{hasRingSizes&&variant.ringSize?variant.ringSize:variant.color[locale]}</p>}
          </fieldset>
          <p className="text-sm text-neutral-700"><span className="font-semibold text-neutral-900">{t.material}: </span><span aria-live="polite">{style.material[locale]}</span></p>
        </div>
      </div>
      <div className="lg:pt-6">
        <p className="text-xs font-medium text-neutral-500">{style.brand}</p>
        <h1 className="mt-2 text-2xl font-semibold leading-tight tracking-tight sm:text-3xl">{style.title[locale]}</h1>

        <details open className="group mt-5 border-t border-neutral-200">
          <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 text-sm font-semibold [&::-webkit-details-marker]:hidden">
            {t.description}<span aria-hidden="true"><span className="group-open:hidden">+</span><span className="hidden group-open:inline">−</span></span>
          </summary>
          <p className="pb-4 text-sm leading-6 text-neutral-700 sm:text-base sm:leading-7">{style.description[locale]}</p>
        </details>
        <details className="group border-y border-neutral-200">
          <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 text-sm font-semibold [&::-webkit-details-marker]:hidden">
            {t.details}<span aria-hidden="true"><span className="group-open:hidden">+</span><span className="hidden group-open:inline">−</span></span>
          </summary>
          <dl className="divide-y divide-neutral-200 pb-2 text-sm">
          {[[t.ringSize,hasRingSizes?variant.ringSize:""],[t.size,style.category!=="rings"&&style.dimensions?`${style.dimensions} ${t.cm}`:""],[t.sku,variant.sku]].filter(([,value])=>value).map(([label,value])=><div key={label} className="grid grid-cols-2 gap-2 py-3"><dt className="text-neutral-600">{label}</dt><dd>{value}</dd></div>)}
          </dl>
        </details>
      </div>
    </div>
    {related.length>0 && <section aria-labelledby="jewelry-recommend" className="mt-10 border-t border-[#e1e1e1] pt-5">
      <h2 id="jewelry-recommend" className="mb-4 text-base font-semibold sm:text-lg">{t.recommend}</h2>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">{related.map(item=><Link href={{pathname:`/jewelry/${item.id}`,query:catalogQuery}} key={item.id} className="group rounded-sm border border-[#e5e5e5] bg-white">
        <div className="relative aspect-square overflow-hidden border-b border-[#e5e5e5] bg-white"><Image fill src={item.variants[0].photos[0]} alt={item.title[locale]} sizes="(max-width: 640px) 45vw, 250px" className={`object-contain${jewelryPhotoTone(item.variants[0].photos[0])}`}/></div>
        <p className="p-2.5 text-xs group-hover:underline sm:text-sm">{item.title[locale]}</p>
      </Link>)}</div>
    </section>}
  </main>;
}
