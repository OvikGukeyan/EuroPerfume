"use client";

import { useState } from "react";
import Image from "next/image";
import { Link } from "@/src/i18n/navigation";
import { jewelryCategories } from "@/src/shared/lib/jewelry-catalog-draft";
import { accessoryPrice, matchStyleVariants, type Locale, type Style } from "@/src/shared/lib/jewelry-preview";

const labels = {
  ru:{headline:"Бижутерия и аксессуары",lead:"Украшения и детали, которые дополняют образ.",preview:"Предпросмотр · не в продаже",all:"Все категории",tool:"Фильтры",material:"Материал",color:"Цвет",size:"Размер",max:"Цена до, €",search:"Поиск по названию или артикулу",any:"Любой",reset:"Сбросить",from:"от",none:"По этим фильтрам ничего не найдено.",sort:"Сортировка",default:"По умолчанию",asc:"Сначала дешевле",desc:"Сначала дороже"},
  de:{headline:"Schmuck & Accessoires",lead:"Schmuck und kleine Details für deinen Look.",preview:"Vorschau · nicht zum Verkauf",all:"Alle Kategorien",tool:"Filter",material:"Material",color:"Farbe",size:"Größe",max:"Preis bis, €",search:"Name oder Artikelnummer suchen",any:"Alle",reset:"Zurücksetzen",from:"ab",none:"Keine Artikel für diese Filter gefunden.",sort:"Sortierung",default:"Standard",asc:"Preis aufsteigend",desc:"Preis absteigend"},
};
const initial={q:"",category:"",color:"",size:"",material:"",max:"",sort:""};
const control="w-full rounded-xl border border-[#d8ccc2] bg-white px-3 py-2.5 text-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#805143]";
export function JewelryCatalog({locale,styles}:{locale:Locale;styles:Style[]}) {
  const t=labels[locale];
  const [f,set]=useState(initial);
  const cats = Object.entries(jewelryCategories).filter(([k])=>styles.some(s=>s.category===k));
  const base = styles.filter(s=>!f.category || s.category===f.category);
  const unique=(a:(string|undefined)[])=>[...new Set(a.filter((x):x is string=>Boolean(x)))].sort((a,b)=>a.localeCompare(b,locale));
  const options={material:unique(base.map(s=>s.material[locale])),color:unique(base.flatMap(s=>s.variants.map(v=>v.color[locale]))),size:unique(base.map(s=>s.dimensions))};
  const matches=styles.flatMap(s=>{
    const variants=matchStyleVariants(s,locale,f);
    return variants.length ? [{s,hero:variants[0],min:Math.min(...variants.map(v=>v.exampleGrossCents)),max:Math.max(...variants.map(v=>v.exampleGrossCents))}] : [];
  });
  if(f.sort) matches.sort((a,b)=>f.sort==="asc"?a.min-b.min:b.min-a.min);
  return <main className="mx-auto max-w-[1320px] px-4 pb-16 pt-7 text-[#2b231f] sm:px-8">
    <div className="rounded-2xl bg-[#f3ebe3] px-6 py-10 sm:px-10 sm:py-14">
      <span className="text-xs font-medium uppercase tracking-[.14em] text-[#704b3e]">{t.preview}</span>
      <h1 className="mt-3 font-serif text-4xl sm:text-6xl">{t.headline}</h1><p className="mt-3 text-[#58463b]">{t.lead}</p>
    </div>
    <nav aria-label={t.headline} className="my-6 flex flex-wrap gap-2">
      {[["",{ru:t.all,de:t.all}] as const,...cats].map(([key,copy])=><button type="button" key={key} aria-pressed={f.category===key}
        className="rounded-full border border-[#d8ccc2] px-4 py-2.5 text-sm aria-pressed:border-[#704b3e] aria-pressed:bg-[#704b3e] aria-pressed:text-white"
        onClick={()=>set({...f,category:key,material:"",color:"",size:""})}>{copy[locale]}</button>)}
    </nav>
    <div className="grid gap-3 sm:grid-cols-[2fr_1fr]">
      <input type="search" aria-label={t.search} placeholder={t.search} value={f.q} onChange={e=>set({...f,q:e.target.value})} className={control}/>
      <select aria-label={t.sort} value={f.sort} onChange={e=>set({...f,sort:e.target.value})} className={control}>
        <option value="">{t.sort}: {t.default}</option><option value="asc">{t.asc}</option><option value="desc">{t.desc}</option>
      </select>
    </div>
    <details className="my-4 rounded-xl border border-[#ded4ca] px-4 py-3">
      <summary className="cursor-pointer font-medium">{t.tool}</summary>
      <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {(["material","color","size"] as const).map(k=><label key={k} className="grid gap-1 text-sm">{t[k]}
          <select className={control} value={f[k]} onChange={e=>set({...f,[k]:e.target.value})}>
            <option value="">{t.any}</option>{options[k].map(o=><option key={o}>{o}</option>)}
          </select></label>)}
        <label className="grid gap-1 text-sm">{t.max}<input inputMode="decimal" type="number" min="0" step=".01" className={control} value={f.max} onChange={e=>set({...f,max:e.target.value})}/></label>
      </div>
      <button type="button" className="mt-3 min-h-10 text-sm underline underline-offset-4" onClick={()=>set(initial)}>{t.reset}</button>
    </details>
    <p aria-live="polite" className="sr-only">{matches.length} {t.headline}</p>
    {!matches.length && <p className="py-12 text-center">{t.none}</p>}
    <div className="grid grid-cols-2 gap-3 md:grid-cols-3 md:gap-6 xl:grid-cols-4">
      {matches.map(({s,hero,min,max})=><Link href={`/jewelry/${s.id}?sku=${encodeURIComponent(hero.sku)}`} key={s.id} className="group overflow-hidden rounded-2xl border border-[#eee4da] bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#805143]">
        <div className="relative aspect-[4/5] bg-[#f8f3ee]">
          <Image fill src={hero.photos[0]} alt={`${s.title[locale]} · ${hero.option[locale]}`} sizes="(max-width: 767px) 48vw,(max-width: 1200px) 32vw,300px" className="object-contain transition-transform duration-300 motion-safe:group-hover:scale-105"/>
        </div>
        <div className="p-3 sm:p-4"><p className="text-xs font-medium tracking-wider text-[#745a4c]">{s.brand}</p><h2 className="mt-1 text-sm font-medium sm:text-base">{s.title[locale]}</h2><p className="mt-2 font-semibold">{min!==max&&`${t.from} `}{accessoryPrice(min,locale)}</p></div>
      </Link>)}
    </div>
  </main>;
}
