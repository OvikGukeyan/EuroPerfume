"use client";

import { FC, useEffect, useRef, useState } from "react";

type Props = {
  videoUrl: string;
};

const POSTER_ROOT_MARGIN = "160px 0px";
const POSTER_VISIBILITY = 0.20;
const POSTER_TIMEOUT_MS = 12_000;

export const VideoWithPoster: FC<Props> = ({ videoUrl }) => {
  const [poster, setPoster] = useState<{ source: string; data: string } | null>(null);
  const [nearSource, setNearSource] = useState<string | null>(null);
  const [showVideo, setShowVideo] = useState(false);
  const tileRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const failedSource = useRef<string | null>(null);
  const posterUrl = poster?.source === videoUrl ? poster.data : null;

  useEffect(() => {
    const tile = tileRef.current;
    if (!tile || !videoUrl || posterUrl || showVideo || !("IntersectionObserver" in window)) return;
    // Vertical lead-in only. The carousel's own overflow clip also constrains
    // the intersection rectangle, so swiped-away horizontal tiles stay idle.
    const observer = new IntersectionObserver(([entry]) => {
      setNearSource(entry.isIntersecting && entry.intersectionRatio >= POSTER_VISIBILITY ? videoUrl : null);
    }, { rootMargin: POSTER_ROOT_MARGIN, threshold: [0, POSTER_VISIBILITY] });
    observer.observe(tile);
    return () => observer.disconnect();
  }, [posterUrl, showVideo, videoUrl]);

  useEffect(() => {
    if (!videoUrl || nearSource !== videoUrl || showVideo || posterUrl || failedSource.current === videoUrl) return;
    const media = document.createElement("video");
    let released = false;
    let seekStarted = false;
    let timer: ReturnType<typeof setTimeout> | undefined;

    const release = () => {
      if (released) return;
      released = true;
      clearTimeout(timer);
      media.removeEventListener("loadedmetadata", seekPoster);
      media.removeEventListener("loadeddata", capturePoster);
      media.removeEventListener("seeked", capturePoster);
      media.removeEventListener("error", fail);
      media.pause();
      media.removeAttribute("src");
      media.load();
    };

    const fail = () => {
      if (released) return;
      failedSource.current = videoUrl;
      release();
    };

    const capturePoster = () => {
      if (released || !seekStarted || media.seeking || media.readyState < HTMLMediaElement.HAVE_CURRENT_DATA) return;
      try {
        const canvas = document.createElement("canvas");
        canvas.width = media.videoWidth || 320;
        canvas.height = media.videoHeight || 180;
        const ctx = canvas.getContext("2d");
        if (!ctx) return fail();
        ctx.drawImage(media, 0, 0, canvas.width, canvas.height);
        const data = canvas.toDataURL("image/jpeg");
        if (!data.startsWith("data:image/jpeg")) return fail();
        release();
        setPoster({ source: videoUrl, data });
      } catch {
        fail();
      }
    };

    const seekPoster = () => {
      if (released) return;
      const duration = Number.isFinite(media.duration) && media.duration > 0 ? media.duration : 1;
      seekStarted = true;
      try {
        media.currentTime = Math.min(0.5, duration / 10);
        capturePoster();
      } catch {
        fail();
      }
    };

    media.crossOrigin = "anonymous";
    media.muted = true;
    media.playsInline = true;
    media.preload = "auto";
    media.addEventListener("loadedmetadata", seekPoster);
    media.addEventListener("loadeddata", capturePoster);
    media.addEventListener("seeked", capturePoster);
    media.addEventListener("error", fail);
    timer = setTimeout(fail, POSTER_TIMEOUT_MS);
    media.src = videoUrl;
    media.load();

    return release;
  }, [nearSource, posterUrl, showVideo, videoUrl]);

  const handleClick = () => {
    setShowVideo(true);
    setTimeout(() => {
      videoRef.current?.play();
    }, 50);
  };

  return (
    <div ref={tileRef} data-story-poster-tile className="relative w-full aspect-[9/16]">
      {!showVideo && posterUrl && (
        <img
          src={posterUrl}
          alt="video poster"
          className="w-full h-full object-cover cursor-pointer"
          onClick={handleClick}
        />
      )}

      {!showVideo && !posterUrl && (
        <div
          className="w-full h-full bg-black/70 cursor-pointer"
          onClick={handleClick}
        />
      )}

      {showVideo && (
        <video
          ref={videoRef}
          src={videoUrl}
          muted
          playsInline
          preload="auto"
          loop
          className="w-full h-full object-cover"
        />
      )}
    </div>
  );
};
