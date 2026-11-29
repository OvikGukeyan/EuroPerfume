"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { jewelrySwatches } from "@/src/shared/lib/jewelry-colors";
import { jewelryCardScale, jewelryPhotoTone } from "@/src/shared/lib/jewelry-photo-tone";
import { jewelryResultsAnchor, jewelryResultsHref } from "@/src/shared/lib/jewelry-navigation";
import { JewelryDepartmentMenu } from "@/src/shared/components/shared/jewelry-department-menu";
import { departmentOfJewelry, jewelryDepartmentKeys, jewelryDepartments } from "@/src/shared/lib/jewelry-departments";
import { Link } from "@/src/i18n/navigation";
import { jewelryCategories } from "@/src/shared/lib/jewelry-catalog-draft";
import { useDayOfferClock } from "@/src/shared/hooks/use-day-offer";
import { accessoryPrice, type Locale, type PublicJewelryStyle } from "@/src/shared/lib/jewelry-preview";
import { jewelryFilterOptions, jewelryFacetKeys, matchStyleVariants, visibleJewelryFacets, type JewelryFacetKey } from "@/src/shared/lib/jewelry-lookbook-filter";

import { emptyJewelryFilters, jewelryFilterQuery, jewelryQueryKeys, type JewelryFilterState } from "@/src/shared/lib/jewelry-filter-url";

const labels = {
  ru:{headline:"Бижутерия и аксессуары",home:"Главная",crumb:"Бижутерия",models:"моделей",preview:"Коллекция для просмотра · заказы пока не принимаются",all:"Все товары",categories:"Категории",kicker:"Каталог EURO PERFUME",intro:"Выбери раздел или посмотри всю коллекцию.",tool:"Фильтры",scoped:(name:string)=>`Фильтры: ${name}`,lens:"Цвет линз",frame:"Материал оправы",diameter:"Размер серёг",ringSize:"Размер кольца",applyCount:(n:number)=>`Показать (${n})`,noFacets:"У найденных моделей нет различающихся параметров.",material:"Материал",color:"Цвет",size:"Размер",price:"Цена",max:"Цена до, €",search:"Поиск по названию или артикулу",any:"Любой",reset:"Сбросить",apply:"Применить",close:"Закрыть",list:"Список",grid:"Плитки",from:"от",none:"По этим фильтрам ничего не найдено.",sort:"Сортировка",default:"По умолчанию",asc:"Сначала дешевле",desc:"Сначала дороже"},
  de:{headline:"Schmuck & Accessoires",home:"Startseite",crumb:"Schmuck",models:"Modelle",preview:"Kollektion zur Ansicht · derzeit nicht bestellbar",all:"Alle Artikel",categories:"Kategorien",kicker:"Kollektion von EURO PERFUME",intro:"Entdecke die gesamte Kollektion oder wähle eine Kategorie.",tool:"Filter",scoped:(name:string)=>`Filter: ${name}`,lens:"Glasfarbe",frame:"Gestellmaterial",diameter:"Ohrringgröße",ringSize:"Ringgröße",applyCount:(n:number)=>`Anzeigen (${n})`,noFacets:"Die gefundenen Modelle haben keine unterschiedlichen Merkmale.",material:"Material",color:"Farbe",size:"Größe",price:"Preis",max:"Preis bis, €",search:"Name oder Artikelnummer suchen",any:"Alle",reset:"Zurücksetzen",apply:"Anwenden",close:"Schließen",list:"Liste",grid:"Kacheln",from:"ab",none:"Keine Artikel für diese Filter gefunden.",sort:"Sortierung",default:"Standard",asc:"Preis aufsteigend",desc:"Preis absteigend"},
};
const cleared={color:[] as string[],size:[] as string[],ringSize:[] as string[],material:[] as string[]};
const control="w-full rounded border border-[#dededc] bg-white px-3 py-2.5 text-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#353b38]";
export function JewelryCatalog({locale,styles,initial}:{locale:Locale;styles:PublicJewelryStyle[];initial:JewelryFilterState}) {
  const t=labels[locale];
  const now=useDayOfferClock();
  const [f,set]=useState(initial);
  const [draft,setDraft]=useState(initial);
  const [list,setList]=useState(false);
  const results=useRef<HTMLElement>(null);
  useEffect(()=>{
    const section=results.current;
    if(!section)return;
    const header=document.querySelector("[data-storefront-sticky-header]");
    const syncOffset=()=>{
      section.style.scrollMarginTop=`${Math.ceil(header?.getBoundingClientRect().height??0)+12}px`;
    };
    syncOffset();
    const observer=new ResizeObserver(syncOffset);
    if(header)observer.observe(header);
    const alignResults=()=>{
      if(window.location.hash!==`#${jewelryResultsAnchor}`)return;
      syncOffset();
      section.scrollIntoView({block:"start",behavior:"instant"});
    };
    const firstFrame=requestAnimationFrame(alignResults);
    window.addEventListener("hashchange",alignResults);
    return ()=>{
      cancelAnimationFrame(firstFrame);
      observer.disconnect();
      window.removeEventListener("hashchange",alignResults);
    };
  },[]);
  useEffect(()=>{
    const url=new URL(window.location.href);
    for(const k of jewelryQueryKeys)url.searchParams.delete(k);
    for(const [key,value] of Object.entries(jewelryFilterQuery(f))){
      for(const v of Array.isArray(value)?value:[value])url.searchParams.append(key,v);
    }
    if(url.href!==window.location.href) window.history.replaceState(null,"",url);
  },[f]);
  const drawer=useRef<HTMLDialogElement>(null);
  const category=styles.find(s=>s.category===f.category)?.category;
  const categoryName=category ? jewelryCategories[category][locale] : "";
  const currentSection=f.section || (category ? departmentOfJewelry(category) : undefined);
  const sectionName=currentSection ? jewelryDepartments[currentSection].title[locale] : "";
  const filterTitle=(categoryName||sectionName)?t.scoped(categoryName||sectionName):t.tool;
  const available=[...new Set(styles.map(s=>s.category))];
  const covers={jewelry:styles.find(s=>s.category==="earrings")?.variants.find(v=>v.photos[0]?.endsWith("/gold.jpg"))?.photos[0],accessories:styles.find(s=>s.category==="cosmeticBags")?.variants[0]?.photos[0]};
  const options=jewelryFilterOptions(styles,locale,draft);
  const shown=visibleJewelryFacets(styles,locale,draft);
  const draftCount=styles.filter(s=>matchStyleVariants(s,locale,draft).length>0).length;
  const active=jewelryFacetKeys.flatMap(key=>f[key].map(value=>({key,value})));
  const toggle=(key:JewelryFacetKey,value:string)=>setDraft(prev=>({...prev,[key]:prev[key].includes(value)?prev[key].filter(v=>v!==value):[...prev[key],value]}));
  const facetLabel=(key:JewelryFacetKey)=>key==="color"&&category==="sunglasses"?t.lens:key==="material"&&category==="sunglasses"?t.frame:key==="size"&&category==="earrings"?t.diameter:t[key];
  const quickFacets=category ? visibleJewelryFacets(styles,locale,f) : [];
  const quickOptions=category ? jewelryFilterOptions(styles,locale,f) : null;
  const displayColors=new Map(styles.flatMap(s=>s.variants.map(v=>[v.color[locale],jewelrySwatches[v.color.de]] as const)));
  const matches=styles.flatMap(s=>{
    const variants=matchStyleVariants(s,locale,f);
    if(!variants.length)return [];
    const min=Math.min(...variants.map(v=>v.retailBaseCents));
    return [{s,hero:variants.find(v=>v.retailBaseCents===min)!,from:variants.some(v=>v.retailBaseCents>min)}];
  });
  return <main className="mx-auto max-w-[1290px] px-4 pb-16 pt-5 text-[#242626] sm:px-8">
    <nav aria-label={t.crumb} className="mb-4 text-xs text-[#626866]">
      <Link href="/" className="hover:underline">{t.home}</Link><span aria-hidden="true"> / </span>{currentSection ? <><Link href="/jewelry" className="hover:underline">{t.crumb}</Link><span aria-hidden="true"> / </span><span aria-current="page">{categoryName||sectionName}</span></> : <span aria-current="page">{t.crumb}</span>}
    </nav>
    <header className="mb-4 border-y border-[#e9e2d9] bg-[#fbf9f6] px-4 py-5 sm:px-8 sm:py-8">
      <p className="mb-2 text-[10px] font-medium uppercase tracking-[.19em] text-[#6d6055]">{t.kicker}</p>
      <h1 className="font-medium text-[clamp(26px,4.2vw,42px)] leading-tight tracking-[-.027em]">{categoryName||sectionName||t.headline}</h1>
      {!currentSection&&<p className="mt-2 text-sm text-[#625a50]">{t.intro}</p>}
    </header>
    <nav aria-label={t.categories} className="mb-5 grid gap-2.5 sm:grid-cols-2 sm:gap-4">
      {jewelryDepartmentKeys.map(department=><JewelryDepartmentMenu key={department} department={department} available={available} locale={locale} mode="catalog" image={covers[department]} currentCategory={category} currentSection={f.section}/>)}
    </nav>
    <div className="max-w-3xl">
      <input type="search" aria-label={t.search} placeholder={t.search} value={f.q} onChange={e=>set({...f,q:e.target.value})} className={control}/>
    </div>
    <div className="my-3 flex items-center justify-between gap-2 border-y border-neutral-200 py-2 text-sm">
      <Link href={jewelryResultsHref()} aria-current={!category&&!f.section?"page":undefined} className="inline-flex min-h-10 items-center px-2 text-left underline-offset-4 hover:underline aria-[current=page]:font-semibold">{t.all}</Link>
      <div className="flex items-center gap-1">
        <button type="button" onClick={()=>{setDraft(f);drawer.current?.showModal()}} className="min-h-10 rounded border border-[#dededc] px-3" aria-haspopup="dialog">{filterTitle}{active.length>0 && ` (${active.length})`}</button>
        <button type="button" aria-label={list?t.grid:t.list} title={list?t.grid:t.list} onClick={()=>setList(v=>!v)} className="min-h-10 min-w-10 rounded border border-[#dededc] text-lg">{list?"⊞":"☰"}</button>
      </div>
    </div>
    {quickOptions && quickFacets.length>0 && <section aria-label={filterTitle} className="mb-3 space-y-3 border-b border-neutral-200 pb-3">
      {quickFacets.map(key=><fieldset key={key} className="min-w-0">
        <legend className="mb-1.5 text-xs font-medium text-neutral-700">{facetLabel(key)}</legend>
        <div className="flex gap-1.5 overflow-x-auto pb-1 sm:flex-wrap">{quickOptions[key].map(value=><button
          type="button" key={value} aria-pressed={f[key].includes(value)}
          onClick={()=>set(prev=>({...prev,[key]:prev[key].includes(value)?prev[key].filter(v=>v!==value):[...prev[key],value]}))}
          className="inline-flex min-h-10 shrink-0 items-center gap-2 whitespace-nowrap rounded-full border border-neutral-200 bg-white px-3 text-xs text-[#252525] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] aria-pressed:border-neutral-800 aria-pressed:bg-neutral-100">
          {key==="color" && <span aria-hidden="true" className="size-3 rounded-full border border-black/10" style={{background:displayColors.get(value)??"#e9e9e9"}}/>}
          {value}{key==="size"?(locale==="ru"?" см":" cm"):""}
        </button>)}</div>
      </fieldset>)}
    </section>}
    <dialog ref={drawer} aria-labelledby="jewelry-filter-title" className="fixed inset-y-0 left-auto right-0 m-0 h-[100dvh] max-h-none w-[min(92vw,420px)] max-w-none bg-white p-0 text-[#242626] shadow-xl backdrop:bg-black/45">
      <form method="dialog" onSubmit={e=>{if(e.nativeEvent instanceof SubmitEvent && (e.nativeEvent.submitter as HTMLButtonElement|null)?.value==="apply")set(draft)}} className="flex h-full flex-col">
        <header className="flex items-center border-b border-[#e5e5e5] px-4 py-3">
          <button type="submit" aria-label={t.close} className="size-10 text-2xl">×</button>
          <h2 id="jewelry-filter-title" className="flex-1 pr-10 text-center font-semibold">{filterTitle}</h2>
        </header>
        <div className="flex-1 space-y-5 overflow-y-auto px-5 py-5">
          {shown.map(k=><fieldset key={k} className="border-b border-[#e5e5e5] pb-4">
            <legend className="mb-3 text-sm font-semibold">{facetLabel(k)}</legend>
            <div className="flex flex-wrap gap-1.5">
              {options[k].map(o=><button type="button" key={o} onClick={()=>toggle(k,o)} aria-pressed={draft[k].includes(o)} className="inline-flex min-h-10 items-center gap-2 rounded-full border border-neutral-200 px-3 py-1 text-sm aria-pressed:border-neutral-800 aria-pressed:bg-neutral-100">
                {k==="color" && <span aria-hidden="true" className="size-3 rounded-full border border-black/10" style={{background:displayColors.get(o) ?? "#e9e9e9"}}/>}{o}{k==="size"?(locale==="ru"?" см":" cm"):""}
              </button>)}
            </div>
          </fieldset>)}
          {!shown.length && <p className="text-sm text-neutral-600">{draftCount?t.noFacets:t.none}</p>}
        </div>
        <footer className="flex gap-2 border-t border-[#e5e5e5] p-4">
          <button type="button" onClick={()=>setDraft({...emptyJewelryFilters,q:f.q,category:f.category,section:f.section})} className="min-h-11 flex-1 rounded-full border border-[#252525] px-3 text-sm">{t.reset}</button>
          <button type="submit" value="apply" className="min-h-11 flex-1 rounded-full bg-[#252525] px-3 text-sm text-white">{t.applyCount(draftCount)}</button>
        </footer>
      </form>
    </dialog>
    <section id={jewelryResultsAnchor} ref={results} aria-labelledby="jewelry-result-label" tabIndex={-1} className="scroll-mt-24 outline-none">
    <div className="mb-2 flex min-h-8 items-center justify-between gap-3 text-xs text-[#555f5b]">
      <h2 id="jewelry-result-label" className="text-sm font-semibold text-[#242626]">{categoryName||sectionName||t.all}</h2><p aria-live="polite">{t.models}: {matches.length}</p>
      {active.length>0 && <button type="button" className="ml-auto min-h-8 underline underline-offset-4" onClick={()=>set(prev=>({...prev,...cleared}))}>{t.reset}</button>}
    </div>
    {active.length>0 && <div className="mb-3 flex flex-wrap gap-2">{active.map(({key,value})=><button type="button" key={`${key}:${value}`} title={t.reset} onClick={()=>set(prev=>({...prev,[key]:prev[key].filter(v=>v!==value)}))} className="min-h-9 rounded-full border border-neutral-200 bg-neutral-50 px-3 text-xs">{value}{key==="size"?(locale==="ru"?" см":" cm"):""} <span aria-hidden="true">×</span></button>)}</div>}
    {!matches.length && <p className="py-12 text-center">{t.none}</p>}
    <div className={list?"grid gap-2":"grid grid-cols-2 gap-2.5 md:grid-cols-3 md:gap-[18px] xl:grid-cols-4"}>
      {matches.map(({s,hero,from})=><Link href={{pathname:`/jewelry/${s.id}`,query:{...jewelryFilterQuery(f),sku:hero.sku}}} key={s.id} className={`group overflow-hidden rounded-sm border border-[#e8e2da] bg-white transition-colors hover:border-[#9b8b79] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#353b38]${list?" grid grid-cols-[100px_1fr] items-center sm:grid-cols-[140px_1fr]":""}`}>
        <div className={`relative aspect-square overflow-hidden border-[#e5e5e5] bg-white ${list?"border-r":"border-b"}`}>
          <Image fill src={hero.photos[0]} alt={`${s.title[locale]} · ${hero.option[locale]}`} sizes={jewelryCardScale(hero.photos[0])>1.8?"(max-width: 767px) 72vw,(max-width: 1200px) 48vw,420px":"(max-width: 767px) 48vw,(max-width: 1200px) 32vw,300px"} quality={85} style={{scale:jewelryCardScale(hero.photos[0])}} className={`object-contain transition-transform duration-300 motion-safe:group-hover:scale-105${jewelryPhotoTone(hero.photos[0])}`}/>
        </div>
        <div className="px-3 pb-3 pt-2.5 sm:px-4 sm:pb-4 sm:pt-3"><p className="text-[9px] font-medium uppercase tracking-[.14em] text-[#6d6055] sm:text-[10px]">{s.brand}</p><h2 className="mt-1.5 min-h-8 text-xs font-medium leading-4 sm:text-sm">{s.title[locale]}</h2><p className="mt-2 text-sm font-semibold tabular-nums">{from?t.from+" ":""}{accessoryPrice(hero.retailBaseCents,locale,now)}</p></div>
      </Link>)}
    </div>
    </section>
  </main>;
}
