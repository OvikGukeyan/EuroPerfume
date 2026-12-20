import "server-only";
import { prisma } from "@/prisma/prisma-client";
import weekArtworkManifest from "../lib/week-artwork-manifest.json";
import { findWeekArtwork, type WeekArtwork } from "../lib/week-artwork";
import { offerPrices } from "@/src/shared/lib/day-offer";
import { offerWeekSlots } from "@/src/shared/lib/day-offer-week";

export type FeaturedDayFragrance = {
  id:number; name:string; brand:string; image:string;
  startsAt:string; endsAt:string;
  regularPriceBasis:number; salePriceBasis:number; volume:number;
  href:string; artwork?:WeekArtwork;
};

/** Return the live and next-week offer so the client can switch at midnight without a page reload. */
export async function getWeekFragrances():Promise<FeaturedDayFragrance[]> {
  const now=new Date(),slots=offerWeekSlots(now);
  const products=await prisma.product.findMany({
    where:{
      available:true,bottleParentId:null,
      dayOfferStartsAt:{lt:slots.next.end},
      dayOfferEndsAt:{gt:now},
      productGroup:{onTap:true}
    },
    include:{brand:true,productGroup:true},
    orderBy:{dayOfferStartsAt:"asc"}
  });
  const episodes=products.map(p=>({id:p.id,startsAt:p.dayOfferStartsAt!.toISOString(),endsAt:p.dayOfferEndsAt!.toISOString()}));
  return products.map((p,index)=>{
    const volume=5;
    // Price at the effective start; future offers are still discounted in their previews.
    const pricingTime=Math.max(now.getTime(),p.dayOfferStartsAt!.getTime());
    const prices=offerPrices({price:Number(p.price),discountPrice:p.discountPrice?Number(p.discountPrice):undefined,dayOfferStartsAt:p.dayOfferStartsAt,dayOfferEndsAt:p.dayOfferEndsAt},volume,true,pricingTime,false);
    return {
      id:p.id,name:p.name.trim(),brand:p.brand.name,
      image:p.imageUrl[0]||"",startsAt:p.dayOfferStartsAt!.toISOString(),
      endsAt:p.dayOfferEndsAt!.toISOString(),volume,
      regularPriceBasis:prices.regular,salePriceBasis:prices.effective,
      href:"/product/"+p.id,artwork:findWeekArtwork(episodes[index],weekArtworkManifest)
    };
  });
}
