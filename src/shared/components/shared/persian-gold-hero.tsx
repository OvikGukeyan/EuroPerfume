"use client";
import { useLocale } from "next-intl";
import { Link } from "@/src/i18n/navigation";
import { PERSIAN_GOLD_GIFT as gift } from "@/src/shared/lib/persian-gold-gift";
import "./persian-gold-hero.css";

export function PersianGoldHero() {
  const ru = useLocale() === "ru";
  return (
    <section className="persian-gold-hero">
      <div className="persian-gold-hero-copy">
        <p className="persian-gold-hero-brand">EURO PERFUME</p>
        <p>{ru ? "При заказе от 100 €" : "Ab 100 € Warenwert"}</p>
        <h2>{ru ? "5 мл в подарок" : "5 ml als Geschenk"}</h2>
        <p className="persian-gold-hero-name">{gift.name}</p>
        <p className="persian-gold-hero-limit">{ru ? "Только первые 6 подходящих заказов" : "Nur für die ersten 6 qualifizierten Bestellungen"}</p>
      </div>
      <img className="persian-gold-hero-bottle" src="/images/promotions/persian-gold-bottle.webp" alt={ru ? "Оригинальный флакон The Persian Gold" : "Originalflakon The Persian Gold"} width="170" height="500" />
      <Link href={`/offers/${gift.slug}`}>{ru ? "Условия акции" : "Aktionsbedingungen"} <span aria-hidden="true">→</span></Link>
    </section>
  );
}
