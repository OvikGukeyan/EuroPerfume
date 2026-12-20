import "@/src/shared/components/shared/storefront-hero.css";
import type {Metadata} from "next";
import {notFound} from "next/navigation";
import {WeeklyOfferPresentation} from "@/src/shared/components/shared/fragrance-day-hero";
import {offerWeekSlots} from "@/src/shared/lib/day-offer-week";
import {getUserSession} from "@/src/shared/server-lib/get-user-session";
import {getWeekFragrances} from "@/src/shared/server-lib/get-active-day-fragrance";

export const dynamic="force-dynamic";
export const metadata:Metadata={title:"Weekly fragrance preview",robots:{index:false,follow:false}};

export default async function DayOfferPreview({params}:{params:Promise<{locale:string}>}){
 if((await getUserSession())?.role!=="ADMIN")notFound();
 const {locale}=await params;
 const {next}=offerWeekSlots();
 const offer=(await getWeekFragrances()).find(item=>new Date(item.startsAt).getTime()===next.start.getTime() &&
  new Date(item.endsAt).getTime()===next.end.getTime());
 if(!offer)notFound();

 return <main className="storefront-carousel storefront-carousel--lead" data-weekly-preview>
  <div className="storefront-slide w-full"><div className="storefront-slide-frame">
   <WeeklyOfferPresentation offer={offer} now={Date.parse(offer.startsAt)} ru={locale==="ru"} openNewTab/>
  </div></div>
 </main>;
}
