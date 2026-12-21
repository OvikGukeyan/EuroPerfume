"use client";

import Link from "next/link";
import {useEffect, useRef, useState} from "react";
import {Dialog, DialogContent, DialogDescription, DialogTitle} from "@/src/shared/components/ui/dialog";
import {AuthModal} from "@/src/shared/components/shared/modals/auth-modal/auth-modal";
import "./jardin-hero.css";

type Reply = 
 | {status:"awarded"; percent:5|10|15; delivery:"sent"|"queued"}
 | {status:"held"; percent:5|10|15;expiresAt:string}
 | {status:"sign-in"|"verify-email"|"sold-out"|"unavailable"|"limited"|"expired"};
type Stage = Reply | {status:"loading"};
const photos = ["specimen-a.webp", "specimen-c.webp", "copper.png"];
const fleet = Array.from({length:20}, (_,id)=>({
 id, photo:photos[id%3], front:id%3!==2, far:id%5===3,
 size:(id%5===1?116:id%5===3?49:71)+(id*13)%31,
 pace:.063+(id*9%26)/750, phase:id*.61803398875%1,
 direction:id%4===0?-1:1, lane:.16+((id*5)%17)/17*.64,
 warp:((id*37)%101)/59-.85,
}));
function replyShape(value:unknown):Reply {
 if (!value || typeof value!=="object") return {status:"unavailable"};
 const v=value as Record<string,unknown>;
 if(v.status==="awarded" && (v.percent===5 || v.percent===10 || v.percent===15)
  && (v.delivery==="sent" || v.delivery==="queued")) return {status:"awarded",percent:v.percent,delivery:v.delivery};
 if(v.status==="held" && (v.percent===5 || v.percent===10 || v.percent===15)
  && typeof v.expiresAt==="string" && Number.isFinite(Date.parse(v.expiresAt)))return {status:"held",percent:v.percent,expiresAt:v.expiresAt};
 if(v.status==="sign-in"||v.status==="verify-email"||v.status==="sold-out"||v.status==="expired"||v.status==="limited") return {status:v.status};
 return {status:"unavailable"};
}
export function JardinHero({active,ru,onInteract}: {active:boolean;ru:boolean;onInteract:()=>void}) {
 const scene=useRef<HTMLDivElement>(null);
 const nodes=useRef<Array<HTMLButtonElement|null>>([]);
 const busy=useRef(false);
 const requestVersion=useRef(0);
 const [pause,setPause]=useState(false),[auth,setAuth]=useState(false),[modal,setModal]=useState<Stage|null>(null);
 useEffect(()=>{
  if(!active||!scene.current)return;
  let id=0,clock=0,prior=0;
  let width=scene.current.clientWidth,height=scene.current.clientHeight;
  const motion=window.matchMedia("(prefers-reduced-motion: reduce)");
  const observer=typeof ResizeObserver==="undefined"?null:new ResizeObserver(([entry])=>{
   width=entry.contentRect.width;height=entry.contentRect.height;
  });
  observer?.observe(scene.current);
  function frame(time:number) {
   if(!pause&&!modal&&!auth&&!document.hidden)clock+=Math.min(50,time-(prior||time))/1000;
   prior=time;
   const wave=Math.sin(clock*.7);
   for(const f of fleet){
    const node=nodes.current[f.id];
    if(!node)continue;
    const u=(clock*f.pace+f.phase)%1, a=u*Math.PI*2;
    const focus=node===document.activeElement&&node.matches(":focus-visible");
    const still=motion.matches||focus;
    const x=still?((f.id%4+.52)/4.2)*width:(f.direction===1?u:1-u)*(width+255)-128;
    const y=still?((Math.floor(f.id/4)+.95)/6.7)*height:
     height*(f.lane+.125*Math.sin(a*(1+(f.id%3)*.35)+f.warp*4)+.03*wave)+Math.sin(a*7+f.warp)*11;
    const heading=still?f.warp*16:(f.direction===1?70:-70)+f.direction*(33*Math.cos(a*1.72+f.warp*3)+9*Math.sin(a*6));
    node.style.transform=`translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0) translate(-50%,-50%) rotate(${heading.toFixed(1)}deg) scale(${(1+.22*Math.sin(a*2+f.warp)).toFixed(3)})`;
    node.style.opacity=f.far?".64":"1";
   }
   id=requestAnimationFrame(frame);
  }
  id=requestAnimationFrame(frame);
  return ()=>{cancelAnimationFrame(id);observer?.disconnect()};
 },[active,pause,modal,auth]);
 function dismissClaim() {
  requestVersion.current++;
  setModal(null);
 }
 async function claim(showLogin=true) {
  if(busy.current || !active)return;
  onInteract();
  busy.current=true;
  const version=++requestVersion.current;
  if(showLogin)setModal({status:"loading"});
  try{
   const response=await fetch("/api/jardin-campaign",{method:"POST",cache:"no-store",credentials:"same-origin",referrerPolicy:"same-origin",body:"{}",headers:{Accept:"application/json","Content-Type":"application/json","x-jardin-locale":ru?"ru":"de"}});
   const result=replyShape(await response.json().catch(()=>null));
   if(requestVersion.current!==version)return;
   if(result.status==="sign-in"){
    setModal(null);
    if(showLogin)setAuth(true);
   }else setModal(result);
  }catch{if(showLogin&&requestVersion.current===version)setModal({status:"unavailable"});}
  finally{busy.current=false;}
 }
 let title=ru?"Сад ароматов":"Jardin des Parfums",description="";
 if(modal?.status==="held"){
  title=ru?`Ваша скидка: ${modal.percent}%`:`Dein Rabatt: ${modal.percent} %`;
  const expiry=new Intl.DateTimeFormat(ru?"ru-RU":"de-DE",{hour:"2-digit",minute:"2-digit",timeZone:"Europe/Berlin"}).format(Date.parse(modal.expiresAt));
  description=ru?`Скидка зарезервирована до ${expiry} по Берлину. Войдите или создайте аккаунт и подтвердите почту до этого времени. Промокод придёт отдельным письмом.`:
   `Dein Rabatt ist bis ${expiry} Uhr (Berliner Zeit) reserviert. Melde dich an oder erstelle ein Konto und bestätige deine E-Mail bis dahin. Deinen Code erhältst du separat per E-Mail.`;
 }else if(modal?.status==="awarded") {
  title=ru?`Ваша скидка ${modal.percent}%`:`Dein Rabatt: ${modal.percent} %`;
  description=modal.delivery==="sent"?(ru?"Промокод отправлен на подтверждённый email.":"Dein Rabattcode wurde an deine bestätigte E-Mail-Adresse gesendet."):
   (ru?"Готовим письмо с вашим промокодом.":"Die E-Mail mit deinem Rabattcode wird vorbereitet.");
 }else if(modal?.status==="verify-email"){
  description=ru?"Подтвердите email по ссылке из письма EURO PERFUME. Подписка на новости необязательна.":"Bestätige deine E-Mail-Adresse über den Link von EURO PERFUME. Der Newsletter ist freiwillig.";
 }else if(modal?.status==="sold-out"){
  description=ru?"Все 65 промокодов уже распределены.":"Alle 65 Rabattcodes wurden bereits vergeben.";
 }else if(modal?.status==="limited"){
  description=ru?"Сейчас часть скидок зарезервирована. Попробуйте чуть позже или войдите в свой аккаунт.":"Ein Teil der Rabatte ist gerade reserviert. Versuch es etwas später oder melde dich in deinem Konto an.";
 }else if(modal?.status==="expired"){
  description=ru?"Время резерва истекло или скидка уже закреплена за аккаунтом. Если вы подтвердили почту вовремя, проверьте письмо с промокодом.":"Die Reservierung ist abgelaufen oder dein Rabatt wurde bereits einem Konto zugeordnet. Wenn du deine E-Mail rechtzeitig bestätigt hast, prüfe dein Postfach.";
 }else if(modal?.status==="loading"){
  description=ru?"Проверяем ваш результат…":"Dein Ergebnis wird geprüft …";
 }else description=ru?"Не удалось проверить результат. Попробуйте ещё раз.":"Dein Ergebnis konnte nicht geprüft werden. Bitte versuche es erneut.";
 return <>
 <section aria-label={ru?"Сад ароматов":"Jardin des Parfums"} className="jardin-hero" data-paused={!active||pause||!!modal||auth} inert={!active}>
  <div ref={scene} className="jardin-field">
   {fleet.map(f=><button key={f.id} type="button" className={`jardin-fly ${f.front?"jardin-fly--front":""} ${f.far?"jardin-fly--far":""}`}
    ref={el=>{nodes.current[f.id]=el}} disabled={f.far} tabIndex={active&&!f.far?0:-1} aria-hidden={f.far||undefined}
    style={{"--wing-size":`${f.size}px`,"--wing-beat":`${130+f.id*17%102}ms`,"--wing-shift":`${-f.id*23}ms`} as React.CSSProperties}
    aria-label={ru?`Поймать бабочку ${f.id+1}`:`Schmetterling ${f.id+1} fangen`}
    onClick={()=>void claim()}><span>{Array.from({length:f.front?2:1},(_,i)=><img key={i} src={`/jardin/${f.photo}`} width={160} height={160} loading={active?"eager":"lazy"} draggable={false} alt="" />)}</span></button>)}
  </div>
  <div className="jardin-copy"><h2>Jardin des Parfums</h2><p>{ru?"Поймайте бабочку и получите скидку до 15%.":"Fang deinen Schmetterling und entdecke bis zu 15 % Rabatt."}</p>
  </div>
  <button type="button" className="jardin-keyboard-pause" aria-pressed={pause} onClick={()=>setPause(!pause)}>
   {pause?(ru?"Возобновить полёт":"Flug fortsetzen"):(ru?"Приостановить полёт":"Flug pausieren")}
  </button>
 </section>
 <Dialog open={!!modal} onOpenChange={open=>{if(!open)dismissClaim()}}>
  <DialogContent className="jardin-reveal max-w-[420px] rounded-xl bg-[#233729] p-7 text-white">
   {modal?.status==="held"&&<>
    <img className="jardin-reveal-butterfly" src="/jardin/specimen-a.webp" alt="" width={100} height={72}/>
    <p className="jardin-reveal-kicker">EURO PERFUME · JARDIN DES PARFUMS</p>
   </>}
   <DialogTitle className={modal?.status==="held"?"jardin-reveal-title":"text-xl"}>{title}</DialogTitle>
   <DialogDescription className="text-[#f6eedb]">{description}</DialogDescription>
   {modal?.status==="held"&&<>
    <button type="button" className="jardin-reveal-cta" onClick={()=>{setModal(null);setAuth(true)}}>{ru?"Войти или зарегистрироваться":"Anmelden oder Konto erstellen"}</button>
    <p className="jardin-reveal-terms">{ru?"Подписка на новости необязательна. Один промокод на аккаунт.":"Der Newsletter ist freiwillig. Ein Rabattcode je Konto."}</p>
   </>}
   {modal?.status==="awarded"&&<Link prefetch={false} href={ru?"/ru/jardin-gutschein":"/de/jardin-gutschein"} className="jardin-reveal-cta text-center">{ru?"Открыть промокод":"Gutscheincode öffnen"}</Link>}
   {modal?.status==="verify-email"&&<button type="button" className="rounded border border-white/40 p-2" onClick={()=>{setModal(null);setAuth(true)}}>{ru?"К аккаунту":"Zum Konto"}</button>}
   {modal?.status==="unavailable"&&<div className="flex flex-wrap gap-2"><button type="button" className="rounded border border-white/40 p-2" onClick={()=>void claim()}>{ru?"Повторить":"Erneut versuchen"}</button><button type="button" className="rounded border border-white/40 p-2" onClick={dismissClaim}>{ru?"Закрыть":"Schließen"}</button></div>}
  </DialogContent>
 </Dialog>
 <AuthModal open={auth} initialMode="register" jardinIntent onClose={()=>{setAuth(false);void claim(false)}} />
 </>;
}
