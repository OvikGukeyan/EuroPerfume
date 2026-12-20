"use client";

import { useCallback, useEffect, useRef, useState, type MutableRefObject } from "react";
import type { VideoSlideControl } from "./storefront-ubuntu-video";

import { Link } from "@/src/i18n/navigation";
import { BRAND_REEL_ASSET, videoOfferLabel } from "@/src/shared/lib/admin-slide-link";
export const MOBILE_STOREFRONT_REEL = "(max-width: 767px)";

export function StorefrontMobileReel({
  active,
  href,
  ru,
  controlRef,
  onPlaybackChange,
}: {
  active: boolean;
  href?: string;
  ru: boolean;
  controlRef: MutableRefObject<VideoSlideControl | null>;
  onPlaybackChange: (playing: boolean) => void;
}) {
  const host = useRef<HTMLDivElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const wantsPlayback = useRef<boolean | null>(null);
  const [mobile, setMobile] = useState(false);
  const [onScreen, setOnScreen] = useState(false);
  const [pageVisible, setPageVisible] = useState(false);
  const [reduced, setReduced] = useState(false);
  const [showFrame, setShowFrame] = useState(false);

  const play = useCallback((autoplay: boolean) => {
    const media = video.current;
    if (!media) return;
    // Set these before assigning the source so Safari can use its inline
    // autoplay path. A direct Play tap runs this in the user gesture.
    media.muted = true;
    media.defaultMuted = true;
    media.playsInline = true;
    media.setAttribute("webkit-playsinline", "");
    media.autoplay = autoplay;
    if (!media.getAttribute("src")) {
      media.preload = "auto";
      media.src = BRAND_REEL_ASSET;
    }
    void media.play().catch(() => { if (active) onPlaybackChange(!media.paused); });
  }, [active, onPlaybackChange]);

  useEffect(() => {
    const phone = window.matchMedia(MOBILE_STOREFRONT_REEL);
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const changeViewport = () => setMobile(phone.matches);
    const changeMotion = () => setReduced(motion.matches);
    const changeVisibility = () => setPageVisible(!document.hidden);
    changeViewport();
    changeMotion();
    changeVisibility();
    phone.addEventListener("change", changeViewport);
    motion.addEventListener("change", changeMotion);
    document.addEventListener("visibilitychange", changeVisibility);
    return () => {
      phone.removeEventListener("change", changeViewport);
      motion.removeEventListener("change", changeMotion);
      document.removeEventListener("visibilitychange", changeVisibility);
    };
  }, []);

  useEffect(() => {
    const element = host.current;
    if (!mobile || !element) return;
    if (!("IntersectionObserver" in window)) { setOnScreen(true); return; }
    const observer = new IntersectionObserver(
      ([entry]) => setOnScreen(entry.isIntersecting && entry.intersectionRatio >= 0.22),
      { threshold: [0, 0.22] },
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, [mobile]);

  useEffect(() => {
    const media = video.current;
    if (!media) return;
    if (active && onScreen && pageVisible && (wantsPlayback.current ?? !reduced)) {
      play(wantsPlayback.current === null);
    } else {
      media.autoplay = false;
      media.pause();
    }
  }, [active, onScreen, pageVisible, play, reduced, mobile]);

  useEffect(() => {
    const media = video.current;
    return () => {
      if (media?.getAttribute("src")) {
        media.pause();
        media.removeAttribute("src");
        media.load();
      }
    };
  }, [mobile]);

  useEffect(() => {
    if (!active || !mobile) return;
    const playOrPause: VideoSlideControl = (shouldPlay) => {
      const media = video.current;
      if (!media) return;
      wantsPlayback.current = shouldPlay;
      if (shouldPlay) play(false);
      else {
        media.autoplay = false;
        media.pause();
      }
    };
    controlRef.current = playOrPause;
    return () => {
      if (controlRef.current === playOrPause) {
        controlRef.current = null;
        onPlaybackChange(false);
      }
    };
  }, [active, mobile, controlRef, onPlaybackChange, play]);

  return (
    <>
      <div className="storefront-mobile-reel" ref={host} aria-hidden="true">
        {mobile && (
          <video ref={video} muted playsInline loop preload="none" tabIndex={-1}
            data-frame={showFrame}
            onPlaying={() => { setShowFrame(true); if (active) onPlaybackChange(true); }}
            onPause={() => { if (active) onPlaybackChange(false); }}
            onError={() => { setShowFrame(false); if (active) onPlaybackChange(false); }} />
        )}
      </div>
      {mobile && href && <Link href={href} prefetch={false} tabIndex={active ? undefined : -1} className="storefront-ubuntu-link">
        <span>{videoOfferLabel(ru)}</span>
      </Link>}
    </>
  );
}
