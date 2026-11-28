"use client";
import Image from "next/image";
import { useState } from "react";
import { Link } from "@/src/i18n/navigation";
import { accessoryPrice, type Style, type Locale } from "@/src/shared/lib/jewelry-preview";

export function JewelryDetail({style,locale,initialSku}:{style:Style;locale:Locale;initialSku?:string}) {
  const [sku,setSku]=useState(initialSku);
  const [photo,setPhoto]=useState(0);
  const variant=style.variants.find(v=>v.sku===sku) ?? style.variants[0];
  const t=locale==="ru"?{
    back:"Бижутерия и аксессуары",preview:"Предпросмотр · не в продаже",example:"Пример цены с НДС, без закупочной доставки. Не окончательная розничная цена.",variant:"Вариант",material:"Материал",size:"Размер",sku:"Артикул",photo:"Фото",cm:"см",
  }:{
    back:"Schmuck & Accessoires",preview:"Vorschau · nicht zum Verkauf",example:"Beispielpreis inkl. MwSt., ohne Einkaufslieferkosten. Kein verbindlicher Verkaufspreis.",variant:"Variante",material:"Material",size:"Maße",sku:"Artikelnummer",photo:"Bild",cm:"cm",
  };
  return <main className="mx-auto max-w-[1200px] px-4 pb-16 pt-7 text-[#2b231f] sm:px-8">
    <Link href="/jewelry" className="inline-flex min-h-10 items-center text-sm underline underline-offset-4">‹ {t.back}</Link>
    <div className="mt-4 grid gap-8 lg:grid-cols-2 lg:gap-16">
      <div>
        <div className="relative aspect-[5/6] overflow-hidden rounded-xl bg-[#f7f1eb] sm:aspect-[6/7] lg:max-h-[580px]">
          <Image priority fill src={variant.photos[photo]} alt={`${style.title[locale]} · ${variant.option[locale]} · ${t.photo} ${photo+1}`} sizes="(max-width: 1024px) 100vw, 550px" className="object-contain"/>
          {variant.photos.length>1 && <>
            <button type="button" aria-label={`${t.photo} −1`} className="absolute left-3 top-1/2 flex size-11 items-center justify-center rounded-full bg-white text-xl shadow-sm" onClick={()=>setPhoto((photo+variant.photos.length-1)%variant.photos.length)}>‹</button>
            <button type="button" aria-label={`${t.photo} +1`} className="absolute right-3 top-1/2 flex size-11 items-center justify-center rounded-full bg-white text-xl shadow-sm" onClick={()=>setPhoto((photo+1)%variant.photos.length)}>›</button>
          </>}
        </div>
        <div className="mt-3 flex gap-2">{variant.photos.map((url,i)=><button type="button" key={url} onClick={()=>setPhoto(i)} aria-label={`${t.photo} ${i+1}`} aria-pressed={photo===i} className="relative size-16 overflow-hidden rounded-lg border border-[#ded2c7] aria-pressed:border-2 aria-pressed:border-[#704b3e]">
          <Image fill src={url} alt="" sizes="64px" className="object-cover"/>
        </button>)}</div>
      </div>
      <div className="lg:pt-6">
        <span className="inline-block rounded-full border border-[#ded2c7] px-3 py-1 text-xs uppercase tracking-wider text-[#704b3e]">{t.preview}</span>
        <p className="mt-5 text-sm uppercase tracking-[.16em] text-[#745a4c]">{style.brand}</p>
        <h1 className="mt-2 font-serif text-4xl sm:text-5xl">{style.title[locale]}</h1>
        <p className="mt-4 leading-relaxed">{style.description[locale]}</p>
        <p className="mt-6 text-2xl font-semibold" aria-live="polite">{accessoryPrice(variant.exampleGrossCents,locale)}</p>
        <p className="mt-1 text-sm text-[#6b5b50]">{t.example}</p>
        <fieldset className="mt-5"><legend className="text-sm font-medium">{t.variant}</legend>
          <div className="mt-2 flex flex-wrap gap-2">{style.variants.map(v=><button type="button" key={v.sku} onClick={()=>{setPhoto(0);setSku(v.sku)}} aria-pressed={v.sku===variant.sku} className="rounded-lg border border-[#ded2c7] bg-white px-4 py-2.5 aria-pressed:border-[#704b3e] aria-pressed:bg-[#f3ebe3]">{v.option[locale]}</button>)}</div>
        </fieldset>
        <dl className="mt-6 divide-y border-y border-[#ded2c7] text-sm">
          {[[t.material,style.material[locale]],[t.size,style.dimensions?`${style.dimensions} ${t.cm}`:""],[t.sku,variant.sku]].filter(([,value])=>value).map(([label,value])=><div key={label} className="grid grid-cols-2 gap-2 py-3"><dt className="text-[#6b5b50]">{label}</dt><dd>{value}</dd></div>)}
        </dl>
      </div>
    </div>
  </main>;
}
