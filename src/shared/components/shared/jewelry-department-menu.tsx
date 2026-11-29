"use client";
import Image from "next/image";
import { jewelryCardScale, jewelryPhotoTone } from "@/src/shared/lib/jewelry-photo-tone";
import { ChevronDown } from "lucide-react";
import { MenuDrawerChevron } from "./menu-drawer-chevron";
import { Link } from "@/src/i18n/navigation";
import type { Category, Locale } from "@/src/shared/lib/jewelry-preview";
import { jewelryResultsHref } from "@/src/shared/lib/jewelry-navigation";
import { jewelryCategories } from "@/src/shared/lib/jewelry-catalog-draft";
import { jewelryDepartments, type JewelryDepartment } from "@/src/shared/lib/jewelry-departments";
import { Popover, PopoverContent, PopoverTrigger } from "../ui/popover";
import { useState } from "react";

type Props={department:JewelryDepartment;available:readonly Category[];locale:Locale;currentCategory?:string;currentSection?:string;onChoose?:()=>void};
function DepartmentLinks({department,available,locale,currentCategory,currentSection,onChoose}:Props){
 const {primary,extra,all}=jewelryDepartments[department];
 const categories=[...primary,...extra.filter(k=>available.includes(k))];
 const more=locale==="ru"?"Смотреть всё":"Alle ansehen";
 return <ul className="grid gap-0 text-[14px] text-[#282523]">
  {categories.map(k=><li key={k} className="border-b border-[#eeeae5]">
    {available.includes(k)
      ? <Link href={jewelryResultsHref({category:k})} aria-current={currentCategory===k?"page":undefined} onClick={onChoose} className="flex min-h-11 items-center px-2 underline-offset-4 transition-colors hover:bg-[#f8f5f0] hover:underline aria-[current=page]:bg-[#f8f5f0] aria-[current=page]:font-semibold">{jewelryCategories[k][locale]}</Link>
      : <span className="flex min-h-11 items-center justify-between gap-3 px-2 text-[#625c56]">{jewelryCategories[k][locale]}</span>}
   </li>)}
  <li className="pt-2"><Link href={jewelryResultsHref({section:department})} onClick={onChoose} aria-current={!currentCategory&&currentSection===department?"page":undefined} className="flex min-h-11 items-center justify-between gap-2 border border-[#ded6ca] px-2.5 font-medium text-[#322c26] transition-colors hover:border-[#6c6153] hover:bg-[#f8f5f0]">
    <span>{all[locale]}</span><span className="text-xs font-normal underline underline-offset-4">{more}</span>
  </Link></li>
 </ul>;
}
export function JewelryDepartmentMenu({mode,className,defaultOpen=false,image,...props}:Props&{mode:"desktop"|"mobile"|"catalog";className?:string;defaultOpen?:boolean;image?:string}){
 const [open,setOpen]=useState(defaultOpen);
 const title=jewelryDepartments[props.department].title[props.locale];
 const label=<>{title}<ChevronDown aria-hidden="true" size={mode==="desktop"?15:19} strokeWidth={1.5} className="shrink-0 transition-transform motion-reduce:transition-none group-aria-expanded:rotate-180 group-data-[state=open]:rotate-180"/></>;
 const choose=()=>{setOpen(false);props.onChoose?.()};
 if(mode==="desktop")return <Popover open={open} onOpenChange={setOpen}>
   <PopoverTrigger type="button" className={`group gap-1.5 ${className??""}`}>{label}</PopoverTrigger>
   <PopoverContent align="start" sideOffset={2} className="z-50 w-[min(19rem,calc(100vw-2rem))] rounded-none border-[#e5ded4] bg-white p-4 shadow-lg"><DepartmentLinks {...props} onChoose={choose}/></PopoverContent>
 </Popover>;
 return <details open={open} onToggle={e=>setOpen(e.currentTarget.open)} className={mode==="mobile"?"border-b border-[#e9e8e6]":"self-start overflow-hidden rounded-sm border border-[#e5ded4] bg-white"}>
   <summary className={`group flex cursor-pointer list-none items-center justify-between gap-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] [&::-webkit-details-marker]:hidden [&::marker]:content-[''] ${mode==="mobile"?"min-h-[68px] py-4 text-[22px] font-normal tracking-[-.025em] sm:text-[25px]":"min-h-[104px] bg-[#f7f4ef] px-4 text-[18px] font-medium leading-tight tracking-[-.015em] sm:min-h-[120px] sm:px-6 sm:text-[23px]"}`}>
     <span>{title}</span>
     <span className="flex shrink-0 items-center gap-2.5 sm:gap-4">
       {mode==="catalog"&&image&&<span aria-hidden="true" className="relative size-[86px] overflow-hidden rounded-full border border-[#e4ddd3] bg-white sm:size-[104px]"><Image fill src={image} alt="" sizes="(max-width: 640px) 172px, 208px" quality={85} style={{scale:jewelryCardScale(image)}} className={`object-contain${jewelryPhotoTone(image)}`}/></span>}
       {mode==="mobile"?<MenuDrawerChevron expanded={open}/>:<ChevronDown aria-hidden="true" size={19} strokeWidth={1.5} className={`shrink-0 text-[#625a50] transition-transform motion-reduce:transition-none ${open?"rotate-180":""}`}/>}
     </span>
   </summary>
   <div className={mode==="mobile"?"pb-4 pl-4":"border-t border-[#ece6de] px-3 pb-3 pt-1 sm:px-5 sm:pb-4"}><DepartmentLinks {...props} onChoose={mode==="mobile"?choose:props.onChoose}/></div>
 </details>;
}
