"use client";

import { useState } from "react";
import Image from "next/image";
import { Link } from "@/src/i18n/navigation";
import { jewelryCategories } from "@/src/shared/lib/jewelry-catalog-draft";
import { accessoryPrice, matchStyleVariants, type Locale, type Style } from "@/src/shared/lib/jewelry-preview";

const labels = {
  ru:{headline:"Бижутерия и аксессуары",home:"Главная",crumb:"Бижутерия",models:"моделей",preview:"Предпросмотр · не в продаже",all:"Все категории",tool:"Фильтры",material:"Материал",color:"Цвет",size:"Размер",price:"Цена",max:"Цена до, €",search:"Поиск по названию или артикулу",any:"Любой",reset:"Сбросить",from:"от",none:"По этим фильтрам ничего не найдено.",sort:"Сортировка",default:"По умолчанию",asc:"Сначала дешевле",desc:"Сначала дороже"},
  de:{headline:"Schmuck & Accessoires",home:"Startseite",crumb:"Schmuck",models:"Modelle",preview:"Vorschau · nicht zum Verkauf",all:"Alle Kategorien",tool:"Filter",material:"Material",color:"Farbe",size:"Größe",price:"Preis",max:"Preis bis, €",search:"Name oder Artikelnummer suchen",any:"Alle",reset:"Zurücksetzen",from:"ab",none:"Keine Artikel für diese Filter gefunden.",sort:"Sortierung",default:"Standard",asc:"Preis aufsteigend",desc:"Preis absteigend"},
};
const initial={q:"",category:"",color:"",size:"",material:"",max:"",sort:""};
const control="w-full rounded border border-[#dededc] bg-white px-3 py-2.5 text-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#353b38]";
export function JewelryCatalog({locale,styles}:{locale:Locale;styles:Style[]}) {
  const t=labels[locale];
  const [f,set]=useState(initial);
  const covers = new Map<Style["category"], string>();
  styles.forEach(style=>{
    if (!covers.has(style.category) && style.variants[0]?.photos[0]) covers.set(style.category,style.variants[0].photos[0]);
  });
  const cats=([...covers.entries()]).sort(([a],[b])=>Object.keys(jewelryCategories).indexOf(a)-Object.keys(jewelryCategories).indexOf(b));
  const base = styles.filter(s=>!f.category || s.category===f.category);
  const unique=(a:(string|undefined)[])=>[...new Set(a.filter((x):x is string=>Boolean(x)))].sort((a,b)=>a.localeCompare(b,locale));
  const options={material:unique(base.map(s=>s.material[locale])),color:unique(base.flatMap(s=>s.variants.map(v=>v.color[locale]))),size:unique(base.map(s=>s.dimensions))};
  const matches=styles.flatMap(s=>{
    const variants=matchStyleVariants(s,locale,f);
    return variants.length ? [{s,hero:variants[0],min:Math.min(...variants.map(v=>v.exampleGrossCents)),max:Math.max(...variants.map(v=>v.exampleGrossCents))}] : [];
  });
  if(f.sort) matches.sort((a,b)=>f.sort==="asc"?a.min-b.min:b.min-a.min);
  return <main className="mx-auto max-w-[1290px] px-4 pb-16 pt-5 text-[#242626] sm:px-8">
    <nav aria-label={t.crumb} className="mb-4 text-xs text-[#626866]">
      <Link href="/" className="hover:underline">{t.home}</Link><span aria-hidden="true"> / </span><span aria-current="page">{t.crumb}</span>
    </nav>
    <p className="text-[10px] font-medium uppercase tracking-[.1em] text-[#555f5b]">{t.preview}</p>
    <h1 className="mb-4 mt-2 font-serif text-[clamp(30px,5vw,46px)] leading-tight">{t.headline}</h1>
    <nav aria-label={t.all} className="mb-3 flex gap-2 overflow-x-auto pb-3 sm:gap-5">
      {cats.map(([key,src])=><button type="button" key={key} aria-pressed={f.category===key}
        className="group w-[66px] shrink-0 rounded text-center focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 sm:w-[116px]"
        onClick={()=>set(prev=>({...prev,category:prev.category===key?"":key,material:"",color:"",size:""}))}>
        <span className="relative mb-1.5 block h-[64px] overflow-hidden rounded bg-[#f7f7f6] ring-inset group-aria-pressed:ring-2 group-aria-pressed:ring-[#353b38] sm:h-[101px]">
          <Image fill src={src} alt="" sizes="(max-width: 640px) 66px,116px" className="object-cover mix-blend-multiply"/>
        </span>
        <span className="block text-[10px] leading-tight group-aria-pressed:font-bold sm:text-xs">{jewelryCategories[key][locale]}</span>
      </button>)}
    </nav>
    <div className="grid gap-3 sm:grid-cols-[2fr_1fr]">
      <input type="search" aria-label={t.search} placeholder={t.search} value={f.q} onChange={e=>set({...f,q:e.target.value})} className={control}/>
      <select aria-label={t.sort} value={f.sort} onChange={e=>set({...f,sort:e.target.value})} className={control}>
        <option value="">{t.sort}: {t.default}</option><option value="asc">{t.asc}</option><option value="desc">{t.desc}</option>
      </select>
    </div>
    <details className="group my-3 border-t border-[#ebebea] pt-3">
      <summary className="flex cursor-pointer list-none flex-wrap items-center gap-1.5 text-xs [&::-webkit-details-marker]:hidden">
        <span className="rounded border border-[#bbbebc] px-2.5 py-2 font-medium"><span aria-hidden="true">☷ </span>{t.tool}</span>
        {(["material","color","size","max"] as const).map(k=><span aria-hidden="true" key={k} className="rounded border border-[#dededc] px-2 py-2">{k==="max"?t.price:t[k]} ⌄</span>)}
      </summary>
      <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {(["material","color","size"] as const).map(k=><label key={k} className="grid gap-1 text-sm">{t[k]}
          <select className={control} value={f[k]} onChange={e=>set({...f,[k]:e.target.value})}>
            <option value="">{t.any}</option>{options[k].map(o=><option key={o}>{o}</option>)}
          </select></label>)}
        <label className="grid gap-1 text-sm">{t.max}<input inputMode="decimal" type="number" min="0" step=".01" className={control} value={f.max} onChange={e=>set({...f,max:e.target.value})}/></label>
      </div>
    </details>
    <div className="mb-2 flex min-h-8 items-center gap-4 text-xs text-[#555f5b]">
      <p aria-live="polite">{t.models}: {matches.length}</p>
      {Object.values(f).some(Boolean) && <button type="button" className="ml-auto min-h-8 underline underline-offset-4" onClick={()=>set(initial)}>{t.reset}</button>}
    </div>
    {!matches.length && <p className="py-12 text-center">{t.none}</p>}
    <div className="grid grid-cols-2 gap-2.5 md:grid-cols-3 md:gap-[18px] xl:grid-cols-4">
      {matches.map(({s,hero,min,max})=><Link href={`/jewelry/${s.id}?sku=${encodeURIComponent(hero.sku)}`} key={s.id} className="group rounded bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#353b38]">
        <div className="relative aspect-square overflow-hidden rounded bg-[#f6f6f5]">
          <Image fill src={hero.photos[0]} alt={`${s.title[locale]} · ${hero.option[locale]}`} sizes="(max-width: 767px) 48vw,(max-width: 1200px) 32vw,300px" className="object-cover mix-blend-multiply transition-transform duration-300 motion-safe:group-hover:scale-105"/>
        </div>
        <div className="pb-2 pt-2.5"><p className="text-[10px] font-medium uppercase tracking-[.09em] text-[#59615f]">{s.brand}</p><h2 className="mt-1 text-xs font-normal sm:text-sm">{s.title[locale]}</h2><p className="mt-1 text-sm font-semibold sm:text-base">{min!==max&&`${t.from} `}{accessoryPrice(min,locale)}</p></div>
      </Link>)}
    </div>
  </main>;
}
