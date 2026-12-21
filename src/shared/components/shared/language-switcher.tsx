"use client";
import { usePathname, useRouter } from "@/src/i18n/navigation";
import { useLocale } from "next-intl";
import { FC, useState, useTransition } from "react";
import { cn } from "../../lib/utils";
import { useSearchParams } from "next/navigation";
interface Props {className?:string; transparent?:boolean; compact?:boolean}
export const LanguageSwitcher:FC<Props>=({className,transparent=false,compact=false})=>{
 const router=useRouter(),pathname=usePathname(),params=useSearchParams();
 const locale=useLocale();
 const [waiting,startTransition]=useTransition();
 const [target,setTarget]=useState<"ru"|"de"|null>(null);
 const pending=compact && waiting && target && target!==locale ? target : null;
 const changeLanguage=(newLocale:"ru"|"de")=>{
  if(newLocale===locale || pending)return;
  const query=params.toString();
  const href=pathname+(query?"?"+query:"");
  if(!compact){
   router.push(href,{locale:newLocale});
   return;
  }
  setTarget(newLocale);
  const sameLocation=href+window.location.hash;
  startTransition(()=>router.push(sameLocation,{locale:newLocale,scroll:false}));
 };
 return <><div role="group" aria-busy={pending?true:undefined} aria-label={locale==="ru"?"Язык сайта":"Seitensprache"} className={cn("inline-flex items-center rounded-full",compact?"gap-0 p-0.5":"gap-1 p-1",transparent?"border border-transparent bg-transparent":"border border-[#e5e5e5] bg-[#f7f7f7]",className)}>
  {(["ru","de"] as const).map(lang=><button key={lang} type="button" onClick={()=>changeLanguage(lang)} aria-pressed={locale===lang} aria-disabled={pending?true:undefined} data-locale-pending={pending===lang||undefined} className={cn("relative rounded-full font-semibold tracking-wide transition",compact?"h-11 w-11 text-[11px]":"min-w-12 px-3 py-2 text-[12px]",locale===lang?"bg-[#252525] text-white":transparent?"text-[#303f3b] hover:bg-black/5":"text-[#656565] hover:bg-white",pending===lang&&"bg-[#e9e1d7] text-[#3d3027] ring-1 ring-inset ring-[#8e7560]")}>{lang.toUpperCase()}{pending===lang&&<span className="absolute bottom-1 left-1/2 h-0.5 w-3 -translate-x-1/2 rounded bg-[#6f503e]" aria-hidden="true"/>}</button>)}
 </div>
  {compact&&<span className="sr-only" role="status">{pending?(locale==="ru"?"Загружаем язык: ":"Sprache wird geladen: ")+pending.toUpperCase():""}</span>}
 </>;
};
