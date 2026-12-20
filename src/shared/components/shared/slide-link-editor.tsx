"use client";
import {useEffect,useState} from "react";
import {useLocale} from "next-intl";
import {useRouter} from "@/src/i18n/navigation";
import {normalizeSlideLink} from "@/src/shared/lib/admin-slide-link";
import {saveSlideLink} from "@/src/app/slide-links-actions";

export function SlideLinkEditor({target,href,suggested}:{target:number|"ubuntu"|"brand-reel";href:string;suggested?:string}){
  const ru=useLocale()==="ru";
  const router=useRouter();
  const [value,setValue]=useState(href);
  const [ready,setReady]=useState(false);
  const [busy,setBusy]=useState(false);
  const [message,setMessage]=useState("");
  useEffect(()=>setReady(true),[]);
  useEffect(()=>setValue(href),[href]);
  return <form className="space-y-2" onPointerDown={event=>event.stopPropagation()} onSubmit={async(event)=>{
    event.preventDefault();
    if(!ready||busy) return;
    if(!(typeof target==="string" && !value.trim()) && !normalizeSlideLink(value)){
      setMessage(ru?"Укажите внутреннюю ссылку магазина, например /product/713.":"Bitte einen internen Shop-Link wie /product/713 eingeben.");return;
    }
    setBusy(true);
    try{
      const result=await saveSlideLink(target,value);
      if(!result.ok) throw new Error();
      setMessage(ru?"Ссылка сохранена.":"Link gespeichert.");
      router.refresh();
    }catch{setMessage(ru?"Не удалось сохранить ссылку.":"Link konnte nicht gespeichert werden.");}
    finally{setBusy(false);}
  }}>
    <label className="flex flex-col gap-1 text-sm">{ru?"Ссылка слайда":"Link der Folie"}
      <input type="text" value={value} onChange={event=>{setValue(event.target.value);setMessage("");}}
        placeholder="/product/713" className="w-full rounded border px-3 py-2" maxLength={1500}/>
    </label>
    {suggested && !value && <button type="button" disabled={!ready||busy} className="mr-3 underline text-sm disabled:opacity-50" onClick={()=>setValue(suggested)}>{ru?"Подставить карточку Atkinsons":"Atkinsons-Produktlink einsetzen"}</button>}
    <button type="submit" className="rounded border px-3 py-2 text-sm disabled:opacity-50" disabled={!ready||busy||value.trim()===href}>
      {ru?"Сохранить ссылку":"Link speichern"}
    </button>
    {message && <p role="status" className="text-sm">{message}</p>}
  </form>;
}
