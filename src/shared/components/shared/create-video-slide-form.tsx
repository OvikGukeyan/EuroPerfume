"use client";
import {ChosenSlidePreview} from "./slide-media-preview";
import {normalizeSlideLink} from "@/src/shared/lib/admin-slide-link";
import {useEffect,useState} from "react";
import {useLocale} from "next-intl";
import {useRouter} from "@/src/i18n/navigation";
import {changeSlideVideo,discardSlideVideo,finishSlideVideo,prepareSlideVideo,publishVideoSlide,uploadSlideVideoPart} from "@/src/app/slide-video-actions";
import {MAX_SLIDE_VIDEO_BYTES,SLIDE_VIDEO_CHUNK_BYTES} from "@/src/shared/lib/slide-video";

async function upload(file:File) {
  const plausible = file?.type==="video/mp4" || (/\.mp4$/i.test(file?.name ?? "") && (!file.type || file.type==="application/octet-stream"));
  if(!file || !plausible || file.size<32 || file.size>MAX_SLIDE_VIDEO_BYTES ||
      (await file.slice(4,8).text())!=="ftyp") throw new Error("FORMAT");
  const id=await prepareSlideVideo(file.size);
  try {
    for(let offset=0,part=0;offset<file.size;offset+=SLIDE_VIDEO_CHUNK_BYTES,part++){
      const data=new FormData();
      data.set("chunk",file.slice(offset,offset+SLIDE_VIDEO_CHUNK_BYTES,"application/octet-stream"),"chunk.bin");
      await uploadSlideVideoPart(id,part,data);
    }
    await finishSlideVideo(id);
    return id;
  } catch(error) {
    await discardSlideVideo(id).catch(()=>{});
    throw error;
  }

}
export function CreateVideoSlideForm({location}:{location:string}) {
  const ru=useLocale()==="ru";
  const router=useRouter();
  const [ready,setReady]=useState(false);
  useEffect(()=>setReady(true),[]);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");
  const [files,setFiles]=useState<Partial<Record<"desktop"|"mobile",File>>>({});
  return <form className="flex flex-col items-start gap-4 py-4" onSubmit={async e=>{
    e.preventDefault();
    if(!ready||busy)return;
    const form=new FormData(e.currentTarget);
    const href=normalizeSlideLink(form.get("href"));
    if(!href){setError(ru?"Укажите внутреннюю ссылку магазина.":"Bitte einen internen Shop-Link eingeben.");return;}
    setBusy(true);setError("");
    let desktop: string|undefined, mobile: string|undefined;
    try{
      const landscape=form.get("desktop") as File;
      const portrait=form.get("mobile") as File;
      if(!landscape.size && !portrait.size) throw new Error("FORMAT");
      desktop=landscape.size ? await upload(landscape) : undefined;
      mobile=portrait.size ? await upload(portrait) : undefined;
      await publishVideoSlide({name:String(form.get("name")),href,location:Number(location),desktop,mobile});
      router.push("/slides");router.refresh();
    }catch(cause){
      await Promise.all([desktop,mobile].filter(id=>id!==undefined).map(id=>discardSlideVideo(id).catch(()=>{})));
      setError(cause instanceof Error && cause.message==="FORMAT"
        ? (ru?"Выберите MP4 до 20 МБ хотя бы для одного устройства.":"Bitte für mindestens ein Gerät eine MP4-Datei bis 20 MB auswählen.")
        : (ru?"Не удалось загрузить видео. Слайд не опубликован.":"Video konnte nicht geladen werden. Keine Folie veröffentlicht."));
    }finally{setBusy(false);}
  }}>
    <label className="flex flex-col gap-1">{ru?"Название":"Name"}<input name="name" required maxLength={140} className="border rounded p-2"/></label>
    <label className="flex flex-col gap-1">{ru?"Видео для компьютера (широкое 16:9)":"Desktopvideo (quer, 16:9)"}<input disabled={!ready||busy} type="file" accept=".mp4,video/mp4" name="desktop" onChange={event=>setFiles(current=>({...current,desktop:event.target.files?.[0]}))}/><ChosenSlidePreview label={ru?"Предпросмотр для компьютера":"Desktop-Vorschau"} file={files.desktop} video/></label>
    <label className="flex flex-col gap-1">{ru?"Видео для телефона (вертикальное 9:16)":"Mobilvideo (hochkant, 9:16)"}<input disabled={!ready||busy} type="file" accept=".mp4,video/mp4" name="mobile" onChange={event=>setFiles(current=>({...current,mobile:event.target.files?.[0]}))}/><ChosenSlidePreview label={ru?"Предпросмотр для телефона":"Mobilvorschau"} file={files.mobile} video portrait/></label>
    <label className="flex flex-col gap-1">{ru?"Ссылка магазина":"Shop-Link"}<input required name="href" placeholder="/product/713" className="border rounded p-2"/></label>
    <p className="text-sm text-neutral-500">{ru?"MP4, до 20 МБ на файл. Видео запустится без звука.":"MP4, bis zu 20 MB je Datei. Das Video startet stumm."}</p>
    {error&&<p role="alert" className="text-sm text-red-700">{error}</p>}
    <button type="submit" className="rounded bg-black p-2 text-white disabled:opacity-50" disabled={!ready||busy}>{busy?(ru?"Загрузка…":"Upload…"):(ru?"Опубликовать видеослайд":"Videofolie veröffentlichen")}</button>
  </form>;
}

export function VideoDeviceSettings({target,desktop,mobile}:{target:number|"ubuntu";desktop:string;mobile:string}) {
  const ru=useLocale()==="ru";
  const router=useRouter();
  const [ready,setReady]=useState(false);
  useEffect(()=>setReady(true),[]);
  const [busy,setBusy]=useState(false);
  const [notice,setNotice]=useState("");
  const change=async (device:"desktop"|"mobile", file:File|null|"original-ubuntu") => {
    if(!ready||busy)return;
    setBusy(true);setNotice("");
    let staged:string|null=null;
    try {
      if(file instanceof File) staged=await upload(file);
      await changeSlideVideo(target,device,typeof file === "string" ? file : staged);
      setNotice(ru?"Сохранено.":"Gespeichert.");
      router.refresh();
    } catch {
      if(staged) await discardSlideVideo(staged).catch(()=>{});
      setNotice(ru?"Видео не изменилось. Проверьте формат и подключение хранилища.":"Video unverändert. Format und Speicherverbindung prüfen.");
    } finally {setBusy(false);}
  };
  return <section className="space-y-3" aria-label={ru?"Видео по устройствам":"Videos nach Gerät"}
    onPointerDown={event=>event.stopPropagation()}>
    {(["desktop","mobile"] as const).map(device=>{
      const source=device==="desktop"?desktop:mobile;
      const label=device==="desktop"?(ru?"Компьютер":"Desktop"):(ru?"Телефон":"Mobil");
      return <div key={device} className="space-y-2 border rounded p-3">
        <p><strong>{label}</strong> · {source ? (ru?"Видео включено":"Video aktiv") : (ru?"Без видео":"Kein Video")}</p>
        <form className="flex flex-wrap gap-2" onSubmit={event=>{
          event.preventDefault();
          const form=event.currentTarget;
          const file=new FormData(form).get("video");
          if(file instanceof File && file.size) void change(device,file).then(()=>form.reset());
        }}>
          <input required disabled={!ready||busy} type="file" accept=".mp4,video/mp4" name="video" aria-label={label} />
          <button type="submit" disabled={!ready||busy} className="underline">{source?(ru?"Заменить":"Ersetzen"):(ru?"Добавить":"Hinzufügen")}</button>
          {target==="ubuntu" && device==="mobile" && !source && <button type="button" disabled={!ready||busy} className="underline" onClick={()=>void change(device,"original-ubuntu")}>{ru?"Вернуть исходное видео":"Originalvideo wiederherstellen"}</button>}
          {source && <button type="button" disabled={!ready||busy} className="underline text-red-700" onClick={()=>void change(device,null)}>{ru?"Убрать":"Entfernen"}</button>}
        </form>
      </div>;
    })}
    {notice&&<p role="status">{notice}</p>}
  </section>;
}
