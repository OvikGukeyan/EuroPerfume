"use client";
import React,{useEffect,useState} from "react";
import type {EmailPick} from "./email-templates/editorial-email";

type SearchItem={id:number;name:string;brand?:{name:string};available?:boolean;concentration?:string|null};
export function WelcomeEditorialPicker({initial,ready,ru}:{initial:EmailPick|null;ready:boolean;ru:boolean}){
 const [saved,setSaved]=useState(initial),[query,setQuery]=useState(""),[terms,setTerms]=useState<SearchItem[]>([]);
 const [chosen,setChosen]=useState<SearchItem|null>(null),[busy,setBusy]=useState(false),[notice,setNotice]=useState("");
 const q=query.trim();
 useEffect(()=>{
  if(q.length<2)return;
  const abort=new AbortController();
  const task=setTimeout(async()=>{
   try{
    const r=await fetch("/api/products/search?limit=12&query="+encodeURIComponent(q),{signal:abort.signal,cache:"no-store"});
    const d:unknown=await r.json();if(!r.ok||!Array.isArray(d))throw new Error("SEARCH");
    if(!abort.signal.aborted)setTerms((d as SearchItem[]).filter(p=>p.available&&p.concentration));
   }catch{if(!abort.signal.aborted)setNotice(ru?"Не удалось найти ароматы.":"Die Duftsuche ist gerade nicht verfügbar.");}
  },250);
  return()=>{clearTimeout(task);abort.abort();};
 },[q,ru]);
 const save=async(productId:number|null)=>{
  setBusy(true);setNotice("");
  try{
   const r=await fetch("/api/admin/welcome-editorial",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({productId})});
   const d=await r.json();
   if(!r.ok){setNotice(d.error==="PRODUCT_NOT_ELIGIBLE"
    ?(ru?"Выбери доступный аромат с фото.":"Wähle einen verfügbaren Duft mit Bild.")
    :(ru?"Не удалось сохранить. Письма не отправлены.":"Nicht gespeichert. Es wurde keine E-Mail versendet."));return;}
   setSaved(d.pick);setChosen(null);setQuery("");setTerms([]);
   setNotice(ru?"Сохранено. Используется в новых приветственных письмах.":"Gespeichert. Gilt für neue Willkommens-E-Mails.");
  }catch{setNotice(ru?"Не удалось сохранить.":"Nicht gespeichert.");}
  finally{setBusy(false);}
 };
 return <section className="mb-6 rounded-lg border p-4" aria-labelledby="welcome-editorial-heading">
  <h2 id="welcome-editorial-heading" className="font-medium">{ru?"Аромат в приветственном письме":"Duft in der Willkommens-E-Mail"}</h2>
  <p className="mt-1 text-sm text-neutral-600">{ru?"Это только рекомендация в письме Vercel. Сохранение не отправляет письма и не меняет скидку.":"Nur eine Empfehlung in Vercel. Speichern versendet keine E-Mail und ändert keinen Rabatt."}</p>
  {saved?<div className="my-3 flex max-w-xs items-center gap-3 rounded-lg bg-[#202123] p-3 text-white">
   {/* eslint-disable-next-line @next/next/no-img-element */}
   <img src={saved.image} alt={saved.alt} width={50} height={60} className="h-[60px] w-[50px] rounded bg-white object-contain" />
   <div><p className="text-xs text-[#e2c29b]">{ru?"Сейчас в письме":"Derzeit in der E-Mail"}</p><p>{saved.title}</p></div>
  </div>:<p className="my-3 text-sm text-neutral-600">{ru?"Дополнительный аромат не выбран.":"Kein zusätzlicher Duft gewählt."}</p>}
  {ready?<div className="grid gap-2 sm:max-w-xl">
   <label className="grid gap-1 text-sm">{ru?"Найти аромат":"Duft suchen"}
    <input value={query} onChange={e=>{setQuery(e.target.value);setChosen(null);setTerms([]);setNotice("");}} maxLength={70} className="h-11 rounded-md border px-3" />
   </label>
   {terms.length>0&&<div role="group" aria-label={ru?"Найденные ароматы":"Gefundene Düfte"} className="max-h-52 overflow-auto rounded-md border">
    {terms.map(p=><button type="button" key={p.id} aria-pressed={chosen?.id===p.id} onClick={()=>setChosen(p)} className="block min-h-10 w-full border-b px-3 text-left text-sm aria-pressed:bg-neutral-200">{p.brand?.name} · {p.name} <span className="text-neutral-500">#{p.id}</span></button>)}
   </div>}
   <div className="flex flex-wrap gap-2">
    <button type="button" disabled={!chosen||busy} onClick={()=>{if(chosen)void save(chosen.id)}} className="min-h-11 rounded-md bg-neutral-900 px-4 text-sm text-white disabled:opacity-50">{ru?"Сохранить аромат":"Duft speichern"}</button>
    <button type="button" disabled={!saved||busy} onClick={()=>void save(null)} className="min-h-11 rounded-md border px-4 text-sm disabled:opacity-50">{ru?"Убрать рекомендацию":"Empfehlung entfernen"}</button>
   </div>
  </div>:<p className="text-sm text-neutral-600">{ru?"Настройка временно недоступна.":"Die Einstellung ist vorübergehend nicht verfügbar."}</p>}
  {notice&&<p role="status" className="mt-2 text-sm">{notice}</p>}
 </section>;
}
