"use client";
import "./storefront-hero.css";
import { MOBILE_STOREFRONT_REEL, StorefrontMobileReel } from "./storefront-mobile-reel";
import { BRAND_REEL_SLOT, UBUNTU_DEFAULT_LINK } from "@/src/shared/lib/admin-slide-link";
import { StorefrontUbuntuVideo, type VideoSlideControl } from "./storefront-ubuntu-video";
import { isManagedVideoSlide, slideVideoForDevice, ubuntuVideoForDevice, UBUNTU_VIDEO_SLOT, VIDEO_SLIDE_PREFIX } from "@/src/shared/lib/slide-video";
import { JardinHero } from "./jardin-hero";
import { PersianGoldHero } from "./persian-gold-hero";
import { MontaleGiftHero } from "./montale-gift-hero";
import { remapStorefrontLeadIndex, type LeadLayout } from "@/src/shared/lib/storefront-lead-index";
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
  montaleGift?: boolean;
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
export const Carusel: FC<Props> = ({ slides, promotions = [], dayFragrances = [], blackFriday = false, persianGoldGift = false, montaleGift = false, jardinCampaign = false, lead = false, initialMobile = false, placement }) => {
  const sectionPromotions = placement === "offers";
  const showJardin = lead && jardinCampaign;
  const [montaleEnded,setMontaleEnded] = useState(false);
  useEffect(() => {
    if (!montaleGift || montaleEnded) return;
    const controller = new AbortController();
    let pending = false;
    const check = async () => {
      if (pending || document.hidden) return;
      pending = true;
      try {
        const response = await fetch("/api/montale-gift", {cache:"no-store", signal:controller.signal});
        if (!response.ok) return;
        const {state} = await response.json();
        if (!controller.signal.aborted && (state === "exhausted" || state === "off")) setMontaleEnded(true);
      } catch {
        // A temporary network error does not invent an allocation status.
      } finally { pending = false; }
    };
    void check();
    const timer = window.setInterval(check,10_000);
    document.addEventListener("visibilitychange",check);
    return () => {
      controller.abort();
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange",check);
    };
  },[montaleGift,montaleEnded]);
  const showMontale = lead && montaleGift && !montaleEnded;
  const jardinIndex = Number(showMontale);
  const videoStart = jardinIndex + Number(showJardin);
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
  const viewport = useSyncExternalStore(watchPhone, readViewport, () => initialMobile ? "mobile" : "unknown");
  const isMobile = viewport === "mobile";
  const hasMobileReel = lead && isMobile;
  const locale = useLocale();
  const language = locale === "de" ? Languages.DE : Languages.RU;
  const brandLink=slides.find(slide=>slide.name===BRAND_REEL_SLOT && slide.location===1)?.href;
  const ubuntuSlot = slides.find(slide => slide.name === UBUNTU_VIDEO_SLOT && slide.location === 1);
  const ubuntuImage = ubuntuSlot?.images.find(image => image.language === language);
  const ubuntuSource = ubuntuVideoForDevice(viewport,ubuntuSlot ? ubuntuImage ?? null : undefined);
  const hasUbuntu = lead && Boolean(ubuntuSource);
  const ubuntuIndex = videoStart + Number(hasMobileReel);
  const now = useDayOfferClock([{dayOfferStartsAt:BLACK_FRIDAY.bannerStartsAt,dayOfferEndsAt:BLACK_FRIDAY.endsAt},...slides.map(s=>({dayOfferStartsAt:s.visibleFrom,dayOfferEndsAt:s.visibleUntil})),...dayFragrances.map(f=>({dayOfferStartsAt:f.startsAt,dayOfferEndsAt:f.endsAt}))]);
  const visibleSlides = slides.filter(slide =>
    slide.name !== UBUNTU_VIDEO_SLOT && slide.name !== BRAND_REEL_SLOT &&
    (!slide.visibleFrom || new Date(slide.visibleFrom).getTime() <= now) &&
    (!slide.visibleUntil || new Date(slide.visibleUntil).getTime() > now) &&
    slide.images.some(image => image.language === language && (isManagedVideoSlide(slide.name)
      ? slideVideoForDevice(viewport,image)
      : (image.mobileImg || image.desctopImg))),
  );
  const featured=dayFragrances.find(f=>dayOfferActive({dayOfferStartsAt:f.startsAt,dayOfferEndsAt:f.endsAt},now));
  const showDay=Boolean(featured);
  const showBlackFriday = blackFriday && blackFridayBannerVisible(now);
  const featuredCount=Number(showMontale)+Number(hasUbuntu)+Number(showJardin)+promotions.length+(showDay?1:0)+(showBlackFriday?1:0)+(showGift?1:0);
  const slideCount = featuredCount + visibleSlides.length + Number(hasMobileReel);
  const managedTimingKey=visibleSlides.flatMap((slide,index)=>isManagedVideoSlide(slide.name)
    ? [featuredCount + Number(hasMobileReel) + index] : []).join(",");
  const timing=useRef({showMontale,showJardin,jardinIndex,videoStart,hasMobileReel,hasUbuntu,ubuntuIndex,managedTimingKey});
  useLayoutEffect(()=>{
    timing.current={showMontale,showJardin,jardinIndex,videoStart,hasMobileReel,hasUbuntu,ubuntuIndex,managedTimingKey};
  },[showMontale,showJardin,jardinIndex,videoStart,hasMobileReel,hasUbuntu,ubuntuIndex,managedTimingKey]);
  // One instance for Embla's entire lifecycle. A freshly created autoplay
  // plugin cannot be played before Embla initializes its internal engine.
  const autoplayPlugin = useMemo(() => Autoplay({
    delay: (snaps) => {
      const current=timing.current;
      const managedTiming=new Set(current.managedTimingKey ? current.managedTimingKey.split(",").map(Number) : []);
      return snaps.map((_, index) => {
        if (current.showMontale && index === 0) return 10000;
        if (current.showJardin && index === current.jardinIndex) return 16000;
        if (current.hasMobileReel && index === current.videoStart) return 12000;
        if (current.hasUbuntu && index === current.ubuntuIndex) return 50000;
        return managedTiming.has(index) ? 24000 : 6000;
      });
    },
    playOnInit: false, stopOnInteraction: true, stopOnFocusIn: true, stopOnMouseEnter: true,
  }), []);
  const [motionAllowed, setMotionAllowed] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [videoPlaying, setVideoPlaying] = useState(false);
  const activeVideoControl = useRef<VideoSlideControl | null>(null);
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
  const videoSelected = (hasMobileReel && selected === videoStart) || (hasUbuntu && selected === ubuntuIndex) || managedTimingKey.split(",").some(index => index !== "" && Number(index) === selected);
  const soleMontale = showMontale && slideCount === 1;
  const controlsPlaying = playing || (videoSelected && videoPlaying) || (soleMontale && (requestedPlayback ?? motionAllowed));
  const layout = useRef<(LeadLayout & {index:number; timingKey:string}) | null>(null);
  const timingKey=[Number(showMontale),Number(showJardin),Number(hasMobileReel),Number(hasUbuntu),managedTimingKey].join(":");
  useLayoutEffect(() => {
    if (!api || viewport === "unknown" || slideCount === 0) return;
    const previous = layout.current;
    if (previous?.timingKey === timingKey || (!lead && !previous && !managedTimingKey)) return;
    const nextLayout = {hasMontale:showMontale,hasJardin:showJardin,hasReel:hasMobileReel,hasUbuntu};
    const nextIndex = previous ? remapStorefrontLeadIndex(previous,nextLayout,slideCount) : 0;
    layout.current = {...nextLayout,index:nextIndex,timingKey};
    api.reInit({ startIndex: nextIndex });
    setSelected(nextIndex);
  }, [api, hasMobileReel, hasUbuntu, lead, managedTimingKey, slideCount, timingKey, ubuntuIndex, videoStart, viewport, showMontale, showJardin, jardinIndex]);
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
  }, [api, autoplayPlugin, motionAllowed, requestedPlayback, slideCount, sectionPromotions, offersVisible, timingKey]);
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
        {showMontale && <StorefrontSlide key="montale-mukhallat-gift" reelLabel="Montale Mukhallat">
          <MontaleGiftHero active={selected === 0} playing={(requestedPlayback ?? motionAllowed) && (playing || slideCount===1)} ru={locale === "ru"}/>
        </StorefrontSlide>}
        {showJardin && <StorefrontSlide key="jardin-campaign" reelLabel="Jardin des Parfums">
          <JardinHero active={selected === jardinIndex} ru={locale === "ru"} onInteract={stopSlideRotation} />
        </StorefrontSlide>}
        {hasMobileReel && <StorefrontSlide key="storefront-brand-reel" isReel
          reelLabel={locale === "ru" ? "Видео EURO PERFUME" : "EURO PERFUME Video"}>
          <StorefrontMobileReel href={brandLink} active={selected === videoStart} ru={locale === "ru"} controlRef={activeVideoControl} onPlaybackChange={setVideoPlaying} />
        </StorefrontSlide>}
        {hasUbuntu && ubuntuSource && <StorefrontSlide key="storefront-ubuntu-unboxing"
          reelLabel={locale === "ru" ? "Распаковка Ubuntu" : "Ubuntu-Unboxing"}>
          <StorefrontUbuntuVideo key={ubuntuSource} source={ubuntuSource} active={selected === ubuntuIndex} href={ubuntuSlot?.href || UBUNTU_DEFAULT_LINK} ru={locale === "ru"} controlRef={activeVideoControl} onPlaybackChange={setVideoPlaying} />
        </StorefrontSlide>}
        {showGift && <StorefrontSlide key="persian-gold-gift"><PersianGoldHero active={selected === Number(hasUbuntu) + videoStart + Number(hasMobileReel)}/></StorefrontSlide>}
        {showBlackFriday && <StorefrontSlide key="black-friday-2026"><BlackFridayHero/></StorefrontSlide>}
        {showDay && featured && <StorefrontSlide key="fragrance-week"><FragranceDayHero offer={featured}/></StorefrontSlide>}
        {promotions.map((promotion)=>(
          <StorefrontSlide key={promotion.slug}>
            <PromotionHero promotion={promotion}/>
          </StorefrontSlide>
        ))}
        {visibleSlides.map((slide, index) => {
          const image = slide.images.find((item) => item.language === language);
          if (isManagedVideoSlide(slide.name)) {
            const source=slideVideoForDevice(viewport,image);
            const name=slide.name.slice(VIDEO_SLIDE_PREFIX.length);
            return source ? <StorefrontSlide key={slide.id} reelLabel={name}>
              <StorefrontUbuntuVideo key={source} source={source} active={selected === featuredCount + Number(hasMobileReel) + index}
                ru={locale === "ru"} href={slide.href} controlRef={activeVideoControl} onPlaybackChange={setVideoPlaying} />
            </StorefrontSlide> : null;
          }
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
      {(slideCount > 1 || videoSelected || soleMontale) && (
        <nav aria-label={locale === "ru" ? "Выбор слайда" : "Folienauswahl"} className="storefront-slide-controls">
          {Array.from({ length: slideCount }, (_, index) => (
            <button key={index} type="button" onClick={() => goTo(index)} aria-label={`${locale === "ru" ? "Слайд" : "Folie"} ${index + 1} ${locale === "ru" ? "из" : "von"} ${slideCount}`} aria-current={selected === index ? "true" : undefined} className="storefront-slide-dot">
              <span aria-hidden="true" />
            </button>
          ))}
          <button type="button" className="storefront-slide-autoplay"
            onClick={() => {
              if (videoSelected) activeVideoControl.current?.(!controlsPlaying);
              setRequestedPlayback(!controlsPlaying);
              if (controlsPlaying) autoplayPlugin.stop();
              else if (slideCount > 1) autoplayPlugin.play();
            }}
            aria-label={videoSelected
              ? (controlsPlaying ? (locale === "ru" ? "Приостановить видео и слайды" : "Video und Diashow pausieren")
                : (locale === "ru" ? "Воспроизвести видео" : "Video abspielen"))
              : soleMontale ? (controlsPlaying ? (locale === "ru" ? "Приостановить анимацию" : "Animation pausieren") : (locale === "ru" ? "Запустить анимацию" : "Animation starten"))
                : (controlsPlaying ? (locale === "ru" ? "Приостановить слайды" : "Diashow pausieren")
                : (locale === "ru" ? "Запустить слайды" : "Diashow starten"))}>
            {controlsPlaying ? <Pause size={15} aria-hidden="true" /> : <Play size={15} aria-hidden="true" />}
          </button>
        </nav>
      )}
      </div>
    </Carousel>
  );
};

