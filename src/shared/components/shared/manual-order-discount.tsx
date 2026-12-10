"use client";

import {useId, useState, useTransition} from "react";
import {useRouter} from "next/navigation";
import {couponDiscountCents} from "@/src/shared/lib/black-friday";

const labels = {
  ru:{
    title:"Ручная скидка", percent:"Скидка (%)", preview:"Скидка и новый итог",
    apply:"Сохранить скидку", remove:"Убрать скидку", pending:"Сохраняю…",
    exclusions:"Без промокода. Не действует на доставку, акционные и исключённые товары.",
    changed:"Заказ уже изменился. Проверь новые данные и повтори.",
    error:"Не удалось сохранить скидку. Проверь, что заказ не оплачен и счёт ещё не выставлен.",
    conflict:"Ручная скидка не суммируется с промокодом или баллами.",
  },
  de:{
    title:"Manueller Rabatt", percent:"Rabatt (%)", preview:"Rabatt und neuer Gesamtbetrag",
    apply:"Rabatt speichern", remove:"Rabatt entfernen", pending:"Wird gespeichert…",
    exclusions:"Ohne Gutscheincode. Nicht auf Versand, Aktionsartikel oder ausgeschlossene Produkte.",
    changed:"Die Bestellung wurde geändert. Prüfe die neuen Daten und versuche es erneut.",
    error:"Rabatt konnte nicht gespeichert werden. Prüfe den Zahlungs- und Rechnungsstatus.",
    conflict:"Der Rabatt ist nicht mit Gutscheinen oder Punkten kombinierbar.",
  },
  en:{
    title:"Manual discount", percent:"Discount (%)", preview:"Discount and new total",
    apply:"Save discount", remove:"Remove discount", pending:"Saving…",
    exclusions:"No promo code. Does not apply to shipping, sale items or excluded products.",
    changed:"The order changed. Review the updated details and try again.",
    error:"Could not save the discount. Check whether the order is paid or invoiced.",
    conflict:"Manual discounts cannot be combined with coupons or points.",
  },
};

export function ManualOrderDiscount({orderId, updatedAt, initialPercent, eligibleCents, grossBeforeDiscountCents, locale}:{
  orderId:number; updatedAt:string; initialPercent:number; eligibleCents:number; grossBeforeDiscountCents:number; locale:string;
}) {
  const t = locale === "ru" ? labels.ru : locale === "en" ? labels.en : labels.de;
  const money = new Intl.NumberFormat(locale, { style:"currency", currency:"EUR" });
  const inputId = useId();
  const router = useRouter();
  const [value,setValue] = useState(initialPercent ? String(initialPercent) : "");
  const [saving,setSaving] = useState(false);
  const [error,setError] = useState("");
  const [refreshing,startTransition] = useTransition();
  const valid = /^\d{1,3}$/.test(value) && Number(value) <= 100;
  const percent = valid ? Number(value) : 0;
  const discount = couponDiscountCents(eligibleCents, percent);
  const busy = saving || refreshing;
  async function save(nextPercent:number) {
    if (busy) return;
    setSaving(true);
    setError("");
    try {
      const res = await fetch(`/api/order/${orderId}/discount`, {
        method:"PATCH", headers:{"Content-Type":"application/json"},
        body: JSON.stringify({percent:nextPercent,expectedUpdatedAt:updatedAt}),
      });
      if (!res.ok) {
        const {code} = await res.json().catch(() => ({}));
        setError(code==="ORDER_CHANGED" ? t.changed : code==="OTHER_DISCOUNT" ? t.conflict : t.error);
        if (code==="ORDER_CHANGED") startTransition(() => router.refresh());
        return;
      }
      startTransition(() => router.refresh());
    } catch { setError(t.error); }
    finally { setSaving(false); }
  }

  return <section aria-labelledby={inputId+"-title"} className="my-4 rounded-lg border p-4">
    <h2 id={inputId+"-title"} className="font-semibold">{t.title}</h2>
    <p className="mt-1 text-sm text-neutral-600">{t.exclusions}</p>
    <form className="mt-3 flex flex-wrap items-end gap-3" onSubmit={event => {
      event.preventDefault();
      if (valid && percent > 0 && discount > 0 && percent !== initialPercent) void save(percent);
    }}>
      <label htmlFor={inputId} className="grid gap-1 text-sm">{t.percent}
        <input id={inputId} className="h-10 w-24 rounded-md border px-3" type="number" inputMode="numeric"
          min={1} max={100} step={1} value={value} onChange={event => setValue(event.target.value)} disabled={busy}/>
      </label>
      <button type="submit" className="h-10 rounded-md bg-neutral-900 px-4 text-sm text-white disabled:opacity-50"
        disabled={busy || !valid || discount === 0 || percent === initialPercent}>{busy ? t.pending : t.apply}</button>
      {initialPercent > 0 && <button type="button" className="h-10 rounded-md border px-4 text-sm disabled:opacity-50"
        disabled={busy} onClick={() => void save(0)}>{t.remove}</button>}
    </form>
    {valid && discount > 0 && <p className="mt-2 text-sm" aria-live="polite">
      {t.preview}: −{money.format(discount/100)} / <strong>{money.format((grossBeforeDiscountCents-discount)/100)}</strong>
    </p>}
    {error && <p className="mt-2 text-sm text-red-700" role="alert">{error}</p>}
  </section>;
}
