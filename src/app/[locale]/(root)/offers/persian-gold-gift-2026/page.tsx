import { getLocale } from "next-intl/server";
import { Link } from "@/src/i18n/navigation";
import { PERSIAN_GOLD_GIFT as gift } from "@/src/shared/lib/persian-gold-gift";
import { persianGoldGiftState } from "@/src/shared/server-lib/persian-gold-gift";
export const dynamic = "force-dynamic";

export default async function PersianGoldOffer() {
  const [locale, state] = await Promise.all([getLocale(), persianGoldGiftState().catch(() => "off")]);
  const ru = locale === "ru";
  return <main className="mx-auto max-w-3xl px-5 py-10 md:py-16">
    <p className="mb-3 text-sm uppercase tracking-widest">EURO PERFUME</p>
    <h1 className="font-serif text-3xl leading-tight md:text-5xl">{gift.name}</h1>
    <p className="my-4 text-xl">{ru ? "5 мл в подарок при заказе от 100 €" : "5 ml als Geschenk ab 100 € Warenwert"}</p>
    {state !== "eligible" && <p role="status" className="my-5 rounded-lg bg-amber-50 p-4">
      {state === "exhausted" ? (ru ? "Все 6 подарков уже распределены." : "Alle 6 Geschenke sind bereits vergeben.") :
        (ru ? "Акция сейчас недоступна." : "Die Aktion ist derzeit nicht verfügbar.")}
    </p>}
    <ul className="my-5 list-disc space-y-3 pl-5 leading-relaxed">
      <li>{ru ? "Первые 6 успешно оформленных заказов, в которых товары стоят от 100 € после скидок и списания баллов, без учёта доставки." : "Für die ersten 6 erfolgreich aufgegebenen Bestellungen ab 100 € Warenwert nach Rabatten und eingelösten Punkten, ohne Versandkosten."}</li>
      <li>{ru ? "Один отливант 5 мл на заказ. Подарок закрепляется автоматически при оформлении, пока есть свободные места. Промокод не нужен." : "Eine 5-ml-Abfüllung pro Bestellung. Das Geschenk wird beim Absenden automatisch zugeteilt, solange Geschenke verfügbar sind. Kein Gutscheincode nötig."}</li>
    </ul>
    <Link href="/items" className="inline-block rounded-full bg-neutral-900 px-7 py-3 text-white">{ru ? "К товарам" : "Zum Sortiment"}</Link>
  </main>;
}
