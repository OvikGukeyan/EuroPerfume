"use client";
import { useEffect, useRef, useState } from "react";
import { Link } from "@/src/i18n/navigation";
import { MONTALE_GIFT as gift } from "@/src/shared/lib/montale-gift";
import "./montale-gift-hero.css";

export function MontaleGiftHero({ active, playing, ru }: { active: boolean; playing: boolean; ru: boolean }) {
  const scene = useRef<HTMLElement>(null);
  const [visible, setVisible] = useState(false);
  const [pageVisible, setPageVisible] = useState(false);
  useEffect(() => {
    const update = () => setPageVisible(!document.hidden);
    update();
    document.addEventListener("visibilitychange", update);
    window.addEventListener("pageshow", update);
    const observer = scene.current && typeof IntersectionObserver !== "undefined" ? new IntersectionObserver(
      ([entry]) => setVisible(entry.isIntersecting && entry.intersectionRatio >= .4), { threshold: [.4] },
    ) : null;
    if (scene.current && observer) observer.observe(scene.current); else setVisible(true);
    return () => {
      observer?.disconnect();
      document.removeEventListener("visibilitychange", update);
      window.removeEventListener("pageshow", update);
    };
  }, []);
  const motion = active && playing && visible && pageVisible;
  return <section ref={scene} className="montale-gift-hero" data-active={active} data-playing={motion}>
    <picture className="montale-gift-photo" aria-hidden="true">
      <source media="(max-width:767px)" srcSet="/images/promotions/montale-mukhallat-mobile.webp"/>
      <img src="/images/promotions/montale-mukhallat-desktop.webp" alt="" loading="eager" fetchPriority="high" draggable={false}/>
    </picture>
    <div className="montale-gift-mist" aria-hidden="true"/>
    <div className="montale-gift-light" aria-hidden="true"/>
    <Link href={`/offers/${gift.slug}`} className="montale-gift-copy" aria-label={ru ? "Montale Mukhallat: условия акции" : "Montale Mukhallat: Aktionsbedingungen"}>
      <h2>{gift.name}</h2>
      <p>{ru ? "2 мл в подарок от 100 €" : "2 ml als Geschenk ab 100 €"}</p>
      <p className="montale-gift-shipping">{ru ? "+ бесплатная доставка по Германии" : "+ kostenloser Versand in Deutschland"}</p>
    </Link>
  </section>;
}
