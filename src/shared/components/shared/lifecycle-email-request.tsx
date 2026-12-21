"use client";
import {useEffect,useState} from "react";
import {useSession} from "next-auth/react";
import {useLocale} from "next-intl";
import {Bell} from "lucide-react";
import type {LifecycleKind} from "@/src/shared/lib/lifecycle-email";

export function LifecycleEmailRequest({kind,productId}:{kind:LifecycleKind;productId?:number}) {
  const {data:session}=useSession();
  const ru=useLocale()==="ru";
  const userId=session?.user?.id;
  const [status,setStatus]=useState<string|null>(null);
  const [feedback,setFeedback]=useState<string|null>(null);
  const [busy,setBusy]=useState(false);
  const shown=process.env.NEXT_PUBLIC_EP_LIFECYCLE_REQUESTS==="1";
  const url="/api/account/email-reminders?kind="+kind+(productId ? "&productId="+productId : "")+"&locale="+(ru?"ru":"de");
  useEffect(()=>{
    setStatus(null);setFeedback(null);
    if(!shown || !userId) return;
    const c=new AbortController();
    fetch(url,{signal:c.signal,cache:"no-store"}).then(r=>r.json()).then(s=>{
      if(!c.signal.aborted) setStatus(s.status);
    }).catch(()=>{});
    return ()=>c.abort();
  },[url,userId,shown]);
  if(!shown || !userId || !status || !["requested","ready","cooldown"].includes(status)) return null;
  const pending=status==="requested";
  const label=pending
    ? (ru?"Отменить уведомление":"Benachrichtigung abbestellen")
    : kind==="cart"
      ? (ru?"Напомнить о корзине через сутки":"In 24 Stunden an den Warenkorb erinnern")
      : (ru?"Сообщить по email о наличии":"Per E-Mail benachrichtigen");
  async function change() {
    setBusy(true);setFeedback(null);
    try {
      const r=await fetch(url,{method:pending?"DELETE":"POST",cache:"no-store"});
      const message=(await r.json()).status;
      if(message==="ready"||message==="requested"||message==="cooldown") {
        setStatus(message);
        setFeedback(message==="requested" ? (ru?"Разовое письмо запланировано.":"Einmalige E-Mail vorgemerkt.")
          : message==="ready" ? (ru?"Уведомление отменено.":"Benachrichtigung abbestellt.")
          : (ru?"Уведомление уже было запрошено сегодня.":"Für heute bereits angefragt."));
      } else {
        setFeedback(message==="too-late" ? (ru?"Отправка уже началась.":"Der Versand wurde bereits begonnen.")
          : message==="unavailable" ? (ru?"Не удалось запланировать письмо. Обновите страницу.":"E-Mail konnte nicht vorgemerkt werden. Bitte lade die Seite neu.")
          : (ru?"Сейчас не получилось. Попробуйте позже.":"Das hat gerade nicht geklappt. Bitte versuche es später."));
      }
    } catch {setFeedback(ru?"Сейчас не получилось. Попробуйте позже.":"Das hat gerade nicht geklappt. Bitte versuche es später.");}
    finally {setBusy(false);}
  }
  return <div className="my-2 text-center">
    <button type="button" disabled={busy || status==="cooldown"} onClick={change}
      className="inline-flex min-h-9 items-center justify-center gap-1.5 rounded px-2 text-xs font-medium text-neutral-700 underline underline-offset-2 focus-visible:outline focus-visible:outline-2 disabled:opacity-50">
      <Bell aria-hidden="true" size={14}/>{label}
    </button>
    <p role="status" className="text-[11px] leading-4 text-neutral-600">{feedback ?? (pending
      ? (ru?"Запрошено одно письмо.":"Eine E-Mail vorgemerkt.")
      : kind==="cart"
        ? (ru?"Одно письмо, если корзина не изменится и заказа не будет.":"Eine E-Mail, falls der Warenkorb unverändert bleibt und du nicht bestellst.")
        : (ru?"Одно письмо, когда товар вернётся в наличие.":"Eine E-Mail, sobald der Artikel wieder auf Lager ist."))}</p>
  </div>;
}
