"use client";
import "./storefront-hero.css";
import { MOBILE_STOREFRONT_REEL, StorefrontMobileReel } from "./storefront-mobile-reel";
import { StorefrontUbuntuVideo } from "./storefront-ubuntu-video";
import { JardinHero } from "./jardin-hero";
import { PersianGoldHero } from "./persian-gold-hero";
import { BlackFridayHero } from "./black-friday-hero";
import { BLACK_FRIDAY, blackFridayBannerVisible } from "@/src/shared/lib/black-friday";
import { PromotionHero } from "./promotion-hero";
import { FragranceDayHero } from "./fragrance-day-hero";
import type { FeaturedDayFragrance } from "@/src/shared/server-lib/get-active-day-fragrance";
import { dayOfferActive } from "@/src/shared/lib/day-offer";
import type { HeroPromotion } from "@/src/shared/server-lib/get-hero-promotion";
import { useDayOfferClock } from "../../hooks/use-day-offer";

import React, { FC, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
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
function StorefrontSlide({children, isReel = false, reelLabel}: {
  children: React.ReactNode; isReel?: boolean; reelLabel?: string;
}) {
  return <CarouselItem className={`storefront-slide w-full${isReel ? " storefront-slide--mobile-reel" : ""}`} aria-label={reelLabel}>
    <div className="storefront-slide-frame">{children}</div>
  </CarouselItem>;
}

const watchPhone = (notify: () => void) => {
  const phone = window.matchMedia(MOBILE_STOREFRONT_REEL);
  phone.addEventListener("change", notify);
  return () => phone.removeEventListener("change", notify);
};
const readViewport = () => window.matchMedia(MOBILE_STOREFRONT_REEL).matches ? "mobile" as const : "desktop" as const;


const slideControls = "a[href],button,input,select,textarea,summary,[contenteditable=true],[role=button],[role=link],.weekly-luxury-action";
const slideCanvasLinks = ".storefront-legacy-link,.weekly-luxury-link,.storefront-ubuntu-link";

function showHoveredArrow(event: React.PointerEvent<HTMLDivElement>) {
  const stage = event.currentTarget;
  const target = event.target instanceof Element ? event.target : null;
  const arrow = target?.closest<HTMLButtonElement>(".storefront-slide-arrow");
  const control = target?.closest(slideControls);
  const show = event.pointerType === "mouse" && !(control && !arrow && !control.matches(slideCanvasLinks));
  if (!show) {
    delete stage.dataset.hoverDirection;
    return;
  }
  const {left, width} = stage.getBoundingClientRect();
  const side = arrow?.dataset.direction ?? (event.clientX - left < width / 2 ? "prev" : "next");
  // This is transient CSS-only state; don't re-render the slide tree on pointer movement.
  if (stage.dataset.hoverDirection !== side) stage.dataset.hoverDirection = side;
}

interface Props {
  persianGoldGift?: boolean;
  jardinCampaign?: boolean;
  lead?: boolean;
  placement?: "offers";
  initialMobile?: boolean;
  slides: (Slide & { images: SlideImage[] })[];
  className?: string;
  promotions?: HeroPromotion[];
  dayFragrances?: FeaturedDayFragrance[];
  blackFriday?: boolean;
}
export const Carusel: FC<Props> = ({ slides, promotions = [], dayFragrances = [], blackFriday = false, persianGoldGift = false, jardinCampaign = false, lead = false, initialMobile = false, placement }) => {
  const sectionPromotions = placement === "offers";
  const showJardin = lead && jardinCampaign;
  const videoStart = Number(showJardin);
  const stageRef = useRef<HTMLDivElement>(null);
  const [offersVisible, setOffersVisible] = useState(false);
  useEffect(() => {
    const stage = stageRef.current;
    if (!sectionPromotions || !stage) return;
    if (!("IntersectionObserver" in window)) { setOffersVisible(true); return; }
    const observer = new IntersectionObserver(([entry]) => {
      setOffersVisible(entry.isIntersecting && entry.intersectionRatio >= 0.30);
    }, { threshold: [0, 0.30] });
    observer.observe(stage);
    return () => observer.disconnect();
  }, [sectionPromotions, promotions.length]);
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
    delay: (snaps) => {
      if (!lead) return snaps.map(() => 6000);
      const phone = window.matchMedia(MOBILE_STOREFRONT_REEL).matches;
      return snaps.map((_, index) => {
        if (showJardin && index === 0) return 16000;
        if (phone && index === videoStart) return 12000;
        return phone && index === videoStart + 1 ? 50000 : 6000;
      });
    },
    playOnInit: false, stopOnInteraction: true, stopOnFocusIn: true, stopOnMouseEnter: true,
  }), [lead, showJardin, videoStart]);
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
  const layout = useRef<{ hasReel: boolean; index: number } | null>(null);
  const viewport = useSyncExternalStore(watchPhone, readViewport, () => initialMobile ? "mobile" : "unknown");
  const hasMobileReel = lead && viewport === "mobile";
  const showUbuntu = hasMobileReel;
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
  const featuredCount=Number(showUbuntu)+Number(showJardin)+promotions.length+(showDay?1:0)+(showBlackFriday?1:0)+(showGift?1:0);
  const slideCount = featuredCount + visibleSlides.length + Number(hasMobileReel);
  useLayoutEffect(() => {
    if (!lead || !api || viewport === "unknown" || slideCount === 0) return;
    const previous = layout.current;
    if (previous?.hasReel === hasMobileReel) return;
    // Both videos are phone-only. Keep Jardin or the equivalent offer
    // across a resize, and move to the first offer if a video disappears.
    let nextIndex = previous?.index ?? 0;
    if (previous && previous.index >= videoStart) {
      nextIndex = videoStart + Math.max(0, previous.index - videoStart - 2 * Number(previous.hasReel)) + 2 * Number(hasMobileReel);
    }
    nextIndex = Math.min(slideCount - 1, nextIndex);
    layout.current = { hasReel: hasMobileReel, index: nextIndex };
    api.reInit({ startIndex: nextIndex });
    setSelected(nextIndex);
  }, [api, hasMobileReel, lead, slideCount, videoStart, viewport]);
  useEffect(()=>{
    if(!api) return;
    const update = () => {
      const index = api.selectedScrollSnap();
      if (layout.current) layout.current.index = index;
      setSelected(index);
    };
    update();
    // Embla emits play/stop before committing isPlaying(). The event itself is authoritative.
    const onAutoplayPlay = () => setPlaying(true);
    const onAutoplayStop = () => setPlaying(false);
    setPlaying(autoplayPlugin.isPlaying());
    api.on("autoplay:play", onAutoplayPlay);
    api.on("autoplay:stop", onAutoplayStop);
    api.on("select", update);
    api.on("reInit", update);
    return () => {
      api.off("select", update);
      api.off("reInit", update);
      api.off("autoplay:play", onAutoplayPlay);
      api.off("autoplay:stop", onAutoplayStop);
    };
  }, [api, autoplayPlugin]);
  useEffect(() => {
    if (!api) return;
    if (slideCount > 1 && (!sectionPromotions || offersVisible) && (requestedPlayback ?? motionAllowed)) autoplayPlugin.play();
    else autoplayPlugin.stop();
  }, [api, autoplayPlugin, motionAllowed, requestedPlayback, slideCount, sectionPromotions, offersVisible]);
  const stopSlideRotation = () => {
    setRequestedPlayback(false);
    autoplayPlugin.stop();
  };
  const goTo = (index: number) => {
    stopSlideRotation();
    api?.scrollTo(index, !motionAllowed);
  };
  if (!slideCount) {
    return null;
  }
  return (
    <Carousel className={lead ? "storefront-carousel storefront-carousel--lead" : sectionPromotions ? "storefront-carousel storefront-carousel--offers" : "storefront-carousel"}
      aria-label={sectionPromotions
        ? (locale === "ru" ? "Акции EURO PERFUME" : "Aktionen von EURO PERFUME")
        : (locale === "ru" ? "Предложения EURO PERFUME" : "Angebote von EURO PERFUME")}
      opts={{ loop: slideCount > 1, watchDrag: (_, event) => !(event.target instanceof Element && event.target.closest("button.jardin-fly")), breakpoints: { "(prefers-reduced-motion: reduce)": { duration: 0 } } }}
      setApi={setApi} plugins={[autoplayPlugin]}>
      <div ref={stageRef} className="relative storefront-carousel-stage"
        onPointerMove={lead && slideCount > 1 ? showHoveredArrow : undefined}
        onPointerLeave={lead ? event => { delete event.currentTarget.dataset.hoverDirection; } : undefined}>
      <CarouselContent className="storefront-slide-track items-stretch">
        {showJardin && <StorefrontSlide key="jardin-campaign" reelLabel="Jardin des Parfums">
          <JardinHero active={selected === 0} ru={locale === "ru"} onInteract={stopSlideRotation} />
        </StorefrontSlide>}
        {hasMobileReel && <StorefrontSlide key="storefront-brand-reel" isReel
          reelLabel={locale === "ru" ? "Видео EURO PERFUME" : "EURO PERFUME Video"}>
          <StorefrontMobileReel active={selected === videoStart} ru={locale === "ru"} onManualControl={stopSlideRotation} />
        </StorefrontSlide>}
        {showUbuntu && <StorefrontSlide key="storefront-ubuntu-unboxing"
          reelLabel={locale === "ru" ? "Распаковка Ubuntu" : "Ubuntu-Unboxing"}>
          <StorefrontUbuntuVideo active={selected === videoStart + Number(hasMobileReel)} ru={locale === "ru"} onManualControl={stopSlideRotation} />
        </StorefrontSlide>}
        {showGift && <StorefrontSlide key="persian-gold-gift"><PersianGoldHero active={selected === Number(showUbuntu) + videoStart + Number(hasMobileReel)}/></StorefrontSlide>}
        {showBlackFriday && <StorefrontSlide key="black-friday-2026"><BlackFridayHero/></StorefrontSlide>}
        {showDay && featured && <StorefrontSlide key="fragrance-week"><FragranceDayHero offer={featured}/></StorefrontSlide>}
        {promotions.map((promotion)=>(
          <StorefrontSlide key={promotion.slug}>
            <PromotionHero promotion={promotion}/>
          </StorefrontSlide>
        ))}
        {visibleSlides.map((slide, index) => {
          const image = slide.images.find((item) => item.language === language);
          const mobile = image?.mobileImg || image?.desctopImg;
          const desktop = image?.desctopImg || mobile;
          if (!mobile) return null;
          const first = lead && !hasMobileReel && featuredCount === 0 && index === 0;
          const picture = (background: boolean) => (
            <picture className={background ? "legacy-slide-backdrop" : "legacy-slide-art"} aria-hidden={background || undefined}>
              {desktop && <source media="(min-width: 768px)" srcSet={desktop} />}
              <img src={mobile} alt="" loading={first ? "eager" : "lazy"}
                fetchPriority={first && !background ? "high" : undefined} draggable={false} />
            </picture>
          );
          return (
            <StorefrontSlide key={slide.id}>
              <Link href={slide.href} className="storefront-legacy-link"
                aria-label={`${locale === "ru" ? "Открыть предложение" : "Angebot öffnen"} ${featuredCount + index + 1 + Number(hasMobileReel)}`}>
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
        <button type="button" data-direction="prev" className="storefront-slide-arrow storefront-slide-arrow-prev" onClick={() => goTo((selected - 1 + slideCount) % slideCount)} aria-label={locale === "ru" ? "Предыдущий слайд" : "Vorherige Folie"}>
          <ChevronLeft aria-hidden="true" />
        </button>
        <button type="button" data-direction="next" className="storefront-slide-arrow storefront-slide-arrow-next" onClick={() => goTo((selected + 1) % slideCount)} aria-label={locale === "ru" ? "Следующий слайд" : "Nächste Folie"}>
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

