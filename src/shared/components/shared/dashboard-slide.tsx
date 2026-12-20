"use client";
import React, { FC } from "react";
import { Title } from ".";
import { Button } from "..";
import { Trash2 } from "lucide-react";
import { Slide, SlideImage } from "@prisma/client";
import { useLocale } from "next-intl";
import { SlideMediaPreview } from "./slide-media-preview";
import { SlideLinkEditor } from "./slide-link-editor";
import {isManagedVideoSlide, VIDEO_SLIDE_PREFIX} from "@/src/shared/lib/slide-video";
import { VideoDeviceSettings } from "./create-video-slide-form";
import { deleteSlide } from "@/src/app/actions";
import { cn } from "@/src/lib/utils";
import { CSS } from "@dnd-kit/utilities";
import { useSortable } from "@dnd-kit/sortable";

type Props = {
  className?: string;
  slide: Slide & {images: SlideImage[]};
};

export const DeshboardSlide: FC<Props> = ({ className, slide }) => {
  const ru=useLocale()==="ru";
  const { attributes, listeners, setNodeRef, transform, transition } =
    useSortable({
      id: slide.id.toString(),
    });
  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };
  const onClickDelete = async () => {
    deleteSlide(slide.id);
  };
  const managed=isManagedVideoSlide(slide.name);
  const language=ru ? "RU" : "DE";
  const image=slide.images.find(item=>item.language===language) ?? slide.images[0];
  const now=Date.now();
  const state=slide.visibleUntil && +new Date(slide.visibleUntil)<=now ? (ru?"Завершён":"Abgelaufen") :
    slide.visibleFrom && +new Date(slide.visibleFrom)>now ? (ru?"Запланирован":"Geplant") : (ru?"Настроен":"Konfiguriert");
  const name=managed ? slide.name.slice(VIDEO_SLIDE_PREFIX.length) : slide.name;
  return (
    <div
      ref={setNodeRef}
      style={style}
      {...attributes}
      {...listeners}
      className={cn(
        "space-y-3 bg-white shadow p-4 rounded",
        className
      )}
    >
      <div className="flex items-center justify-between gap-3">
        <Title text={name} size="lg" className="font-bold"/>
        <span className="text-sm text-neutral-500">{state}</span>
      </div>
      {(managed ? [{language,desctopImg:image?.desctopImg,mobileImg:image?.mobileImg}] : slide.images.length ? slide.images : [{language,desctopImg:"",mobileImg:""}]).map((entry,index)=>
        <div key={index} className="grid max-w-xl grid-cols-2 gap-3" onPointerDown={event=>event.stopPropagation()}>
          <SlideMediaPreview label={`${entry.language} · ${ru?"Компьютер":"Desktop"}`} src={entry.desctopImg}/>
          <SlideMediaPreview label={`${entry.language} · ${ru?"Телефон":"Mobil"}`} src={entry.mobileImg} portrait/>
        </div>)}
      <SlideLinkEditor target={slide.id} href={slide.href}/>
      {managed ? <VideoDeviceSettings target={slide.id} desktop={image?.desctopImg ?? ""} mobile={image?.mobileImg ?? ""}/>
        : <Button onClick={onClickDelete} onPointerDown={event=>event.stopPropagation()} aria-label={ru?"Удалить слайд":"Folie löschen"}><Trash2 size={20}/></Button>}

    </div>
  );
};
