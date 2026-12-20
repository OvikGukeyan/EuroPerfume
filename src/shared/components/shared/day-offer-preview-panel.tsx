"use client";
import {useEffect,useRef,useState} from "react";
import {useLocale} from "next-intl";

function View({src,title,width,height}:{src:string;title:string;width:number;height:number}){
 const host=useRef<HTMLDivElement>(null);
 const [scale,setScale]=useState(0.25);
 useEffect(()=>{
  const element=host.current;
  if(!element)return;
  const update=()=>setScale(Math.min(1,element.clientWidth/width));
  update();
  const observer=typeof ResizeObserver==="undefined"?null:new ResizeObserver(update);
  observer?.observe(element);
  window.addEventListener("resize",update);
  return ()=>{observer?.disconnect();window.removeEventListener("resize",update)};
 },[width]);
 return <div>
  <h3 className="mb-2 text-sm font-medium">{title}</h3>
  <div ref={host} className="overflow-hidden rounded-xl border border-stone-200 bg-stone-100"
   style={{height:Math.ceil(height*scale)+2,maxWidth:width+2}}>
   <iframe src={src} title={title} width={width} height={height} loading="lazy"
    sandbox="allow-same-origin allow-popups allow-popups-to-escape-sandbox"
    className="block max-w-none border-0" style={{width,height,transform:`scale(${scale})`,transformOrigin:"top left"}}/>
  </div>
 </div>;
}

export function DayOfferPreviewPanel({title}:{title:string}){
 const locale=useLocale(), ru=locale==="ru";
 const viewSrc=`/${locale==="de"?"de":"ru"}/day-offer-preview`;
 return <section className="space-y-5 rounded-[24px] border border-[#e5ded6] bg-white p-4 md:p-7" aria-labelledby="saved-week-preview-title">
  <header>
   <h2 id="saved-week-preview-title" className="font-serif text-2xl">{ru?"Предпросмотр сохранённого слайда":"Vorschau der gespeicherten Folie"}</h2>
   <p className="mt-1 text-sm font-semibold">{title}</p>
   <p className="mt-1 text-xs text-stone-600">{ru?"Только для администратора. Это оформление на момент начала акции; покупатели увидят его по расписанию.":"Nur für die Administration. Die Vorschau zeigt die Gestaltung zum Angebotsbeginn; im Shop erscheint sie nach Zeitplan."}</p>
  </header>
  <View src={viewSrc} width={1440} height={820} title={ru?"Компьютер · 1440 px":"Desktop · 1440 px"}/>
  <div className="mx-auto w-full max-w-[392px]"><View src={viewSrc} width={390} height={760} title={ru?"Телефон · 390 px":"Mobil · 390 px"}/></div>
 </section>;
}
