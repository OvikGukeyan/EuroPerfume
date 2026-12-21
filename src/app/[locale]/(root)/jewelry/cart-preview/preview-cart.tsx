"use client";

import Image from "next/image";
import { useState } from "react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/src/shared/components/ui/dialog";
import { ShoppingBag, X } from "lucide-react";
import { jewelryPhotoTone } from "@/src/shared/lib/jewelry-photo-tone";
import { type Locale, type PublicJewelryStyle } from "@/src/shared/lib/jewelry-preview";
import { catalogGrossPrice } from "@/src/shared/lib/day-offer";
import { addPreviewQty, MAX_PREVIEW_QTY, selectedPreviewVariant, setPreviewQty, type PreviewLine } from "./model";

export function PreviewCart({styles,locale,at}:{styles:PublicJewelryStyle[];locale:Locale;at:number}) {
 const first=styles[0];
 const [styleId,setStyleId]=useState(first?.id??"");
 const [sku,setSku]=useState(first?.variants[0]?.sku??"");
 const [qty,setQty]=useState(1);
 const [open,setOpen]=useState(false);
 const [lines,setLines]=useState<PreviewLine[]>([]);
 const [status,setStatus]=useState("");
 const style=styles.find(item=>item.id===styleId);
 const variant=style?selectedPreviewVariant(style.variants,sku):undefined;
 const ru=locale==="ru";
 const t=ru?{
  preview:"Демо · только предпросмотр", heading:"Бижутерия и аксессуары", notice:"Варианты и цены приведены для проверки. Наличие не подтверждено. Заказы и оплату оформить нельзя.",
  model:"Модель",open:"Добавить в корзину",choose:"Выберите вариант",variant:"Вариант",quantity:"Количество",add:"Добавить в демо-корзину",basket:"Демо-корзина",empty:"Добавьте вариант, чтобы проверить корзину.",
  sum:"Сумма товаров в демо",remove:"Удалить",added:"Добавлено в демо-корзину",limit:"Лимит демо: 10 единиц варианта.",
 }:{
  preview:"Demo · Nur Vorschau", heading:"Schmuck & Accessoires", notice:"Varianten und Preise dienen der Vorschau. Bestand nicht bestätigt. Bestellung und Bezahlung sind nicht möglich.",
  model:"Modell",open:"In den Warenkorb",choose:"Variante auswählen",variant:"Variante",quantity:"Menge",add:"In den Demo-Warenkorb",basket:"Demo-Warenkorb",empty:"Wähle eine Variante, um den Warenkorb zu testen.",
  sum:"Demo-Warenwert",remove:"Entfernen",added:"Zum Demo-Warenkorb hinzugefügt",limit:"Demo-Limit: 10 je Variante.",
 };
 const price=(base:number)=>Math.round(catalogGrossPrice(base/100,at)*100);
 const display=(cents:number)=>Intl.NumberFormat(ru?"ru-RU":"de-DE",{style:"currency",currency:"EUR"}).format(cents/100);
 const items=lines.flatMap(line=>{
  const item=styles.find(item=>item.id===line.styleId);
  const option=item?selectedPreviewVariant(item.variants,line.sku):undefined;
  return item&&option?[{line,item,option,cents:price(option.retailBaseCents)*line.qty}]:[];
 });
 const total=items.reduce((sum,item)=>sum+item.cents,0);
 function add(){
  if(!style||!variant)return;
  const existing=lines.find(line=>line.styleId===style.id&&line.sku===variant.sku)?.qty??0;
  setLines(current=>addPreviewQty(current,style.id,style.variants,variant.sku,qty));
  setOpen(false);
  setStatus(existing+qty>MAX_PREVIEW_QTY?t.limit:`${t.added}: ${style.title[locale]} · ${variant.option[locale]}`);
 }
 return <main className="mx-auto max-w-[1150px] px-4 pb-12 pt-8 text-neutral-900 sm:px-8">
  <p className="text-xs font-semibold uppercase tracking-widest text-neutral-600">{t.preview}</p>
  <h1 className="mt-2 text-2xl font-semibold sm:text-3xl">{t.heading}</h1>
  <p className="mt-3 rounded-md border border-stone-300 bg-stone-50 p-4 text-sm leading-6">{t.notice}</p>
  <div className="mt-6 grid gap-6 lg:grid-cols-[1.2fr_1fr]">
   <section className="min-w-0 rounded-lg border border-[#e5e5e5] bg-white p-4 sm:p-5">
    <label className="grid gap-1 text-sm font-semibold">{t.model}
     <select className="min-h-11 rounded border bg-white px-3 font-normal" value={styleId} onChange={e=>{
      const newStyle=styles.find(item=>item.id===e.target.value);
      if(newStyle){setStyleId(newStyle.id);setSku(newStyle.variants[0]?.sku??"");setQty(1);setStatus("");}
     }}>{styles.map(item=><option value={item.id} key={item.id}>{item.brand} · {item.title[locale]}</option>)}</select>
    </label>
    {style&&variant&&<>
     <div className="relative mt-4 aspect-square max-h-[330px] overflow-hidden rounded border bg-white">
      <Image fill src={variant.photos[0]} alt={`${style.title[locale]} · ${variant.option[locale]}`} className={`object-contain${jewelryPhotoTone(variant.photos[0])}`} sizes="(min-width: 1024px) 500px, 100vw"/>
     </div>
     <Dialog open={open} onOpenChange={n=>{setOpen(n);if(n)setQty(1);}}>
      <DialogTrigger asChild><button type="button" className="mt-4 flex min-h-11 w-full items-center justify-center gap-2 rounded bg-neutral-900 px-4 text-sm text-white"><ShoppingBag size={17} aria-hidden/>{t.open}</button></DialogTrigger>
      <DialogContent className="w-[calc(100%-2rem)] max-h-[90dvh] overflow-y-auto rounded-xl sm:max-w-[450px]">
       <DialogHeader className="pr-8 text-left"><DialogTitle>{t.choose}</DialogTitle><DialogDescription>{t.preview}</DialogDescription></DialogHeader>
       <div className="flex items-center gap-4">
        <div className="relative h-20 w-20 shrink-0 overflow-hidden rounded border bg-white"><Image fill src={variant.photos[0]} alt={variant.option[locale]} className={`object-contain${jewelryPhotoTone(variant.photos[0])}`} sizes="80px"/></div>
        <p className="text-sm font-semibold">{style.title[locale]}<span className="block text-xs font-normal text-neutral-600">{variant.option[locale]}</span></p>
       </div>
     <fieldset className="mt-1">
      <legend className="text-sm font-semibold">{t.variant}</legend>
      <div className="mt-2 flex flex-wrap gap-2">{style.variants.map(option=><button type="button" key={option.sku} aria-pressed={option.sku===sku} onClick={()=>{setSku(option.sku);setStatus("");}} className="min-h-11 rounded border px-3 text-sm aria-pressed:border-neutral-800 aria-pressed:bg-neutral-100">{option.option[locale]}</button>)}</div>
     </fieldset>
     <p aria-live="polite" className="mt-3 text-xl font-semibold tabular-nums">{display(price(variant.retailBaseCents))}</p>
     <div className="mt-3 flex flex-wrap items-end gap-3">
      <label className="grid gap-1 text-sm">{t.quantity}<select className="min-h-11 rounded border bg-white px-3" value={qty} onChange={e=>setQty(Number(e.target.value))}>{Array.from({length:MAX_PREVIEW_QTY},(_,i)=><option key={i+1}>{i+1}</option>)}</select></label>
      <button type="button" className="flex min-h-11 items-center gap-2 rounded bg-neutral-900 px-4 text-sm text-white" onClick={add}><ShoppingBag size={17} aria-hidden/>{t.add}</button>
     </div>
      </DialogContent>
     </Dialog>
     <p aria-live="polite" className="mt-3 min-h-5 text-sm text-neutral-700">{status}</p>
    </>}
   </section>
   <aside className="min-w-0 self-start rounded-lg border border-[#e5e5e5] bg-white p-4 sm:p-5">
    <h2 className="flex items-center gap-2 text-lg font-semibold"><ShoppingBag size={19} aria-hidden/>{t.basket}</h2>
    {!items.length&&<p className="mt-3 text-sm text-neutral-600">{t.empty}</p>}
    <ul className="mt-3 divide-y">{items.map(({line,item,option,cents})=><li key={line.styleId+":"+line.sku} className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-start gap-3 py-3 text-sm">
     <div className="relative h-14 w-14 overflow-hidden rounded border bg-white"><Image fill src={option.photos[0]} alt="" sizes="56px" className={`object-contain${jewelryPhotoTone(option.photos[0])}`}/></div>
     <div><p className="font-medium">{item.title[locale]}</p><p className="text-xs text-neutral-600">{option.option[locale]}</p>
      <label className="mt-2 flex flex-wrap items-center gap-1.5 text-xs">{t.quantity}<select aria-label={`${t.quantity}: ${item.title[locale]} · ${option.option[locale]}`} className="min-h-9 rounded border bg-white px-2" value={line.qty} onChange={e=>{const n=Number(e.target.value);setLines(current=>setPreviewQty(current,line.styleId,line.sku,n));}}>{Array.from({length:MAX_PREVIEW_QTY},(_,i)=><option key={i+1}>{i+1}</option>)}</select></label>
     </div>
     <div className="flex flex-col items-end gap-1"><strong className="whitespace-nowrap tabular-nums">{display(cents)}</strong><button type="button" aria-label={`${t.remove}: ${item.title[locale]} · ${option.option[locale]}`} className="grid min-h-9 min-w-9 place-items-center rounded hover:bg-stone-100" onClick={()=>setLines(current=>setPreviewQty(current,line.styleId,line.sku,0))}><X aria-hidden size={17}/></button></div>
    </li>)}</ul>
    <p aria-live="polite" className="mt-3 flex justify-between gap-2 border-t pt-3 font-semibold"><span>{t.sum}</span><span className="whitespace-nowrap tabular-nums">{display(total)}</span></p>
   </aside>
  </div>
 </main>;
}
