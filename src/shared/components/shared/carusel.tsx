"use client";
import "./storefront-hero.css";
import { MOBILE_STOREFRONT_REEL, StorefrontMobileReel } from "./storefront-mobile-reel";
import { PersianGoldHero } from "./persian-gold-hero";
import { BlackFridayHero } from "./black-friday-hero";
import { BLACK_FRIDAY, blackFridayBannerVisible } from "@/src/shared/lib/black-friday";
import { PromotionHero } from "./promotion-hero";
import { FragranceDayHero } from "./fragrance-day-hero";
import type { FeaturedDayFragrance } from "@/src/shared/server-lib/get-active-day-fragrance";
import { dayOfferActive } from "@/src/shared/lib/day-offer";
import type { HeroPromotion } from "@/src/shared/server-lib/get-hero-promotion";
import { useDayOfferClock } from "../../hooks/use-day-offer";

import React, { FC, useEffect, useMemo, useState } from "react";
import {
  Carousel,
  CarouselContent,
  CarouselItem,
  type CarouselApi,
} from "../ui/carousel";
import { ChevronLeft, ChevronRight, Pause, Play } from "lucide-react";
import Autoplay from "embla-carousel-autoplay";
import { Languages, Slide, SlideImage } from "@prisma/client";
import { useLocale } from "next-intl";
import { Link } from "@/src/i18n/navigation";

// Every homepage slide, including future campaigns, gets the same outer geometry.
function StorefrontSlide({children, reel}: {children: React.ReactNode; reel?: React.ReactNode}) {
  return <CarouselItem className="storefront-slide w-full"><div className="storefront-slide-frame">{reel}{children}</div></CarouselItem>;
}

interface Props {
  persianGoldGift?: boolean;
  lead?: boolean;
  slides: (Slide & { images: SlideImage[] })[];
  className?: string;
  promotions?: HeroPromotion[];
  dayFragrances?: FeaturedDayFragrance[];
  blackFriday?: boolean;
}
export const Carusel: FC<Props> = ({ slides, promotions = [], dayFragrances = [], blackFriday = false, persianGoldGift = false, lead = false }) => {
  const [giftExhausted, setGiftExhausted] = useState(false);
  useEffect(() => {
    if (!persianGoldGift || giftExhausted) return;
    const controller = new AbortController();
    let pending = false;
    const check = async () => {
      if (pending || document.hidden) return;
      pending = true;
      try {
        const response = await fetch("/api/persian-gold-gift", {cache:"no-store", signal:controller.signal});
        if (!response.ok) return;
        const {state} = await response.json();
        if (!controller.signal.aborted && (state === "exhausted" || state === "off")) setGiftExhausted(true);
      } catch {
        // Keep the last known state on a transient connection failure.
      } finally { pending = false; }
    };
    void check();
    const timer = window.setInterval(check, 10_000);
    document.addEventListener("visibilitychange", check);
    return () => {
      controller.abort();
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", check);
    };
  }, [persianGoldGift, giftExhausted]);
  const showGift = persianGoldGift && !giftExhausted;
  const autoplayPlugin = useMemo(() => Autoplay({
    delay: (snaps) => snaps.map((_, index) =>
      lead && index === 0 && window.matchMedia(MOBILE_STOREFRONT_REEL).matches ? 12000 : 6000),
    playOnInit: false, stopOnInteraction: true, stopOnFocusIn: true, stopOnMouseEnter: true,
  }), [lead]);
  const [motionAllowed, setMotionAllowed] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [requestedPlayback, setRequestedPlayback] = useState<boolean | null>(null);
  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setMotionAllowed(!media.matches);
    update();
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);
  const [api,setApi] = useState<CarouselApi>();
  const [selected,setSelected] = useState(0);
  const locale = useLocale();
  const language = locale === "de" ? Languages.DE : Languages.RU;
  
  const now = useDayOfferClock([{dayOfferStartsAt:BLACK_FRIDAY.bannerStartsAt,dayOfferEndsAt:BLACK_FRIDAY.endsAt},...slides.map(s=>({dayOfferStartsAt:s.visibleFrom,dayOfferEndsAt:s.visibleUntil})),...dayFragrances.map(f=>({dayOfferStartsAt:f.startsAt,dayOfferEndsAt:f.endsAt}))]);
  const visibleSlides = slides.filter(slide =>
    (!slide.visibleFrom || new Date(slide.visibleFrom).getTime() <= now) &&
    (!slide.visibleUntil || new Date(slide.visibleUntil).getTime() > now) &&
    slide.images.some(image => image.language === language && (image.mobileImg || image.desctopImg)),
  );
  const featured=dayFragrances.find(f=>dayOfferActive({dayOfferStartsAt:f.startsAt,dayOfferEndsAt:f.endsAt},now));
  const showDay=Boolean(featured);
  const showBlackFriday = blackFriday && blackFridayBannerVisible(now);
  const featuredCount=promotions.length+(showDay?1:0)+(showBlackFriday?1:0)+(showGift?1:0);
  const slideCount = featuredCount + visibleSlides.length;
  useEffect(()=>{
    if(!api) return;
    const update = () => setSelected(api.selectedScrollSnap());
    update();
    const updatePlayback = () => setPlaying(autoplayPlugin.isPlaying());
    updatePlayback();
    api.on("autoplay:play", updatePlayback);
    api.on("autoplay:stop", updatePlayback);
    api.on("select", update);
    api.on("reInit", update);
    return () => {
      api.off("select", update);
      api.off("reInit", update);
      api.off("autoplay:play", updatePlayback);
      api.off("autoplay:stop", updatePlayback);
    };
  }, [api, autoplayPlugin]);
  useEffect(() => {
    if (!api) return;
    if (slideCount > 1 && (requestedPlayback ?? motionAllowed)) autoplayPlugin.play();
    else autoplayPlugin.stop();
  }, [api, autoplayPlugin, motionAllowed, requestedPlayback, slideCount]);
  const stopSlideRotation = () => {
    setRequestedPlayback(false);
    autoplayPlugin.stop();
  };
  const goTo = (index: number) => {
    stopSlideRotation();
    api?.scrollTo(index, !motionAllowed);
  };
  const reel = lead ? <StorefrontMobileReel
    active={selected === 0} ru={locale === "ru"} onManualControl={stopSlideRotation} /> : undefined;
  const weeklyReel = !showGift && !showBlackFriday ? reel : undefined;
  if (!visibleSlides.length && !featuredCount) {
    return null;
  }
  return (
    <Carousel className={lead ? "storefront-carousel storefront-carousel--lead" : "storefront-carousel"}
      aria-label={locale === "ru" ? "Предложения EURO PERFUME" : "Angebote von EURO PERFUME"}
      opts={{ loop: slideCount > 1, breakpoints: { "(prefers-reduced-motion: reduce)": { duration: 0 } } }}
      setApi={setApi} plugins={[autoplayPlugin]}>
      <div className="relative">
      <CarouselContent className="storefront-slide-track items-stretch">
        {showGift && <StorefrontSlide key="persian-gold-gift" reel={reel}><PersianGoldHero active={selected === 0}/></StorefrontSlide>}
        {showBlackFriday && <StorefrontSlide key="black-friday-2026" reel={!showGift ? reel : undefined}><BlackFridayHero/></StorefrontSlide>}
        {showDay && featured && <StorefrontSlide key="fragrance-week" reel={weeklyReel}><FragranceDayHero offer={featured} desktopImagesOnly={Boolean(weeklyReel)}/></StorefrontSlide>}
        {promotions.map((promotion, index)=>(
          <StorefrontSlide key={promotion.slug} reel={!showGift && !showBlackFriday && !showDay && index === 0 ? reel : undefined}>
            <PromotionHero promotion={promotion}/>
          </StorefrontSlide>
        ))}
        {visibleSlides.map((slide, index) => {
          const image = slide.images.find((item) => item.language === language);
          const mobile = image?.mobileImg || image?.desctopImg;
          const desktop = image?.desctopImg || mobile;
          if (!mobile) return null;
          const first = lead && featuredCount === 0 && index === 0;
          const picture = (background: boolean) => (
            <picture className={background ? "legacy-slide-backdrop" : "legacy-slide-art"} aria-hidden={background || undefined}>
              {desktop && <source media="(min-width: 768px)" srcSet={desktop} />}
              <img src={mobile} alt="" loading={first ? "eager" : "lazy"}
                fetchPriority={first && !background ? "high" : undefined} draggable={false} />
            </picture>
          );
          return (
            <StorefrontSlide key={slide.id} reel={first ? reel : undefined}>
              <Link href={slide.href} className="storefront-legacy-link"
                aria-label={`${locale === "ru" ? "Открыть предложение" : "Angebot öffnen"} ${featuredCount + index + 1}`}>
                <div className="legacy-slide-frame">
                  {picture(true)}
                  {picture(false)}
                </div>
              </Link>
            </StorefrontSlide>
          );
        })}
      </CarouselContent>
      {slideCount > 1 && <>
        <button type="button" className="storefront-slide-arrow storefront-slide-arrow-prev" onClick={() => goTo((selected - 1 + slideCount) % slideCount)} aria-label={locale === "ru" ? "Предыдущий слайд" : "Vorherige Folie"}>
          <ChevronLeft aria-hidden="true" />
        </button>
        <button type="button" className="storefront-slide-arrow storefront-slide-arrow-next" onClick={() => goTo((selected + 1) % slideCount)} aria-label={locale === "ru" ? "Следующий слайд" : "Nächste Folie"}>
          <ChevronRight aria-hidden="true" />
        </button>
      </>}
      {slideCount > 1 && (
        <nav aria-label={locale === "ru" ? "Выбор слайда" : "Folienauswahl"} className="storefront-slide-controls">
          {Array.from({ length: slideCount }, (_, index) => (
            <button key={index} type="button" onClick={() => goTo(index)} aria-label={`${locale === "ru" ? "Слайд" : "Folie"} ${index + 1} ${locale === "ru" ? "из" : "von"} ${slideCount}`} aria-current={selected === index ? "true" : undefined} className="storefront-slide-dot">
              <span aria-hidden="true" />
            </button>
          ))}
          <button type="button" className="storefront-slide-autoplay"
            onClick={() => {
              setRequestedPlayback(!playing);
              if (playing) autoplayPlugin.stop();
              else autoplayPlugin.play();
            }}
            aria-label={playing
              ? (locale === "ru" ? "Приостановить слайды" : "Diashow pausieren")
              : (locale === "ru" ? "Запустить слайды" : "Diashow starten")}>
            {playing ? <Pause size={15} aria-hidden="true" /> : <Play size={15} aria-hidden="true" />}
          </button>
        </nav>
      )}
      </div>
    </Carousel>
  );
};

