"use client";

import { useRef, useState } from "react";
import Image from "next/image";
import { jewelryPhotoTone } from "@/src/shared/lib/jewelry-photo-tone";
import { Link } from "@/src/i18n/navigation";
import { jewelryCategories } from "@/src/shared/lib/jewelry-catalog-draft";
import type { Locale, PublicJewelryStyle } from "@/src/shared/lib/jewelry-preview";
import { jewelryFilterOptions, matchStyleVariants } from "@/src/shared/lib/jewelry-lookbook-filter";

const labels = {
  ru:{headline:"Бижутерия и аксессуары",home:"Главная",crumb:"Бижутерия",models:"моделей",preview:"Коллекция для просмотра · заказы пока не принимаются",all:"Все категории",tool:"Фильтры",material:"Материал",color:"Цвет",size:"Размер",price:"Цена",max:"Цена до, €",search:"Поиск по названию или артикулу",any:"Любой",reset:"Сбросить",apply:"Применить",close:"Закрыть",list:"Список",grid:"Плитки",from:"от",none:"По этим фильтрам ничего не найдено.",sort:"Сортировка",default:"По умолчанию",asc:"Сначала дешевле",desc:"Сначала дороже"},
  de:{headline:"Schmuck & Accessoires",home:"Startseite",crumb:"Schmuck",models:"Modelle",preview:"Kollektion zur Ansicht · derzeit nicht bestellbar",all:"Alle Kategorien",tool:"Filter",material:"Material",color:"Farbe",size:"Größe",price:"Preis",max:"Preis bis, €",search:"Name oder Artikelnummer suchen",any:"Alle",reset:"Zurücksetzen",apply:"Anwenden",close:"Schließen",list:"Liste",grid:"Kacheln",from:"ab",none:"Keine Artikel für diese Filter gefunden.",sort:"Sortierung",default:"Standard",asc:"Preis aufsteigend",desc:"Preis absteigend"},
};
const initial={q:"",category:"",color:"",size:"",material:"",max:""};
const swatches:Record<string,string>={Goldfarben:"#b99043",Silberfarben:"#c4c5c7",Grau:"#777a80",Schwarz:"#191919",Weiß:"#fff",Cremefarben:"#f6eccf",Dunkelbraun:"#553a2c",Braun:"#a0744b",Dunkelrot:"#8a2638",Weinrot:"#68192d",Violett:"#8854bd",Blau:"#447ac7",Hellblau:"#80bdde",Mehrfarbig:"linear-gradient(135deg,#ad72cb,#9bd7bd,#efc374)"};
const control="w-full rounded border border-[#dededc] bg-white px-3 py-2.5 text-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#353b38]";
export function JewelryCatalog({locale,styles}:{locale:Locale;styles:PublicJewelryStyle[]}) {
  const t=labels[locale];
  const [f,set]=useState(initial);
  const [draft,setDraft]=useState(initial);
  const [list,setList]=useState(false);
  const drawer=useRef<HTMLDialogElement>(null);
  const covers = new Map<PublicJewelryStyle["category"], string>();
  styles.forEach(style=>{
    if (!covers.has(style.category) && style.variants[0]?.photos[0]) covers.set(style.category,style.variants[0].photos[0]);
  });
  const cats=([...covers.entries()]).sort(([a],[b])=>Object.keys(jewelryCategories).indexOf(a)-Object.keys(jewelryCategories).indexOf(b));
  const dimensions = ["material","color","size"] as const;
  const options=jewelryFilterOptions(styles,locale,draft);
  const shown=dimensions.filter(k=>options[k].length>0);
  const displayColors=new Map(styles.flatMap(s=>s.variants.map(v=>[v.color[locale],swatches[v.color.de]] as const)));
  const matches=styles.flatMap(s=>{
    const variants=matchStyleVariants(s,locale,f);
    return variants.length ? [{s,hero:variants[0]}] : [];
  });
  return <main className="mx-auto max-w-[1290px] px-4 pb-16 pt-5 text-[#242626] sm:px-8">
    <nav aria-label={t.crumb} className="mb-4 text-xs text-[#626866]">
      <Link href="/" className="hover:underline">{t.home}</Link><span aria-hidden="true"> / </span><span aria-current="page">{t.crumb}</span>
    </nav>
    <h1 className="mb-4 mt-2 font-medium text-[clamp(25px,5vw,38px)] leading-tight">{t.headline}</h1>
    <nav aria-label={t.all} className="mb-3 flex items-start gap-2 overflow-x-auto pb-3 sm:gap-5">
      {cats.map(([key,src])=><button type="button" key={key} aria-pressed={f.category===key}
        className="group flex w-[66px] shrink-0 flex-col items-stretch rounded text-center focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 sm:w-[116px]"
        onClick={()=>set(prev=>({...prev,category:prev.category===key?"":key,material:"",color:"",size:""}))}>
        <span className="relative mb-1.5 block aspect-square overflow-hidden rounded bg-white ring-inset group-aria-pressed:ring-2 group-aria-pressed:ring-[#353b38] sm:aspect-[116/101]">
          <Image fill src={src} alt="" sizes="(max-width: 640px) 66px,116px" className={`object-contain${jewelryPhotoTone(src)}`}/>
        </span>
        <span className="block min-h-7 break-words text-[10px] leading-tight group-aria-pressed:font-bold sm:text-xs">{jewelryCategories[key][locale]}</span>
      </button>)}
    </nav>
    <div className="max-w-3xl">
      <input type="search" aria-label={t.search} placeholder={t.search} value={f.q} onChange={e=>set({...f,q:e.target.value})} className={control}/>
    </div>
    <div className="my-3 flex items-center justify-between gap-2 border-y border-[#e5e5e5] py-2 text-sm">
      <button type="button" onClick={()=>set({...initial,q:f.q})} aria-pressed={!f.category} className="min-h-10 px-2 text-left aria-pressed:font-semibold">{t.all}</button>
      <div className="flex items-center gap-1">
        <button type="button" onClick={()=>{setDraft(f);drawer.current?.showModal()}} className="min-h-10 rounded border border-[#dededc] px-3" aria-haspopup="dialog">{t.tool}{dimensions.filter(k=>Boolean(f[k])).length>0 && ` (${dimensions.filter(k=>Boolean(f[k])).length})`}</button>
        <button type="button" aria-label={list?t.grid:t.list} title={list?t.grid:t.list} onClick={()=>setList(v=>!v)} className="min-h-10 min-w-10 rounded border border-[#dededc] text-lg">{list?"⊞":"☰"}</button>
      </div>
    </div>
    <dialog ref={drawer} aria-labelledby="jewelry-filter-title" className="fixed inset-y-0 left-auto right-0 m-0 h-[100dvh] max-h-none w-[min(92vw,420px)] max-w-none bg-white p-0 text-[#242626] shadow-xl backdrop:bg-black/45">
      <form method="dialog" onSubmit={e=>{if(e.nativeEvent instanceof SubmitEvent && (e.nativeEvent.submitter as HTMLButtonElement|null)?.value==="apply")set(draft)}} className="flex h-full flex-col">
        <header className="flex items-center border-b border-[#e5e5e5] px-4 py-3">
          <button type="submit" aria-label={t.close} className="size-10 text-2xl">×</button>
          <h2 id="jewelry-filter-title" className="flex-1 pr-10 text-center font-semibold">{t.tool}</h2>
        </header>
        <div className="flex-1 space-y-4 overflow-y-auto px-4 py-4">
          {shown.map(k=><fieldset key={k} className="border-b border-[#e5e5e5] pb-4">
            <legend className="mb-2 text-sm font-semibold">{t[k]}</legend>
            <div className="flex flex-wrap gap-1.5">
              {options[k].map(o=><button type="button" key={o} onClick={()=>setDraft(prev=>({...prev,[k]:prev[k]===o?"":o}))} aria-pressed={draft[k]===o} className="inline-flex min-h-9 items-center gap-1.5 rounded-sm border border-[#e1e1e1] px-2 py-1 text-xs aria-pressed:border-[#272727] aria-pressed:bg-[#f2f2f2]">
                {k==="color" && <span aria-hidden="true" className="size-3 border border-black/10" style={{background:displayColors.get(o) ?? "#e9e9e9"}}/>}{o}{k==="size"?(locale==="ru"?" см":" cm"):""}
              </button>)}
            </div>
          </fieldset>)}
          {!shown.length && <p className="text-sm">{t.none}</p>}
        </div>
        <footer className="flex gap-2 border-t border-[#e5e5e5] p-4">
          <button type="button" onClick={()=>setDraft({...initial,q:f.q,category:f.category})} className="min-h-11 flex-1 rounded-full border border-[#252525] px-3 text-sm">{t.reset}</button>
          <button type="submit" value="apply" className="min-h-11 flex-1 rounded-full bg-[#252525] px-3 text-sm text-white">{t.apply}</button>
        </footer>
      </form>
    </dialog>
    <div className="mb-2 flex min-h-8 items-center gap-4 text-xs text-[#555f5b]">
      <p aria-live="polite">{t.models}: {matches.length}</p>
      {Object.values(f).some(Boolean) && <button type="button" className="ml-auto min-h-8 underline underline-offset-4" onClick={()=>set(initial)}>{t.reset}</button>}
    </div>
    {!matches.length && <p className="py-12 text-center">{t.none}</p>}
    <div className={list?"grid gap-2":"grid grid-cols-2 gap-2.5 md:grid-cols-3 md:gap-[18px] xl:grid-cols-4"}>
      {matches.map(({s,hero})=><Link href={`/jewelry/${s.id}?sku=${encodeURIComponent(hero.sku)}`} key={s.id} className={`group rounded-sm border border-[#e5e5e5] bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#353b38]${list?" grid grid-cols-[100px_1fr] items-center sm:grid-cols-[140px_1fr]":""}`}>
        <div className={`relative aspect-square overflow-hidden border-[#e5e5e5] bg-white ${list?"border-r":"border-b"}`}>
          <Image fill src={hero.photos[0]} alt={`${s.title[locale]} · ${hero.option[locale]}`} sizes="(max-width: 767px) 48vw,(max-width: 1200px) 32vw,300px" className={`object-contain transition-transform duration-300 motion-safe:group-hover:scale-105${jewelryPhotoTone(hero.photos[0])}`}/>
        </div>
        <div className="px-2.5 pb-2 pt-2.5"><p className="text-[10px] font-medium uppercase tracking-[.09em] text-[#59615f]">{s.brand}</p><h2 className="mt-1 min-h-8 text-xs font-normal leading-4 sm:text-sm">{s.title[locale]}</h2></div>
      </Link>)}
    </div>
  </main>;
}
