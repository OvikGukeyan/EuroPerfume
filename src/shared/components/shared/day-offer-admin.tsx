"use client";
import { useId, useMemo, useRef, useState } from "react";
import { Search, X, Check, ChevronDown } from "lucide-react";
import {DayOfferPreviewPanel} from "./day-offer-preview-panel";
import {WeeklyLuxuryArtwork} from "@/src/shared/components/shared/weekly-luxury-artwork";
import { saveDayOffer, cancelDayOffer } from "@/src/app/day-offer-actions";

type Option={id:number;name:string;brand:string;image:string;regular:number;sale:number;allowed:boolean};
type Scheduled={id:number;brand:string;name:string;startLabel:string;endLabel:string}|null;
type Week={startLabel:string;endLabel:string};
const euro=(v:number)=>new Intl.NumberFormat("de-DE",{style:"currency",currency:"EUR"}).format(v);

const normalizeSearch=(value:string)=>value.normalize("NFKD").replace(/[\u0300-\u036f]/g,"").toLocaleLowerCase().trim();
export function PerfumeSearch({products,value,onChange,otherId}:{products:Option[];value:number;onChange:(id:number)=>void;otherId?:number}){
 const [query,setQuery]=useState("");
 const [open,setOpen]=useState(false);
 const [activeIndex,setActiveIndex]=useState(0);
 const inputRef=useRef<HTMLInputElement>(null);
 const inputId=useId();
 const resultsId=useId();
 const selected=products.find(p=>p.id===value);
 const filtered=useMemo(()=>{
  const tokens=normalizeSearch(query).split(/\s+/).filter(Boolean);
  return products.filter(p=>tokens.every(token=>normalizeSearch(p.brand+" "+p.name).includes(token))).slice(0,40);
 },[products,query]);
 const available=filtered.filter(p=>p.allowed&&p.id!==otherId);
 const choose=(id:number)=>{onChange(id);setQuery("");setOpen(false);setActiveIndex(0);};
 function onKeyDown(e:React.KeyboardEvent<HTMLInputElement>){
  if(e.key==="Escape"){setOpen(false);return;}
  if(e.key==="ArrowDown"){e.preventDefault();setOpen(true);setActiveIndex(i=>Math.min(available.length-1,i+1));}
  if(e.key==="ArrowUp"){e.preventDefault();setActiveIndex(i=>Math.max(0,i-1));}
  if(e.key==="Enter"&&open&&available[activeIndex]){e.preventDefault();choose(available[activeIndex].id);}
 }
 return <div className="relative">
  <label htmlFor={inputId} className="mb-2 block text-sm font-semibold">Найти аромат по бренду или названию</label>
  <input type="hidden" name="productId" value={value||""}/>
  <div className="flex min-h-12 items-center gap-2 rounded-xl border border-stone-300 bg-white px-3 focus-within:border-[#8f7a6c] focus-within:ring-2 focus-within:ring-[#e6ded8]">
   <Search size={18} className="shrink-0 text-[#85766c]"/>
   <input ref={inputRef} id={inputId} type="search" autoComplete="off"
    value={query} onChange={e=>{setQuery(e.target.value);setOpen(true);setActiveIndex(0)}}
    onFocus={()=>setOpen(true)} onKeyDown={onKeyDown}
    placeholder={selected&&!open?`${selected.brand} · ${selected.name}`:"Например: Initio Addictive"}
    aria-label="Поиск аромата" aria-expanded={open} aria-controls={resultsId}
    className="min-w-0 flex-1 bg-transparent py-3 text-sm outline-none placeholder:text-stone-500"/>
   {query&&<button type="button" aria-label="Очистить поиск" onClick={()=>{setQuery("");inputRef.current?.focus()}}><X size={16}/></button>}
   <button type="button" aria-label={open?"Скрыть варианты":"Показать варианты"} onClick={()=>setOpen(v=>!v)}><ChevronDown size={17} className="text-stone-500"/></button>
  </div>
  {selected&&<div className="mt-2 flex items-center gap-2 rounded-lg bg-[#f5f1ed] px-3 py-2 text-xs">
   <Check size={15} className="text-[#5a6c55]"/><span className="min-w-0 flex-1 truncate"><strong>{selected.brand}</strong> · {selected.name}</span>
   <button type="button" aria-label="Снять выбор" onClick={()=>{onChange(0);setQuery("");setOpen(true);inputRef.current?.focus()}} className="text-stone-600 underline">Сменить</button>
  </div>}
  {open&&<div id={resultsId} role="listbox" aria-label="Найденные ароматы"
   className="absolute inset-x-0 top-[calc(100%-3px)] z-30 max-h-72 overflow-y-auto rounded-xl border border-[#ddd3cb] bg-white p-1 shadow-xl">
   <div className="border-b px-3 py-2 text-[11px] text-stone-500">{filtered.length===40?"Показаны первые 40 результатов — уточните запрос":`Найдено: ${filtered.length}`}</div>
   {filtered.length===0&&<p className="p-4 text-sm text-stone-600">Ничего не найдено. Попробуй бренд или часть названия.</p>}
   {filtered.map(p=>{
    const disabled=!p.allowed||p.id===otherId;
    return <button key={p.id} type="button" role="option" aria-selected={p.id===value} disabled={disabled}
     onClick={()=>choose(p.id)} onMouseEnter={()=>setActiveIndex(Math.max(0,available.findIndex(x=>x.id===p.id)))}
     className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm hover:bg-[#f4efeb] focus:bg-[#f4efeb] disabled:cursor-not-allowed disabled:opacity-40 ${p.id===value?"bg-[#f7f4f1]":""}`}>
     {p.image?<img src={p.image} alt="" loading="lazy" className="h-11 w-11 shrink-0 rounded-md bg-[#f7f5f3] object-contain"/>:<span className="h-11 w-11 shrink-0 rounded-md bg-[#f2eeea]"/>}
     <span className="min-w-0 flex-1"><strong className="block truncate text-xs">{p.brand}</strong><span className="block truncate text-xs">{p.name}</span>
      {disabled&&<span className="block text-[10px] text-stone-500">{!p.allowed?"Уже действует другая скидка":"Выбран на другой неделе"}</span>}</span>
     {p.id===value&&<Check size={16} className="text-[#5a6c55]"/>}
    </button>;
   })}
  </div>}
 </div>;
}

function WeekEditor({slot,products,entry,otherId,week}:{
 slot:"current"|"next";products:Option[];entry:Scheduled;otherId?:number;week:Week;
}){
 const [selectedId,setSelectedId]=useState(entry?.id||(slot==="current"?products.find(p=>p.name.trim().toLowerCase()==="addictive vibration")?.id:undefined)||0);
 const selected=useMemo(()=>products.find(p=>p.id===selectedId)||null,[products,selectedId]);
 const unavailable=Boolean(selected && (!selected.allowed || selected.id===otherId));
 const current=slot==="current";
 return <section className="grid gap-5 rounded-[24px] border border-[#e5ded6] bg-white p-4 md:grid-cols-[1fr_.9fr] md:p-7">
  <div className="space-y-4">
   <div>
    <span className={`inline-flex rounded-full px-3 py-1 text-xs font-semibold ${current?"bg-[#282825] text-white":"bg-[#eee6dc] text-[#54473b]"}`}>{current?"Текущая неделя":"Следующая неделя"}</span>
    <h2 className="mt-3 font-serif text-2xl">{week.startLabel} — {week.endLabel}</h2>
    <p className="mt-1 text-xs leading-relaxed text-stone-600">{current?"Скидка начинается сразу после сохранения и действует до понедельника 00:00.":"Аромат можно назначить заранее: скидка и слайд включатся в понедельник в 00:00, без дополнительных действий."}</p>
   </div>
   {entry&&<div className="rounded-xl bg-emerald-50 px-4 py-3">
    <p className="text-xs font-semibold text-emerald-800">{current?"АКТИВЕН":"ЗАПЛАНИРОВАН"}</p>
    <p className="mt-1 text-sm font-semibold">{entry.brand} · {entry.name}</p>
    <p className="mt-1 text-xs text-stone-600">{entry.startLabel} — {entry.endLabel}</p>
    <form action={cancelDayOffer} className="mt-2"><input type="hidden" name="productId" value={entry.id}/><button type="submit" className="text-xs font-semibold underline underline-offset-4">Отменить {current?"текущую":"запланированную"} акцию</button></form>
   </div>}
   <form action={saveDayOffer} className="space-y-4">
    <input type="hidden" name="slot" value={slot}/>
    <PerfumeSearch products={products} value={selectedId} onChange={setSelectedId} otherId={otherId}/>
    <label className="flex items-start gap-3 text-xs leading-relaxed text-stone-700">
     <input type="checkbox" required name="referenceConfirmed" className="mt-1 h-4 w-4 shrink-0 accent-[#292825]"/>
     <span>Подтверждаю проверку низшей цены за предыдущие 30 дней (§ 11 PAngV) и корректность цен до скидки.</span>
    </label>
    <button type="submit" disabled={!selected||unavailable} className="w-full rounded-full bg-[#292825] px-5 py-3.5 text-sm font-semibold text-white transition hover:bg-[#554a3f] disabled:opacity-40">
      {entry?"Заменить аромат":"Сохранить аромат"} {current?"этой недели":"следующей недели"}
    </button>
   </form>
  </div>
  <aside className="min-w-0 overflow-hidden rounded-[20px] border border-[#e2d7cd] bg-[#382a24]" aria-label="Предпросмотр слайда">
    <WeeklyLuxuryArtwork
     preview ru name={selected?.name||"Выбери аромат"}
     brand={selected?.brand||"EURO PERFUME"} image={selected?.image||""} productId={selected?.id||0}
     salePrice={selected?.sale||0} regularPrice={selected?.regular||0} volume={5} exactTen={Boolean(selected && Math.round(selected.regular*100)*9===Math.round(selected.sale*100)*10)}/>
  </aside>
 </section>;
}
export function DayOfferAdmin({products,current,next,currentWeek,nextWeek}:{
 products:Option[];current:Scheduled;next:Scheduled;currentWeek:Week;nextWeek:Week;
}){
 return <main className="mx-auto max-w-6xl space-y-6 px-4 py-7 md:px-8">
  <header>
   <p className="text-xs font-semibold uppercase tracking-[.2em] text-[#9d8a7b]">EURO PERFUME · ADMIN</p>
   <h1 className="mt-2 font-serif text-3xl text-[#282622] md:text-4xl">Аромат недели</h1>
   <p className="mt-2 max-w-3xl text-sm leading-relaxed text-stone-600">Назначай аромат на эту и следующую неделю. С наступлением понедельника в 00:00 по Германии скидка предыдущего аромата выключится, а запланированный аромат появится на главной и получит скидку 10% до округления цены с НДС в карточке и корзине. Новые баннеры загружать не нужно.</p>
  </header>
  <WeekEditor slot="current" products={products} entry={current} otherId={next?.id} week={currentWeek}/>
  <WeekEditor slot="next" products={products} entry={next} otherId={current?.id} week={nextWeek}/>
  {next&&<DayOfferPreviewPanel title={`${next.brand} · ${next.name}`}/>}
  <p className="text-xs leading-relaxed text-stone-600">Если на следующую неделю ничего не назначено, после окончания текущей акции слайд исчезнет до выбора нового аромата. Скидки не суммируются. Полные флаконы не участвуют: акция действует на отливанты выбранного аромата.</p>
 </main>;
}
