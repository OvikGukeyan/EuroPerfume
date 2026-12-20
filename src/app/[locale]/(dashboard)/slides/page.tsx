import { DragAndDrop } from "@/src/shared/components";
import { prisma } from "@/prisma/prisma-client";
import { VideoDeviceSettings } from "@/src/shared/components/shared/create-video-slide-form";
import { SlideMediaPreview } from "@/src/shared/components/shared/slide-media-preview";
import { SlideLinkEditor } from "@/src/shared/components/shared/slide-link-editor";
import { BRAND_REEL_ASSET, BRAND_REEL_SLOT, UBUNTU_DEFAULT_LINK, UBUNTU_POSTER } from "@/src/shared/lib/admin-slide-link";
import { UBUNTU_VIDEO_ASSET, UBUNTU_VIDEO_SLOT } from "@/src/shared/lib/slide-video";
import { getLocale } from "next-intl/server";
import { getWeekFragrances } from "@/src/shared/server-lib/get-active-day-fragrance";
import { getUserSession } from "@/src/shared/server-lib/get-user-session";
import { redirect } from "next/navigation";
import { Link } from "@/src/i18n/navigation";

export default async function Slides() {
  // Unlike the storefront, the administrator should see expired/scheduled
  // entries and slides linked to products that are currently unavailable.
  if((await getUserSession())?.role!=="ADMIN") redirect("/not-auth");
  const [all,locale,weekOffers]=await Promise.all([
    prisma.slide.findMany({include:{images:true},orderBy:[{order:"asc"},{id:"asc"}]}),
    getLocale(),
    getWeekFragrances().catch(()=>[]),
  ]);
  const ru=locale==="ru";
  const ubuntu=all.find(slide=>slide.name===UBUNTU_VIDEO_SLOT && slide.location===1);
  const brand=all.find(slide=>slide.name===BRAND_REEL_SLOT && slide.location===1);
  const desktop=ubuntu?.images[0]?.desctopImg ?? "";
  const mobile=ubuntu ? ubuntu.images[0]?.mobileImg ?? "" : UBUNTU_VIDEO_ASSET;
  const managed=all.filter(slide=>![UBUNTU_VIDEO_SLOT,BRAND_REEL_SLOT].includes(slide.name));
  return (
    <div className="space-y-5 p-4">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-xl font-bold">{ru?"Слайды главной страницы":"Startseitenfolien"}</h1>
        <div className="flex flex-wrap gap-3">
          <Link className="rounded border px-3 py-2 text-sm" href="/create-slide/1">{ru?"Новый верхний слайд":"Neue obere Folie"}</Link>
          <Link className="rounded border px-3 py-2 text-sm" href="/create-slide/2">{ru?"Новый нижний слайд":"Neue untere Folie"}</Link>
        </div>
      </header>
      <section className="space-y-3 rounded border p-4">
        <h2 className="text-lg font-bold">Ubuntu · Video</h2>
        <div className="grid max-w-xl grid-cols-2 gap-3">
          <SlideMediaPreview label={ru?"Компьютер":"Desktop"} src={desktop} video/>
          <SlideMediaPreview label={ru?"Телефон":"Mobil"} src={mobile} portrait poster={mobile===UBUNTU_VIDEO_ASSET ? UBUNTU_POSTER : undefined} video/>
        </div>
        <SlideLinkEditor target="ubuntu" href={ubuntu?.href || UBUNTU_DEFAULT_LINK}/>
        <VideoDeviceSettings target="ubuntu" desktop={desktop} mobile={mobile} />
      </section>
      <section className="space-y-3 rounded border p-4">
        <h2 className="text-lg font-bold">Atkinsons · Shine Despite Everything</h2>
        <div className="max-w-xs"><SlideMediaPreview label={ru?"Телефон":"Mobil"} src={BRAND_REEL_ASSET} portrait poster="/images/promotions/atkinsons-shine-reel-poster.webp" video/></div>
        <SlideLinkEditor target="brand-reel" href={brand?.href ?? ""} suggested="/product/710"/>
      </section>
      <section className="space-y-2 rounded border p-4">
        <h2 className="text-lg font-bold">Jardin des Parfums</h2>
        <div className="max-w-xs"><SlideMediaPreview src="/jardin/canopy.webp" label="Jardin des Parfums"/></div>
        <p className="text-sm text-neutral-600">{ru?"Интерактивная акция. Бабочки открывают форму игры, обычной ссылки у слайда нет.":"Interaktive Aktion. Die Schmetterlinge öffnen das Spiel; die Folie hat keinen normalen Link."}</p>
        <Link href="/campaigns" className="text-sm underline">{ru?"Управление акциями":"Aktionen verwalten"}</Link>
      </section>
      <section className="space-y-2 rounded border p-4">
        <h2 className="text-lg font-bold">{ru?"Аромат недели":"Duft der Woche"}</h2>
        <div className="grid max-w-xl grid-cols-2 gap-3">
          {weekOffers.slice(0,2).map(offer=><SlideMediaPreview key={offer.id} src={offer.image} label={`${offer.brand} · ${offer.name}`}/>)}
        </div>
        <Link href="/day-offer" className="text-sm underline">{ru?"Настройки товара недели":"Angebot der Woche verwalten"}</Link>
      </section>
      {managed.length ? <DragAndDrop slides={managed}/> : <p className="rounded border p-4 text-sm text-neutral-600">{ru?"Созданных вручную слайдов пока нет. Добавьте верхний или нижний слайд кнопками выше.":"Noch keine manuell erstellten Folien. Oben kann eine neue Folie angelegt werden."}</p>}
    </div>
  );
}
