"use client";
import { useEffect, useId, useRef, useState } from "react";
import { ArrowUpRight } from "lucide-react";
import { useLocale } from "next-intl";
import { Link } from "@/src/i18n/navigation";
import { PERSIAN_GOLD_GIFT as gift } from "@/src/shared/lib/persian-gold-gift";
import "./persian-gold-hero.css";

export function PersianGoldHero({active}: {active: boolean}) {
  const ru = useLocale() === "ru";
  const titleId = useId();
  const amount = gift.thresholdCents / 100;
  const slideRef = useRef<HTMLElement>(null);
  const bottleRef = useRef<HTMLImageElement>(null);
  const [imageReady, setImageReady] = useState(false);
  const [onScreen, setOnScreen] = useState(false);
  const [pageVisible, setPageVisible] = useState(false);

  useEffect(() => {
    const bottle = bottleRef.current;
    // The image may already be cached by the time React hydrates.
    if (bottle?.complete && bottle.naturalWidth > 0) setImageReady(true);
    const syncVisibility = () => setPageVisible(!document.hidden);
    syncVisibility();
    document.addEventListener("visibilitychange", syncVisibility);
    window.addEventListener("pageshow", syncVisibility);
    const slide = slideRef.current;
    const observer = slide && typeof IntersectionObserver !== "undefined" ? new IntersectionObserver(
      ([entry]) => setOnScreen(entry.isIntersecting && entry.intersectionRatio >= .4),
      { threshold: [.4] },
    ) : null;
    if (observer && slide) observer.observe(slide);
    else setOnScreen(true);
    return () => {
      observer?.disconnect();
      document.removeEventListener("visibilitychange", syncVisibility);
      window.removeEventListener("pageshow", syncVisibility);
    };
  }, []);

  const playing = active && imageReady && onScreen && pageVisible;
  return (
    <section ref={slideRef} className="persian-gold-hero" data-active={active} data-playing={playing} aria-labelledby={titleId}>
      <div className="persian-gold-hero-copy">
        <p className="persian-gold-hero-brand">EURO PERFUME <span aria-hidden="true">/</span> ATTAR COLLECTION</p>
        <h2 id={titleId}>The Persian Gold</h2>
        <p className="persian-gold-hero-gift">{ru ? `${gift.ml} мл в подарок` : `${gift.ml} ml als Geschenk`}</p>
        <p className="persian-gold-hero-threshold">{ru ? `При заказе от ${amount} €` : `Ab ${amount} € Warenwert`}</p>
      </div>
      <div className="persian-gold-hero-art">
        <div className="persian-gold-hero-halo" aria-hidden="true" />
        <div className="persian-gold-hero-light" aria-hidden="true" />
        <img ref={bottleRef} onLoad={() => setImageReady(true)} className="persian-gold-hero-bottle" src="/images/promotions/persian-gold-bottle.webp"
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
