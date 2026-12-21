"use client";
import NativeLink from "next/link";
import Image from "next/image";
import React, { FC, Suspense, useEffect, useState } from "react";
import { cn } from "@/src/lib/utils";
import { LanguageSwitcher, MenuDrawerItem, SocialMediaBar } from ".";
import { Sheet, SheetContent, SheetTrigger, SheetTitle, SheetClose } from "../ui/sheet";
import { Button } from "..";
import { Menu, X, Heart } from "lucide-react";
import { useCategories } from "@/src/shared/hooks";
import { useLocale } from "next-intl";
import { Link } from "@/src/i18n/navigation";

import { JewelryDepartmentMenu } from "./jewelry-department-menu";
import { jewelryDepartmentKeys } from "@/src/shared/lib/jewelry-departments";
import type { Category as AccessoryCategory } from "@/src/shared/lib/jewelry-preview";
type Props={className?:string;accessoryCategories?:readonly AccessoryCategory[]};
type Featured={id:number;name:string;brand:string;image:string;price:number;priceBasis?:number};
export const MenuDrawer:FC<Props>=({className,accessoryCategories})=>{
 const {categories}=useCategories();
 const [open,setOpen]=useState(false);
 const [featured,setFeatured]=useState<Featured[]>([]);
 const locale=useLocale() as "ru"|"de";
 useEffect(()=>{
  if(!open)return;
  const controller=new AbortController();
  void fetch("/api/menu-featured",{signal:controller.signal}).then(r=>r.ok?r.json():[]).then((p:Featured[])=>setFeatured(p)).catch(()=>undefined);
  return ()=>controller.abort();
 },[open]);
 return <div className={cn(className,"relative z-20")}>
  <Suspense>
   <Sheet open={open} onOpenChange={setOpen}>
    <SheetTrigger asChild>
     <Button data-storefront-menu-trigger size="icon" variant="ghost" aria-label={locale==="ru"?"Открыть меню":"Menü öffnen"} className="flex flex-col items-center xl:hidden">
      <Menu size={23}/><span className="text-xs">Menü</span>
     </Button>
    </SheetTrigger>
    <SheetContent side="left" className="flex h-[100dvh] w-full max-w-none flex-col gap-0 overflow-hidden border-0 bg-white p-0 text-[#202020] shadow-none sm:w-[620px] sm:max-w-none xl:hidden [&>button]:hidden">
     <header className="relative z-20 grid min-h-[78px] shrink-0 grid-cols-[auto_1fr_auto] items-center gap-1 border-b border-[#ededeb] bg-white px-3 py-3 min-[380px]:grid-cols-[1fr_auto_1fr] sm:min-h-[88px] sm:px-5">
      <Suspense fallback={<div className="h-[50px] w-[94px]" aria-hidden="true"/>}>
       <LanguageSwitcher compact className="justify-self-start"/>
      </Suspense>
      <SheetTitle asChild className="min-w-0 justify-self-center transition-opacity hover:opacity-65"><Link href="/" onClick={()=>setOpen(false)} aria-label={locale==="ru"?"EURO PERFUME — на главную":"EURO PERFUME – zur Startseite"}><Image src="/assets/ep-black-wordmark-spaced.png" width={940} height={88} alt="" className="h-auto w-[120px] max-w-full min-[380px]:w-[150px] sm:w-[170px]" unoptimized/></Link></SheetTitle>
      <SheetClose asChild>
       <button type="button" aria-label={locale==="ru"?"Закрыть меню":"Menü schließen"} className="flex h-11 w-11 items-center justify-center justify-self-end rounded-full bg-white text-[#202020] transition-colors hover:bg-neutral-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-900">
        <X size={24} strokeWidth={1.8} aria-hidden="true"/>
       </button>
      </SheetClose>
     </header>
     <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pb-[max(2rem,env(safe-area-inset-bottom))] pt-2 [-webkit-overflow-scrolling:touch] sm:px-8">
      <div>
      {categories.filter(category=>category.id===1).map(category=><MenuDrawerItem key={category.id} setOpen={setOpen} category={category} locale={locale} featured={featured} showFeatured/>)}
      {accessoryCategories && jewelryDepartmentKeys.map(department=><JewelryDepartmentMenu key={department} department={department} locale={locale} available={accessoryCategories} mode="mobile" onChoose={()=>setOpen(false)}/>)}
      <Link href="/items?category=1&gender=FEMALE" onClick={()=>setOpen(false)} className="flex min-h-16 items-center border-b border-[#e5e5e5] py-5 text-[21px] font-normal">{locale==="ru"?"Женские":"Damen"}</Link>
      <Link href="/items?category=1&gender=MALE" onClick={()=>setOpen(false)} className="flex min-h-16 items-center border-b border-[#e5e5e5] py-5 text-[21px] font-normal">{locale==="ru"?"Мужские":"Herren"}</Link>
      <Link href="/items?category=1&gender=UNISEX" onClick={()=>setOpen(false)} className="flex min-h-16 items-center border-b border-[#e5e5e5] py-5 text-[21px] font-normal">{locale==="ru"?"Унисекс":"Unisex Düfte"}</Link>
      <NativeLink href="/discovery/index.html" prefetch={false} onClick={()=>setOpen(false)} className="flex min-h-16 items-center border-b border-[#e5e5e5] py-5 text-[21px] font-normal">Discovery Box</NativeLink>
      <Link href="/sale" onClick={()=>setOpen(false)} className="flex min-h-16 items-center justify-between border-b border-[#e5e5e5] py-5 text-[21px] font-medium text-[#923a40]" aria-label={locale==="ru"?"SALE — Скидки":"SALE — Reduzierte Artikel"}>
       <span>SALE</span>
      </Link>
      <Link href="/favorites" onClick={()=>setOpen(false)} className="flex min-h-16 items-center gap-3 border-b border-[#e5e5e5] py-5 text-[21px] font-normal"><Heart size={24} strokeWidth={1.7} aria-hidden="true"/>{locale==="ru"?"Избранное":"Favoriten"}</Link>
     </div>
     <footer className="mt-4">
      <p className="text-center text-[13px] text-[#555]">{locale==="ru"?"Мы в социальных сетях":"Folgen Sie uns"}</p>
      <SocialMediaBar className="mx-auto mt-4"/>
     </footer>
     </div>
    </SheetContent>
   </Sheet>
  </Suspense>
 </div>;
};
