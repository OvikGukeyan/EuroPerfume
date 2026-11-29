"use client";
import { ChevronDown } from "lucide-react";
import { Link } from "@/src/i18n/navigation";
import type { Category, Locale } from "@/src/shared/lib/jewelry-preview";
import { jewelryCategories } from "@/src/shared/lib/jewelry-catalog-draft";
import { jewelryDepartments, type JewelryDepartment } from "@/src/shared/lib/jewelry-departments";
import { Popover, PopoverContent, PopoverTrigger } from "../ui/popover";
import { useState } from "react";

type Props={department:JewelryDepartment;available:readonly Category[];locale:Locale;currentCategory?:string;currentSection?:string;onChoose?:()=>void};
function DepartmentLinks({department,available,locale,currentCategory,currentSection,onChoose}:Props){
 const {primary,extra,all}=jewelryDepartments[department];
 const categories=[...primary,...extra.filter(k=>available.includes(k))];
 const more=locale==="ru"?"Смотреть всё":"Alle ansehen";
 const soon=locale==="ru"?"Скоро":"Demnächst";
 return <ul className="grid gap-0 text-[14px]">
  {categories.map(k=><li key={k} className="border-b border-neutral-100">
    {available.includes(k)
      ? <Link href={{pathname:"/jewelry",query:{category:k}}} aria-current={currentCategory===k?"page":undefined} onClick={onChoose} className="flex min-h-11 items-center px-1 underline-offset-4 hover:underline aria-[current=page]:font-semibold">{jewelryCategories[k][locale]}</Link>
      : <span className="flex min-h-11 items-center justify-between gap-3 px-1 text-neutral-500">{jewelryCategories[k][locale]}<small className="text-[11px]">{soon}</small></span>}
   </li>)}
  <li className="pt-2"><Link href={{pathname:"/jewelry",query:{section:department}}} onClick={onChoose} aria-current={!currentCategory&&currentSection===department?"page":undefined} className="flex min-h-11 items-center justify-between gap-2 px-1 font-medium underline underline-offset-4">
    <span>{all[locale]}</span><span className="text-xs font-normal">{more}</span>
  </Link></li>
 </ul>;
}
export function JewelryDepartmentMenu({mode,className,defaultOpen=false,...props}:Props&{mode:"desktop"|"mobile"|"catalog";className?:string;defaultOpen?:boolean}){
 const [open,setOpen]=useState(defaultOpen);
 const title=jewelryDepartments[props.department].title[props.locale];
 const label=<>{title}<ChevronDown aria-hidden="true" size={mode==="desktop"?15:19} strokeWidth={1.5} className="shrink-0 transition-transform motion-reduce:transition-none group-aria-expanded:rotate-180 group-data-[state=open]:rotate-180"/></>;
 const choose=()=>{setOpen(false);props.onChoose?.()};
 if(mode==="desktop")return <Popover open={open} onOpenChange={setOpen}>
   <PopoverTrigger type="button" className={`group gap-1.5 ${className??""}`}>{label}</PopoverTrigger>
   <PopoverContent align="start" sideOffset={2} className="z-50 w-72 rounded-none border-neutral-200 bg-white px-5 py-3 shadow-lg"><DepartmentLinks {...props} onChoose={choose}/></PopoverContent>
 </Popover>;
 return <details open={open} onToggle={e=>setOpen(e.currentTarget.open)} className={mode==="mobile"?"border-b border-[#e9e8e6]":"border-b border-neutral-200"}>
   <summary className={`group flex cursor-pointer list-none items-center justify-between gap-3 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 [&::-webkit-details-marker]:hidden [&::marker]:content-[''] ${mode==="mobile"?"min-h-[68px] py-4 text-[22px] font-normal tracking-[-.025em] sm:text-[25px]":"min-h-12 px-1 text-[15px] font-medium"}`}><span>{title}</span><ChevronDown aria-hidden="true" size={19} strokeWidth={1.5} className={`shrink-0 transition-transform motion-reduce:transition-none ${open?"rotate-180":""}`}/></summary>
   <div className={mode==="mobile"?"pb-4 pl-4":"pb-2 pl-2"}><DepartmentLinks {...props} onChoose={mode==="mobile"?choose:props.onChoose}/></div>
 </details>;
}
