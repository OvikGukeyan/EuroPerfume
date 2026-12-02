"use client";
import { useId } from "react";
import { ArrowUpRight } from "lucide-react";
import { useLocale } from "next-intl";
import { Link } from "@/src/i18n/navigation";
import { PERSIAN_GOLD_GIFT as gift } from "@/src/shared/lib/persian-gold-gift";
import "./persian-gold-hero.css";

export function PersianGoldHero({active}: {active: boolean}) {
  const ru = useLocale() === "ru";
  const titleId = useId();
  const amount = gift.thresholdCents / 100;
  return (
    <section className="persian-gold-hero" data-active={active} aria-labelledby={titleId}>
      <div className="persian-gold-hero-copy">
        <p className="persian-gold-hero-brand">EURO PERFUME <span aria-hidden="true">/</span> ATTAR COLLECTION</p>
        <h2 id={titleId}>The Persian Gold</h2>
        <p className="persian-gold-hero-gift">{ru ? `${gift.ml} мл в подарок` : `${gift.ml} ml als Geschenk`}</p>
        <p className="persian-gold-hero-threshold">{ru ? `При заказе от ${amount} €` : `Ab ${amount} € Warenwert`}</p>
      </div>
      <div className="persian-gold-hero-art">
        <div className="persian-gold-hero-halo" aria-hidden="true" />
        <div className="persian-gold-hero-light" aria-hidden="true" />
        <img className="persian-gold-hero-bottle" src="/images/promotions/persian-gold-bottle.webp"
          alt={ru ? "Оригинальный флакон The Persian Gold" : "Originalflakon The Persian Gold"}
          width="170" height="500" />
      </div>
      <div className="persian-gold-hero-bottom">
        <p>{ru ? `Только первые ${gift.slots} подходящих заказов` : `Nur für die ersten ${gift.slots} qualifizierten Bestellungen`}</p>
        <Link href={`/offers/${gift.slug}`}>{ru ? "Условия акции" : "Aktionsbedingungen"} <ArrowUpRight size={14} aria-hidden="true" /></Link>
      </div>
    </section>
  );
}
