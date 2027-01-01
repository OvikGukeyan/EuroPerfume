"use client";
import {Link} from "@/src/i18n/navigation";
import {useState} from "react";
import {useLocale} from "next-intl";
import {useRouter} from "next/navigation";
import {MailPlus, Send, Pause, Play, ShieldCheck} from "lucide-react";
import {NEWYEAR_CAMPAIGN_ID} from "@/src/shared/lib/newyear-newsletter-config";
import {CHRISTMAS_CAMPAIGN_ID} from "@/src/shared/lib/christmas-newsletter-template";
import {SUBSCRIBER_CAMPAIGN_ID} from "@/src/shared/lib/subscriber-newsletter-template";
import {PALLAS_NEWSLETTER_ID} from "@/src/shared/lib/pallas-promo-newsletter";
type Campaign={id:string;name:string;segment:string;status:string;subjectRu:string;subjectDe:string;sent:number;total:number};
export function MarketingConsole({ready,counts,campaigns}:{
 ready:boolean;counts:{all:number;noOrders:number;withOrders:number};campaigns:Campaign[]
}){
 const ru=useLocale()==="ru",router=useRouter();
 const [busy,setBusy]=useState(false),[notice,setNotice]=useState("");
 const [confirmSubscriberSend,setConfirmSubscriberSend]=useState(false);
 const [confirmChristmasSend,setConfirmChristmasSend]=useState(false);
 const [confirmNewyearSend,setConfirmNewyearSend]=useState(false);
 const [form,setForm]=useState({name:"",segment:"ALL",subjectRu:"",subjectDe:"",bodyRu:"",bodyDe:""});
 const send=async(input:Record<string,unknown>)=>{
  setBusy(true);setNotice("");
  try{
   const response=await fetch("/api/admin/marketing-campaigns",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify(input)});
   const res=await response.json();if(!response.ok)throw new Error(res.error||"FAILED");
   setNotice(input.action==="send_next"
     ? (ru?`Отправлено: ${res.sent}, не доставлено: ${res.failed}. Для следующей партии нажмите ещё раз.`:`Versendet: ${res.sent}, Fehler: ${res.failed}. Für nächste Charge erneut klicken.`)
     : (ru?"Сохранено":"Gespeichert"));
   router.refresh();
  }catch(e){setNotice(e instanceof Error?e.message:"FAILED")}finally{setBusy(false)}
 };
 const subscriberCampaign=async(doSend:boolean)=>{
  setBusy(true);setNotice("");
  try{
   if(doSend){
    for(let i=0;i<20;i++){
     const r=await fetch("/api/admin/subscriber-offer",{method:"POST",headers:{"content-type":"application/json"},
      body:JSON.stringify({action:"send_approved",campaignId:SUBSCRIBER_CAMPAIGN_ID})});
     const data=await r.json();if(!r.ok)throw new Error(data.error||"FAILED");if(data.queued===0)break;
    }
   }
   const r=await fetch("/api/admin/subscriber-offer",{cache:"no-store"});
   const data=await r.json();if(!r.ok)throw new Error(data.error||"FAILED");
   const e=data.providerLastEvent||{}, c=data.counts||{};
   setNotice((ru?"Отправлено: ":"Versendet: ")+(c.SENT||0)+(ru?". Доставлено по данным сервиса: ":". Laut Versanddienst zugestellt: ")+
    ((e.delivered||0)+(e.opened||0)+(e.clicked||0))+(ru?". События открытия: ":". Öffnungsereignisse: ")+(e.opened||0)+
    (ru?". В очереди: ":". In Warteschlange: ")+(c.QUEUED||0)+(ru?". Требуют сверки: ":". Zu prüfen: ")+
    ((c.FAILED||0)+(c.SENDING||0)+(c.UNKNOWN||0)+(e.unknown||0)+(e.bounced||0)));
   router.refresh();
  }catch(e){setNotice(e instanceof Error?e.message:"FAILED")}finally{setBusy(false)}
 };
 const christmasCampaign=async(action:"prepare_draft"|"send_approved"|"status")=>{
  setBusy(true);setNotice("");
  try{
   let data;
   if(action==="status"){
    const response=await fetch("/api/admin/christmas-offer",{cache:"no-store"});
    data=await response.json();if(!response.ok)throw new Error(data.error||"FAILED");
   }else{
    // One explicit click claims no more than five queued recipients.
    const response=await fetch("/api/admin/christmas-offer",{method:"POST",headers:{"content-type":"application/json"},
      body:JSON.stringify({action,campaignId:CHRISTMAS_CAMPAIGN_ID,...(action==="send_approved"?{confirmation:"SEND_CHRISTMAS_11"}:{})})});
    data=await response.json();if(!response.ok)throw new Error(data.error||"FAILED");
   }
   const c=data.counts||{};
   setNotice((ru?"Рождество · подтверждённая аудитория: ":"Weihnachten · bestätigte Zielgruppe: ")+data.eligible+
    (ru?". Принято провайдером: ":". Vom Anbieter angenommen: ")+(c.SENT||0)+
    (ru?". В очереди: ":". Warteschlange: ")+(c.QUEUED||0)+
    (ru?". Требуют сверки: ":". Zu prüfen: ")+((c.FAILED||0)+(c.SENDING||0)+(c.UNKNOWN||0))+
    (ru?". Пропущено: ":". Übersprungen: ")+(c.SKIPPED||0));
   router.refresh();
  }catch(e){setNotice(e instanceof Error?e.message:"FAILED")}finally{setBusy(false)}
 };
 const newyearCampaign=async(action:"prepare_draft"|"send_approved"|"status")=>{
  setBusy(true);setNotice("");
  try{
   let data;
   if(action==="status"){const r=await fetch("/api/admin/newyear-offer",{cache:"no-store"});data=await r.json();if(!r.ok)throw new Error(data.error||"FAILED");}
   else {
    const r=await fetch("/api/admin/newyear-offer",{method:"POST",headers:{"content-type":"application/json"},
     body:JSON.stringify({action,campaignId:NEWYEAR_CAMPAIGN_ID,...(action==="send_approved"?{confirmation:"SEND_NEWYEAR_15"}:{expectedEligible:counts.all})})});
    data=await r.json();if(!r.ok)throw new Error(data.error||"FAILED");
   }
   const c=data.counts||{};
   setNotice((ru?"Новый год · подписчики: ":"Neujahr · Abonnenten: ")+data.eligible+(ru?". Принято провайдером: ":". Vom Anbieter angenommen: ")+(c.SENT||0)+
    (ru?". В очереди: ":". Warteschlange: ")+(c.QUEUED||0)+(ru?". Пропущено: ":". Übersprungen: ")+(c.SKIPPED||0)+
    (ru?". Требуют сверки: ":". Zu prüfen: ")+((c.FAILED||0)+(c.SENDING||0)+(c.UNKNOWN||0)));
   router.refresh();
  }catch(e){setNotice(e instanceof Error?e.message:"FAILED")}finally{setBusy(false)}
 };
 const newyearPrepared=campaigns.some(c=>c.id===NEWYEAR_CAMPAIGN_ID);
 const christmasPrepared=campaigns.some(c=>c.id===CHRISTMAS_CAMPAIGN_ID);
 const input=(field:keyof typeof form)=>(<input value={form[field]} onChange={e=>setForm(v=>({...v,[field]:e.target.value}))} required className="h-11 w-full rounded-md border bg-white px-3 text-sm"/>);
 const area=(field:"bodyRu"|"bodyDe")=><textarea value={form[field]} onChange={e=>setForm(v=>({...v,[field]:e.target.value}))} required rows={5} className="w-full rounded-md border bg-white p-3 text-sm"/>;
 return <div className="grid gap-6 xl:grid-cols-[minmax(300px,390px)_minmax(0,1fr)]">
  <section className="rounded-lg border border-[#e8e3df] bg-[#faf9f7] p-5">
   <h2 className="flex items-center gap-2 text-lg font-medium"><MailPlus size={19}/>{ru?"Новая рассылка":"Neuer Newsletter"}</h2>
   <p className="mt-2 text-xs leading-5 text-[#656565]">{ru?"Только подтверждённые подписчики EURO PERFUME на Vercel. Обычные письма отправляются на немецком языке. Отправка по 5 писем за нажатие и только после активации кампании.":"Nur bestätigte Vercel-Newsletter-Abonnenten. Standard-E-Mails auf Deutsch. Versand erfolgt manuell in Chargen zu 5."}</p>
   {!campaigns.some(c=>c.id===PALLAS_NEWSLETTER_ID)&&<button type="button" disabled={busy||!ready}
    className="mt-4 min-h-10 rounded-md border border-[#ded9d1] px-3 text-xs disabled:opacity-50"
    onClick={()=>{if(confirm(ru?"Подготовить двуязычный черновик Pallas Athene? Письма не отправляются.":"Zweisprachigen Pallas-Athene-Entwurf erstellen? Es wird keine E-Mail versendet."))void send({action:"create_pallas_draft"})}}>
    {ru?"Черновик Pallas Athene (RU/DE)":"Pallas-Athene-Entwurf (RU/DE)"}
   </button>}
   <form className="mt-5 grid gap-3" onSubmit={e=>{e.preventDefault();void send({action:"create",...form,subjectRu:form.subjectDe,bodyRu:form.bodyDe})}}>
    <label className="grid gap-1 text-xs">{ru?"Название кампании":"Kampagnenname"}{input("name")}</label>
    <label className="grid gap-1 text-xs">{ru?"Аудитория":"Zielgruppe"}<select className="h-11 rounded-md border bg-white px-3 text-sm" value={form.segment} onChange={e=>setForm(v=>({...v,segment:e.target.value}))}>
     <option value="ALL">{ru?"Все подписчики":"Alle Abonnenten"} ({counts.all})</option>
     <option value="NO_ORDERS">{ru?"Без заказов в аккаунте":"Ohne Kontobestellungen"} ({counts.noOrders})</option>
     <option value="WITH_ORDERS">{ru?"С заказами в аккаунте":"Mit Kontobestellungen"} ({counts.withOrders})</option>
    </select></label>
    <label className="grid gap-1 text-xs">{ru?"Тема письма (немецкий)":"Betreff (Deutsch)"}{input("subjectDe")}</label>
    <label className="grid gap-1 text-xs">{ru?"Текст письма (немецкий)":"Nachricht (Deutsch)"}{area("bodyDe")}</label>
    <button type="submit" disabled={busy||!ready} className="min-h-11 rounded-md bg-neutral-900 px-4 text-sm text-white disabled:opacity-50">{ru?"Сохранить черновик":"Entwurf speichern"}</button>
   </form>
  </section>
  <div className="space-y-4">
   <div className="grid grid-cols-3 gap-2">
    {[
     {label:ru?"Подписаны":"Abonniert",value:counts.all},
     {label:ru?"Без заказов":"Ohne Bestellung",value:counts.noOrders},
     {label:ru?"Есть заказы":"Mit Bestellungen",value:counts.withOrders}
    ].map(item=><div key={item.label} className="rounded-lg border p-3"><p className="text-[11px] text-neutral-500">{item.label}</p><strong className="mt-1 block text-xl font-medium tabular-nums">{item.value}</strong></div>)}
   </div>
   <section className="rounded-lg border p-4">
    <h2 className="font-medium">{ru?"Рассылка 9–11 декабря · 10% от 80 € без Sale":"Newsletter 9.–11. Dezember · 10 % ab 80 € ohne Sale"}</h2>
    <div className="mt-3 flex flex-wrap gap-2">
     <button type="button" disabled={busy||!ready} className="rounded-md border px-3 py-2 text-sm" onClick={()=>setConfirmSubscriberSend(true)}>{ru?"Отправить утверждённое письмо":"Freigegebenen Newsletter versenden"}</button>
     <button type="button" disabled={busy||!ready} className="rounded-md border px-3 py-2 text-sm" onClick={()=>void subscriberCampaign(false)}>{ru?"Статистика отправки":"Versandstatistik"}</button>
    </div>
    {confirmSubscriberSend&&<div role="group" aria-label={ru?"Подтверждение рассылки":"Versand bestätigen"} className="mt-3 rounded-md border p-3 text-sm">
     <p>{ru?"Отправить утверждённое письмо только подтвердившим подписку на Vercel?":"Den freigegebenen Newsletter nur an bestätigte Vercel-Abonnenten senden?"}</p>
     <div className="mt-2 flex flex-wrap gap-2">
      <button type="button" className="rounded-md border px-3 py-2" onClick={()=>setConfirmSubscriberSend(false)}>{ru?"Отмена":"Abbrechen"}</button>
      <button type="button" disabled={busy||!ready} className="rounded-md border px-3 py-2" onClick={()=>{setConfirmSubscriberSend(false);void subscriberCampaign(true)}}>{ru?"Подтвердить отправку":"Versand bestätigen"}</button>
     </div>
    </div>}
   </section>
   <section className="rounded-lg border p-4">
    <h2 className="font-medium">{ru?"Рождественская рассылка · 11% до 31.12.2026":"Weihnachtsnewsletter · 11 % bis 31.12.2026"}</h2>
    <p className="mt-2 text-xs leading-5 text-neutral-600">{ru?"Одно немецкое письмо на подписчика. Личный код, неакционные распивы, стандартный минимум заказа 20 €. Черновик не создаёт промокоды и не отправляет письма.":"Eine deutsche E-Mail pro Abonnent. Persönlicher Code, reguläre Duftabfüllungen, Mindestbestellwert des Shops 20 €. Ein Entwurf erzeugt weder Gutscheine noch E-Mails."}</p>
    <div className="mt-3 flex flex-wrap gap-2">
     {!christmasPrepared&&<button type="button" disabled={busy||!ready} className="rounded-md border px-3 py-2 text-sm" onClick={()=>void christmasCampaign("prepare_draft")}>{ru?"Подготовить черновик":"Entwurf vorbereiten"}</button>}
     {christmasPrepared&&<button type="button" disabled={busy||!ready} className="rounded-md border px-3 py-2 text-sm" onClick={()=>setConfirmChristmasSend(true)}>{ru?"Отправить до 5 утверждённых писем":"Bis zu 5 freigegebene E-Mails versenden"}</button>}
     <button type="button" disabled={busy||!ready} className="rounded-md border px-3 py-2 text-sm" onClick={()=>void christmasCampaign("status")}>{ru?"Статистика":"Statistik"}</button>
    </div>
    {confirmChristmasSend&&<div role="group" aria-label={ru?"Подтверждение рождественской рассылки":"Weihnachtsversand bestätigen"} className="mt-3 rounded-md border p-3 text-sm">
     <p>{ru?"Создать персональные коды 11% и отправить следующей группе до 5 подтвердивших подписку клиентов?":"Persönliche 11-%-Gutscheine erstellen und an bis zu 5 bestätigte Abonnenten versenden?"}</p>
     <div className="mt-2 flex flex-wrap gap-2">
      <button type="button" className="rounded-md border px-3 py-2" onClick={()=>setConfirmChristmasSend(false)}>{ru?"Отмена":"Abbrechen"}</button>
      <button type="button" disabled={busy||!ready} className="rounded-md border px-3 py-2" onClick={()=>{setConfirmChristmasSend(false);void christmasCampaign("send_approved")}}>{ru?"Подтвердить отправку":"Versand bestätigen"}</button>
     </div>
    </div>}
   </section>
   <section className="rounded-lg border p-4">
    <h2 className="font-medium">{ru?"Новогодняя рассылка · 15% до 03.01.2027":"Neujahrsnewsletter · 15 % bis 03.01.2027"}</h2>
    <p className="mt-2 text-xs leading-5 text-neutral-600">{ru?"Личный код, только неакционные распивы, стандартный минимум 20 €. Черновик не создаёт промокоды и не отправляет письма.":"Persönlicher Code, reguläre Duftabfüllungen, Mindestbestellwert 20 €. Entwurf ohne Gutscheine oder Versand."}</p>
    <div className="mt-3 flex flex-wrap gap-2">
     {!newyearPrepared&&<button disabled={busy||!ready} type="button" className="rounded-md border px-3 py-2 text-sm" onClick={()=>void newyearCampaign("prepare_draft")}>{ru?"Подготовить черновик":"Entwurf vorbereiten"}</button>}
     {newyearPrepared&&<button disabled={busy||!ready} type="button" className="rounded-md border px-3 py-2 text-sm" onClick={()=>setConfirmNewyearSend(true)}>{ru?"Отправить до 5 утверждённых писем":"Bis zu 5 freigegebene E-Mails versenden"}</button>}
     <button disabled={busy||!ready} type="button" className="rounded-md border px-3 py-2 text-sm" onClick={()=>void newyearCampaign("status")}>{ru?"Статистика":"Statistik"}</button>
    </div>
    {confirmNewyearSend&&<div role="group" aria-label={ru?"Подтверждение новогодней рассылки":"Neujahrsversand bestätigen"} className="mt-3 rounded-md border p-3 text-sm">
      <p>{ru?"Создать персональные коды 15% и отправить следующей группе до 5 подтверждённых подписчиков?":"Persönliche 15-%-Codes erstellen und an bis zu 5 bestätigte Abonnenten senden?"}</p>
      <div className="mt-2 flex gap-2"><button type="button" className="rounded-md border px-3 py-2" onClick={()=>setConfirmNewyearSend(false)}>{ru?"Отмена":"Abbrechen"}</button>
      <button disabled={busy||!ready} type="button" className="rounded-md border px-3 py-2" onClick={()=>{setConfirmNewyearSend(false);void newyearCampaign("send_approved")}}>{ru?"Подтвердить отправку":"Versand bestätigen"}</button></div>
    </div>}
   </section>
   {!ready&&<p role="status" className="rounded-md border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">{ru?"Маркетинговая база ещё не обновлена. До миграции рассылка отключена.":"Migration ausstehend: Newsletter ist deaktiviert."}</p>}
   {notice&&<p role="status" className="rounded-md bg-[#f8f5f2] p-3 text-sm">{notice}</p>}
   <div className="overflow-hidden rounded-lg border bg-white"><h2 className="border-b p-4 text-lg font-medium">{ru?"Кампании":"Kampagnen"}</h2>
    {campaigns.length?campaigns.map(c=><div key={c.id} className="border-b p-4">
     <div className="flex flex-wrap items-start justify-between gap-2"><div><Link className="font-semibold underline underline-offset-4" href={"/insights/campaign/"+c.id}>{c.name}</Link><p className="mt-1 text-xs text-neutral-500">{c.subjectDe}</p>
     <p className="mt-1 text-xs text-neutral-500">{ru?"Получили":"Versendet"}: {c.sent} · {ru?"Попыток":"Versuche"}: {c.total} · {c.segment}</p></div>
      <span className="rounded bg-neutral-100 px-2 py-1 text-[11px]">{c.status}</span></div>
     <div className="mt-3 flex flex-wrap gap-2">
      {c.id!==SUBSCRIBER_CAMPAIGN_ID&&c.id!==CHRISTMAS_CAMPAIGN_ID&&c.id!==NEWYEAR_CAMPAIGN_ID&&c.status!=="ACTIVE"&&c.status!=="DONE"&&<button disabled={busy||!ready} type="button" onClick={()=>{if(confirm(ru?"Запустить выбранную кампанию?":"Kampagne aktivieren?"))void send({action:"activate",id:c.id})}} className="inline-flex min-h-9 items-center gap-2 rounded-md border px-3 text-xs"><Play size={14}/>{ru?"Активировать":"Aktivieren"}</button>}
      {c.status==="ACTIVE"&&<>
       <button disabled={busy||!ready} type="button" onClick={()=>{if(confirm(ru?"Отправить ещё 5 писем только подтвердившим подписку?":"5 weitere Newsletter an bestätigte Abonnenten senden?"))void send({action:"send_next",id:c.id})}} className="inline-flex min-h-9 items-center gap-2 rounded-md bg-neutral-900 px-3 text-xs text-white"><Send size={14}/>{ru?"Отправить следующую пятёрку":"Weitere 5 senden"}</button>
       <button disabled={busy} onClick={()=>void send({action:"pause",id:c.id})} className="inline-flex min-h-9 items-center gap-2 rounded-md border px-3 text-xs"><Pause size={14}/>{ru?"Пауза":"Pause"}</button>
      </>}
     </div>
    </div>):<p className="p-5 text-sm text-neutral-500">{ru?"Кампаний пока нет.":"Noch keine Kampagnen."}</p>}
   </div>
   <p className="flex gap-2 rounded-lg border border-[#e4e7e2] bg-[#f6f9f6] p-4 text-xs leading-5 text-[#3a5d49]"><ShieldCheck size={20} className="shrink-0"/>{ru?"Программа отправляет только клиентам с активным подтверждённым согласием. Каждое письмо содержит ссылку отписки. Письма заказов не связаны с рекламными рассылками.":"Nur aktive Double-Opt-in-Einwilligungen, mit Abmeldelink in jeder Marketing-E-Mail."}</p>
  </div>
 </div>;
}
