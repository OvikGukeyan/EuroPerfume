"use client";
import React, { useEffect, useState } from "react";
import { Gift } from "lucide-react";
import { MONTALE_GIFT as gift, qualifiesForMontaleGift, remainingMontaleGiftCents, type MontaleGiftState } from "@/src/shared/lib/montale-gift";
import { Link } from "@/src/i18n/navigation";

export function useMontaleOffer(refreshKey: unknown) {
  const [state, setState] = useState<MontaleGiftState>("off");
  useEffect(() => {
    if (refreshKey === false) { setState("off"); return; }
    const controller = new AbortController();
    let pending = false;
    const check = async () => {
      if (document.hidden || pending) return;
      pending = true;
      try {
        const response = await fetch("/api/montale-gift",{cache:"no-store",signal:controller.signal});
        const data = response.ok ? await response.json() : null;
        if (!controller.signal.aborted) setState(
          data && ["eligible","claimed","exhausted"].includes(data.state) ? data.state : "off",
        );
      } catch {
        if (!controller.signal.aborted) setState("off");
      } finally { pending = false; }
    };
    void check();
    const timer = window.setInterval(check,10_000);
    document.addEventListener("visibilitychange",check);
    return () => {
      controller.abort();
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange",check);
    };
  },[refreshKey]);
  return state;
}
export function MontaleGiftLine({state,goodsCents,couponCents=0,pointsCents=0,ru,cart=false,expected=false}:{state:MontaleGiftState;goodsCents:number;couponCents?:number;pointsCents?:number;ru:boolean;cart?:boolean;expected?:boolean}) {
  if ((state!=="eligible"&&!expected)||goodsCents<=0)return null;
  const eligible=qualifiesForMontaleGift(goodsCents,couponCents,pointsCents);
  const remaining=(remainingMontaleGiftCents(goodsCents,couponCents,pointsCents)/100).toLocaleString(ru?"ru-RU":"de-DE",{minimumFractionDigits:2,maximumFractionDigits:2});
  return <section className="my-3 rounded-sm border border-[#d6d6d6] p-3 text-sm text-[#202124]">
    <div className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2.5">
      <span className="grid h-11 w-11 place-items-center rounded-sm bg-[#f3f3f3]" aria-hidden="true"><Gift size={21}/></span>
      <div className="min-w-0">
        <strong className="block leading-5 font-medium">{gift.name}</strong>
        <span className="block text-xs leading-5">{eligible ? (ru?"Подарок: ":"Geschenk: ") : ""}{ru?"отливант 2 мл":"2 ml Abfüllung"}</span>
      </div>
      {eligible&&<strong className="whitespace-nowrap tabular-nums">0,00 €</strong>}
    </div>
    <p className="mt-1 text-xs leading-5">
      {eligible ? (cart ? (ru?"Подарок при сумме от 100 € после скидок и баллов. Проверим при оформлении.":"Geschenk ab 100 € nach Rabatten und Punkten. Prüfung im Checkout.") :
        (ru?"Подарок добавится при отправке заказа, если он ещё доступен.":"Das Geschenk wird bei erfolgreicher Bestellung hinzugefügt, solange verfügbar.")) :
        (cart
          ? (ru?<>До подарка предварительно осталось <strong>{remaining} €</strong> подходящих товаров. Скидки и баллы учтём при оформлении.</>:<>Bis zum Geschenk fehlen voraussichtlich noch <strong>{remaining} €</strong> an berechtigten Artikeln. Rabatte und Punkte werden im Checkout berücksichtigt.</>)
          : (ru?<>До подарка осталось <strong>{remaining} €</strong> подходящих товаров с учётом скидок и баллов, без доставки.</>:<>Bis zum Geschenk fehlen noch <strong>{remaining} €</strong> an berechtigten Artikeln nach Rabatten und Punkten, ohne Versand.</>))}
      {" "}<Link href={`/offers/${gift.slug}`} className="underline">{ru?"Условия":"Bedingungen"}</Link>
    </p>
  </section>;
}
