"use server";

import {UserRole} from "@prisma/client";
import {revalidatePath} from "next/cache";
import {prisma} from "@/prisma/prisma-client";
import {BRAND_REEL_SLOT,normalizeSlideLink,UBUNTU_DEFAULT_LINK} from "../shared/lib/admin-slide-link";
import {UBUNTU_VIDEO_ASSET,UBUNTU_VIDEO_SLOT} from "../shared/lib/slide-video";
import {getUserSession} from "../shared/server-lib/get-user-session";

export async function saveSlideLink(target:number|"ubuntu"|"brand-reel", input:string){
  const account=await getUserSession();
  if(account?.role!==UserRole.ADMIN) return {ok:false};
  const reserved=target==="ubuntu" ? UBUNTU_VIDEO_SLOT : target==="brand-reel" ? BRAND_REEL_SLOT : null;
  const reset=Boolean(reserved && typeof input==="string" && !input.trim());
  const href=reset ? (target==="ubuntu" ? UBUNTU_DEFAULT_LINK : "") : normalizeSlideLink(input);
  if(href===null) return {ok:false};
  if(reserved){
    await prisma.$transaction(async tx=>{
      const key=target==="ubuntu" ? -1 : -3;
      await tx.$queryRaw`SELECT 1::integer FROM pg_advisory_xact_lock(124734851::int, ${key}::int)`;
      const old=await tx.slide.findFirst({where:{name:reserved,location:1},select:{id:true}});
      if(old) await tx.slide.update({where:{id:old.id},data:{href}});
      else if(!reset) await tx.slide.create({data:{name:reserved,location:1,href,
        images:target==="ubuntu" ? {create:(["RU","DE"] as const).map(language=>({language,mobileImg:UBUNTU_VIDEO_ASSET,desctopImg:""}))}:undefined}});
    });
  }else if(typeof target==="number" && Number.isSafeInteger(target) && target>0){
    const changed=await prisma.slide.updateMany({where:{id:target,name:{notIn:[UBUNTU_VIDEO_SLOT,BRAND_REEL_SLOT]}},data:{href}});
    if(!changed.count) return {ok:false};
  }else return {ok:false};
  revalidatePath("/[locale]/slides","page");
  revalidatePath("/[locale]","page");
  return {ok:true};
}
