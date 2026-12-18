"use client";

import { Pause, Play } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "@/src/i18n/navigation";

const VIDEO = "/videos/ubuntu-unboxing.mp4";
const POSTER = "/images/promotions/ubuntu-unboxing-poster.webp";

export function StorefrontUbuntuVideo({active, ru, onManualControl}: {
  active: boolean;
  ru: boolean;
  onManualControl: () => void;
}) {
  const host = useRef<HTMLDivElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const wanted = useRef<boolean | null>(null);
  const [visible, setVisible] = useState(false);
  const [onScreen, setOnScreen] = useState(false);
  const [allowAutoplay, setAllowAutoplay] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [hasFrame, setHasFrame] = useState(false);
  const [failed, setFailed] = useState(false);
  const cta = ru ? "Попробовать Ubuntu" : "Ubuntu entdecken";

  const start = useCallback((autoplay: boolean) => {
    const media = video.current;
    if (!media) return;
    media.muted = true;
    media.defaultMuted = true;
    media.playsInline = true;
    media.setAttribute("webkit-playsinline", "");
    media.autoplay = autoplay;
    if (!media.getAttribute("src")) {
      media.preload = "auto";
      media.src = VIDEO;
    }
    void media.play().catch(() => setPlaying(!media.paused));
  }, []);

  useEffect(() => {
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const updateMotion = () => setAllowAutoplay(!motion.matches);
    const updateVisibility = () => setVisible(!document.hidden);
    updateMotion();
    updateVisibility();
    motion.addEventListener("change", updateMotion);
    document.addEventListener("visibilitychange", updateVisibility);
    return () => {
      motion.removeEventListener("change", updateMotion);
      document.removeEventListener("visibilitychange", updateVisibility);
    };
  }, []);

  useEffect(() => {
    const element = host.current;
    if (!element) return;
    if (!("IntersectionObserver" in window)) {
      setOnScreen(true);
      return;
    }
    const observer = new IntersectionObserver(
      ([entry]) => setOnScreen(entry.isIntersecting && entry.intersectionRatio >= 0.22),
      {threshold: [0, 0.22]},
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const media = video.current;
    if (!media) return;
    if (active && onScreen && visible && !failed && (wanted.current ?? allowAutoplay)) {
      start(wanted.current === null);
    } else {
      media.autoplay = false;
      media.pause();
    }
  }, [active, allowAutoplay, failed, onScreen, start, visible]);

  useEffect(() => {
    const media = video.current;
    return () => {
      if (media?.getAttribute("src")) {
        media.pause();
        media.removeAttribute("src");
        media.load();
      }
    };
  }, []);

  const toggle = () => {
    const media = video.current;
    if (!media || !active) return;
    onManualControl();
    if (media.paused) {
      wanted.current = true;
      start(false);
    } else {
      wanted.current = false;
      media.autoplay = false;
      media.pause();
    }
  };

  return <div ref={host} className="storefront-ubuntu" data-active={active}>
    <video ref={video} muted playsInline loop tabIndex={-1} preload="none" poster={POSTER}
      aria-hidden="true" data-frame={hasFrame}
      onPlay={() => setPlaying(true)}
      onPlaying={() => setHasFrame(true)}
      onPause={() => setPlaying(false)}
      onError={() => {setHasFrame(false);setPlaying(false);setFailed(true);}} />
    <Link href="/product/713" prefetch={false} tabIndex={active ? undefined : -1}
      aria-label={cta} className="storefront-ubuntu-link">
      <span>{cta}</span>
    </Link>
    {active && !failed && <button type="button" className="storefront-ubuntu-toggle" onClick={toggle}
      aria-label={playing
        ? (ru ? "Приостановить видео Ubuntu" : "Ubuntu-Video pausieren")
        : (ru ? "Воспроизвести видео Ubuntu" : "Ubuntu-Video abspielen")}>
      {playing ? <Pause size={17} aria-hidden="true" /> : <Play size={17} aria-hidden="true" />}
    </button>}
  </div>;
}
