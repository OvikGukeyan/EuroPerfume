"use client";
import { useEffect, useId, useRef, useState } from "react";
import { Link } from "@/src/i18n/navigation";
import { MONTALE_GIFT as gift } from "@/src/shared/lib/montale-gift";
import "./montale-gift-hero.css";

/** Original artwork stays still. These translucent layers trace the photographic
 * plume on each composition independently; they share the carousel pause state. */
function MontaleAromaMotion({ mobile }: { mobile: boolean }) {
  const id = useId();
  const blur = `${id}-soft`;
  const fine = `${id}-fine`;
  const vapor = `${id}-vapor`;
  const glint = `${id}-glint`;
  const source = mobile ? [237, 243] : [421, 100];
  const trails = mobile ? [
    "M237 243 C254 242 267 227 276 209 S308 159 343 174 S406 184 438 137 S460 71 438 24",
    "M237 243 C259 250 286 229 304 217 S340 186 372 195 S426 160 443 108",
    "M238 244 C255 228 269 206 290 191 S347 161 366 164 S420 169 439 140 S460 83 442 50"
  ] : [
    "M421 100 C442 98 447 78 467 65 S512 61 536 72 S576 73 586 49 S599 18 585 0",
    "M421 100 C442 105 457 91 478 89 S515 79 541 58 S575 35 576 10",
    "M422 100 C441 86 452 66 480 59 S521 78 540 76 S585 58 593 24"
  ];
  const dew = mobile ? [[54, 280], [75, 317], [160, 323]] : [[241, 161], [253, 182], [318, 178]];
  return <svg className={`montale-aroma-motion ${mobile ? "montale-aroma-mobile" : "montale-aroma-desktop"}`}
    viewBox={mobile ? "0 0 473 840" : "0 0 840 473"} preserveAspectRatio="xMidYMid slice"
    aria-hidden="true" focusable="false">
    <defs>
      <filter id={blur} x="-40%" y="-40%" width="180%" height="180%"><feGaussianBlur stdDeviation={mobile ? 5 : 3.8}/></filter>
      <filter id={fine} x="-40%" y="-40%" width="180%" height="180%"><feGaussianBlur stdDeviation="1.15"/></filter>
      <radialGradient id={vapor}>
        <stop offset="0" stopColor="#f4f6fb" stopOpacity=".72"/>
        <stop offset=".48" stopColor="#e9eef6" stopOpacity=".26"/>
        <stop offset="1" stopColor="#d7e5f1" stopOpacity="0"/>
      </radialGradient>
      <radialGradient id={glint}>
        <stop offset="0" stopColor="#fff8d8" stopOpacity=".98"/>
        <stop offset=".22" stopColor="#fff6dc" stopOpacity=".52"/>
        <stop offset="1" stopColor="#fff8dc" stopOpacity="0"/>
      </radialGradient>
    </defs>
    <g className="montale-spray-bloom">
      <ellipse cx={source[0]+8} cy={source[1]-2} rx="19" ry="10" fill={`url(#${vapor})`}/>
      <ellipse cx={source[0]+27} cy={source[1]-8} rx="27" ry="16" fill={`url(#${vapor})`}/>
      <ellipse cx={source[0]+45} cy={source[1]-19} rx="31" ry="20" fill={`url(#${vapor})`}/>
    </g>
    {trails.map((d,i)=><g key={d} className={`montale-vapor-wisp montale-vapor-wisp-${i}`} fill="none" strokeLinecap="round">
      <path d={d} pathLength="100" stroke="#e1e9f4" strokeWidth={mobile ? 23 : 15} strokeOpacity=".33" filter={`url(#${blur})`}/>
      <path d={d} pathLength="100" stroke="#f1f5ff" strokeWidth={mobile ? 4.5 : 3.2} strokeOpacity=".46" filter={`url(#${fine})`}/>
    </g>)}
    {dew.map(([x,y],i)=><circle key={i} className={`montale-dew-glint montale-dew-glint-${i}`} cx={x} cy={y} r={mobile ? 8 : 6} fill={`url(#${glint})`}/>)}
  </svg>;
}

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
    <MontaleAromaMotion mobile={false}/>
    <MontaleAromaMotion mobile={true}/>
    <div className="montale-gift-light" aria-hidden="true"/>
    <Link href={`/offers/${gift.slug}`} className="montale-gift-copy" aria-label={ru ? "Montale Mukhallat: условия акции" : "Montale Mukhallat: Aktionsbedingungen"}>
      <h2>{gift.name}</h2>
      <p>{ru ? "2 мл в подарок от 100 €" : "2 ml als Geschenk ab 100 €"}</p>
      <p className="montale-gift-shipping">{ru ? "+ бесплатная доставка по Германии" : "+ kostenloser Versand in Deutschland"}</p>
    </Link>
  </section>;
}
