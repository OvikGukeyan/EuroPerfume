import { getLocale } from "next-intl/server";
import { Link } from "@/src/i18n/navigation";
import { MONTALE_GIFT as gift } from "@/src/shared/lib/montale-gift";
import { montaleGiftState } from "@/src/shared/server-lib/montale-gift";
export const dynamic = "force-dynamic";
export default async function MontaleGiftOffer() {
  const [locale,state]=await Promise.all([getLocale(),montaleGiftState().catch(()=>"off")]);
  const ru=locale==="ru";
  return <main className="mx-auto max-w-3xl px-5 py-10 md:py-16">
    <h1 className="text-3xl font-medium leading-tight md:text-5xl">{gift.name}</h1>
    {state!=="eligible"?<p className="my-4 text-xl">{state==="exhausted"?(ru?"Все подарки распределены":"Alle Geschenke vergeben"):(ru?"Акция сейчас не действует":"Die Aktion ist derzeit nicht aktiv")}</p>:<>
      <p className="my-4 text-xl">{ru?"2 мл в подарок при заказе от 100 €":"2 ml als Geschenk ab 100 € Warenwert"}</p>
      <ul className="my-5 list-disc space-y-3 pl-5 leading-relaxed">
        <li>{ru?"Отливант 2 мл из оригинального флакона. Не официальный пробник производителя.":"2-ml-Abfüllung aus einem Originalflakon. Keine offizielle Herstellerprobe."}</li>
        <li>{ru?"При стоимости подходящих товаров от 100 € после скидок и списания баллов, без доставки. Товары с исключением из акций не входят в расчёт.":"Ab 100 € qualifiziertem Warenwert nach Rabatten und Punkteeinlösung, ohne Versandkosten. Von Aktionen ausgeschlossene Artikel zählen nicht."}</li>
        <li>{ru?"Один подарок на покупателя, пока есть подарки. Он добавляется автоматически при оформлении, промокод не требуется. Не совмещается с промокодами Jardin des Parfums.":"Ein Geschenk pro Kunde, solange Vorrat reicht. Die Zuteilung erfolgt automatisch bei erfolgreicher Bestellung; kein Gutscheincode nötig. Nicht mit Jardin-des-Parfums-Gutscheinen kombinierbar."}</li>
        <li>{ru?"Бесплатная доставка действует по Германии от 100 € стоимости товаров до промокода и списания баллов, независимо от наличия подарка.":"Kostenloser Versand innerhalb Deutschlands ab 100 € Warenwert vor Gutschein und Punkteeinlösung, unabhängig von der Verfügbarkeit des Geschenks."}</li>
      </ul>
    </>}
    <Link href="/items" className="inline-block rounded-full bg-neutral-900 px-7 py-3 text-white">{ru?"К товарам":"Zum Sortiment"}</Link>
  </main>;
}
