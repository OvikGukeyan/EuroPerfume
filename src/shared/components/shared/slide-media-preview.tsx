"use client";
import {useEffect,useState} from "react";
import {useLocale} from "next-intl";
import {isSlideVideo} from "@/src/shared/lib/slide-video";

export function SlideMediaPreview({label,src,poster,video,portrait}:{label:string;src?:string;poster?:string;video?:boolean;portrait?:boolean}){
  const ru=useLocale()==="ru";
  const frame=portrait ? "mx-auto aspect-[9/16] max-h-56 w-auto max-w-full object-contain" : "aspect-video w-full object-contain";
  return <figure className="w-full min-w-0">
    <figcaption className="mb-1 text-xs text-neutral-600">{label}</figcaption>
    <div className="relative overflow-hidden rounded border bg-neutral-100">
      {src ? (video || isSlideVideo(src) ?
        <video title={label} aria-label={label} className={frame} src={src} poster={poster} controls muted playsInline preload="metadata"/>
        // Admin-only preview also supports locally chosen blob URLs.
        // eslint-disable-next-line @next/next/no-img-element
        : <img alt={label} className={frame} src={src} loading="lazy"/>)
        : <p className="grid aspect-video place-items-center text-xs text-neutral-500">{ru?"Нет файла":"Keine Datei"}</p>}
    </div>
  </figure>;
}

export function ChosenSlidePreview({file,label,video,portrait}:{file?:File;label:string;video?:boolean;portrait?:boolean}){
  const [src,setSrc]=useState<string>();
  useEffect(()=>{
    if(!file){setSrc(undefined);return;}
    const url=URL.createObjectURL(file);
    setSrc(url);
    return ()=>URL.revokeObjectURL(url);
  },[file]);
  return file && src ? <div className="max-w-72"><SlideMediaPreview src={src} label={label} video={video} portrait={portrait}/></div> : null;
}
