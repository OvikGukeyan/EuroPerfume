"use client";
import {ChosenSlidePreview} from "./slide-media-preview";
import {normalizeSlideLink} from "@/src/shared/lib/admin-slide-link";
import {useLocale} from "next-intl";
import React, { FC, useEffect, useState } from "react";
import { cn } from "../../lib/utils";
import { Title } from ".";
import { Label } from "../ui/label";
import { Button, Input } from "..";
import { imageCompressor } from "../../lib";
import { CreateVideoSlideForm } from "./create-video-slide-form";
import { createSlide } from "@/src/app/actions";

type Props = {
  className?: string;
  id: string;
};

export const CreateSlideForm: FC<Props> = ({ className, id }) => {
  const ru=useLocale()==="ru";
  const [files,setFiles]=useState<Partial<Record<string,File>>>({});
  const [error,setError]=useState("");
  const [ready,setReady]=useState(false);
  useEffect(()=>setReady(true),[]);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    try {
      e.preventDefault();
      const form = new FormData(e.currentTarget);
      const link=normalizeSlideLink(form.get("link"));
      if(!link){setError(ru?"Укажите внутреннюю ссылку магазина.":"Bitte einen internen Shop-Link eingeben.");return;}
      setError("");
      setLoading(true);
      const desctopImgRu = form.get("desctopImgRu") as File;
      const mobileImgRu = form.get("mobileImgRu") as File;
      const desctopImgDe = form.get("desctopImgDe") as File;
      const mobileImgDe = form.get("mobileImgDe") as File;

      const compressedDesctopImgRu = await imageCompressor(
        desctopImgRu,
        "image/webp"
      );
      const compressedMobileImgRu = await imageCompressor(
        mobileImgRu,
        "image/webp"
      );
      const compressedDesctopImgDe = await imageCompressor(
        desctopImgDe,
        "image/webp"
      );
      const compressedMobileImgDe = await imageCompressor(
        mobileImgDe,
        "image/webp"
      );

      const newFormData = new FormData();
      newFormData.append("name", form.get("name") as string);
      newFormData.append("link", link);
      newFormData.append("desctopImgRu", compressedDesctopImgRu);
      newFormData.append("mobileImgRu", compressedMobileImgRu);
      newFormData.append("desctopImgDe", compressedDesctopImgDe);
      newFormData.append("mobileImgDe", compressedMobileImgDe);
      newFormData.append("location", id);

      await createSlide(newFormData);
    } catch {
      setError(ru?"Не удалось загрузить изображения. Слайд не сохранён.":"Bilder konnten nicht geladen werden. Die Folie wurde nicht gespeichert.");
    } finally {
      setLoading(false);
    }
  };
  return (
    <div className={cn("px-10 mb-10", className)}>
      <Title className="mb-5" text={ru?"Новый слайд":"Neue Folie"} />
      <details className="mb-6 rounded border p-4"><summary className="cursor-pointer">Видео / Video</summary><CreateVideoSlideForm location={id}/></details>

      <form className="flex flex-col items-start gap-5" onSubmit={handleSubmit}>
        <div>
          <Label className=" text-lg" htmlFor="name">
            {ru?"Название":"Name"}
          </Label>
          <Input required id="name" name="name" className="mt-2" placeholder="Name" />
        </div>

        <div>
          <Label className=" text-lg" htmlFor="desctopImgRu">
            Desctop Image Ru
          </Label>
          <Input className="mt-2" required disabled={!ready||loading} type="file" accept="image/*" id="desctopImgRu" name="desctopImgRu" onChange={event=>setFiles(current=>({...current,desctopImgRu:event.target.files?.[0]}))} />
          <ChosenSlidePreview file={files.desctopImgRu} label="RU · Desktop"/>
        </div>

        <div>
          <Label className=" text-lg" htmlFor="mobileImgRu">
            Mobile Image Ru
          </Label>
          <Input className="mt-2" required disabled={!ready||loading} type="file" accept="image/*" id="mobileImgRu" name="mobileImgRu" onChange={event=>setFiles(current=>({...current,mobileImgRu:event.target.files?.[0]}))} />
          <ChosenSlidePreview file={files.mobileImgRu} label="RU · Mobil" portrait/>
        </div>

         <div>
          <Label  className=" text-lg" htmlFor="desctopImgDe">
            Desctop Image De
          </Label>
          <Input className="mt-2" required disabled={!ready||loading} type="file" accept="image/*" id="desctopImgDe" name="desctopImgDe" onChange={event=>setFiles(current=>({...current,desctopImgDe:event.target.files?.[0]}))} />
          <ChosenSlidePreview file={files.desctopImgDe} label="DE · Desktop"/>
        </div>

        <div>
          <Label className=" text-lg" htmlFor="mobileImgDe">
            Mobile Image De
          </Label>
          <Input className="mt-2" required disabled={!ready||loading} type="file" accept="image/*" id="mobileImgDe" name="mobileImgDe" onChange={event=>setFiles(current=>({...current,mobileImgDe:event.target.files?.[0]}))} />
          <ChosenSlidePreview file={files.mobileImgDe} label="DE · Mobil" portrait/>
        </div>

        <div>
          <Label className=" text-lg" htmlFor="link">
            {ru?"Ссылка магазина":"Shop-Link"}
          </Label>
          <Input required id="link" name="link" className="mt-2" placeholder="link" />
        </div>
        {error && <p role="alert">{error}</p>}
        <Button disabled={!ready||loading} loading={loading} type="submit">
          {ru?"Сохранить слайд":"Folie speichern"}
        </Button>
      </form>
    </div>
  );
};
