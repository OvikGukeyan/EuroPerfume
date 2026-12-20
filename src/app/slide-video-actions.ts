"use server";

import { normalizeSlideLink, UBUNTU_DEFAULT_LINK } from "../shared/lib/admin-slide-link";
import { randomUUID } from "node:crypto";
import { Languages, UserRole } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { prisma } from "@/prisma/prisma-client";
import { appendVideoChunk, beginVideoAsset, cancelUnpublishedVideo, finalizeVideoAsset, markDetachedVideo, publishVideoAssets } from "../shared/server-lib/slide-video-db";
import { getUserSession } from "../shared/server-lib/get-user-session";
import { isManagedVideoSlide, isSlideVideoAssetId, SLIDE_VIDEO_CHUNK_BYTES, slideVideoAssetPath, UBUNTU_VIDEO_ASSET, UBUNTU_VIDEO_SLOT, VIDEO_SLIDE_PREFIX } from "../shared/lib/slide-video";

async function requireAdmin() {
  const account = await getUserSession();
  const id = Number(account?.id);
  if (account?.role !== UserRole.ADMIN || !Number.isSafeInteger(id) || id<1) throw new Error("Access denied");
  return id;
}

export async function prepareSlideVideo(size: number) {
  const owner=await requireAdmin();
  const id=randomUUID();
  await beginVideoAsset(owner,id,size);
  return id;
}

export async function uploadSlideVideoPart(id:string,part:number,form:FormData) {
  const owner=await requireAdmin();
  const blob=form.get("chunk");
  if (!(blob instanceof Blob) || blob.type!=="application/octet-stream" || blob.size<1 || blob.size>SLIDE_VIDEO_CHUNK_BYTES) throw new Error("INVALID_CHUNK");
  await appendVideoChunk(owner,id,part,new Uint8Array(await blob.arrayBuffer()));
}

export async function finishSlideVideo(id:string) {
  const owner=await requireAdmin();
  await finalizeVideoAsset(owner,id);
}

export async function discardSlideVideo(id:string) {
  const owner=await requireAdmin();
  await cancelUnpublishedVideo(owner,id);
}

function refreshSlides() {
  revalidatePath("/[locale]/slides","page");
  revalidatePath("/[locale]","page");
}

function localizedImages(desktop: string, mobile: string) {
  return [Languages.RU, Languages.DE].map(language=>({language,desctopImg:desktop,mobileImg:mobile}));
}

export async function publishVideoSlide(input:{name:string; href:string; location:number; desktop?:string; mobile?:string}) {
  const owner=await requireAdmin();
  const name = input.name?.trim();
  const href = normalizeSlideLink(input.href);
  if (!name || name.length>140 || !href ||
      ![1,2].includes(input.location) || (!input.desktop && !input.mobile)) throw new Error("INVALID_SLIDE");
  const ids=[input.desktop,input.mobile].filter((value):value is string=>Boolean(value));
  if(!ids.every(isSlideVideoAssetId)) throw new Error("INVALID_SLIDE");
  const desktop=input.desktop ? slideVideoAssetPath(input.desktop) : "";
  const mobile=input.mobile ? slideVideoAssetPath(input.mobile) : "";
  await prisma.$transaction(async tx=>{
    await publishVideoAssets(tx,owner,ids);
    await tx.slide.create({data:{name:VIDEO_SLIDE_PREFIX+name,href,location:input.location,images:{create:localizedImages(desktop,mobile)}}});
  });
  refreshSlides();
}

export async function changeSlideVideo(target: number | "ubuntu", device: "desktop" | "mobile", file: string | null) {
  const owner=await requireAdmin();
  if ((target !== "ubuntu" && (!Number.isSafeInteger(target) || target <= 0)) ||
      (device !== "desktop" && device !== "mobile")) throw new Error("INVALID_SLIDE");

  // Removing detaches only the device variant and never deletes an asset.
  const restoreOriginal = file === "original-ubuntu" && target === "ubuntu" && device === "mobile";
  if(file!==null && !restoreOriginal && !isSlideVideoAssetId(file)) throw new Error("INVALID_SLIDE");
  const next=file===null ? "" : restoreOriginal ? UBUNTU_VIDEO_ASSET : slideVideoAssetPath(file);
  await prisma.$transaction(async tx => {
    const lockId = target === "ubuntu" ? -1 : target;
    await tx.$queryRaw`SELECT 1::integer AS locked FROM pg_advisory_xact_lock(124734851::int, ${lockId}::int)`;
    const slide = await tx.slide.findFirst({
      where:target === "ubuntu" ? {name:UBUNTU_VIDEO_SLOT,location:1} : {id:target},
      include:{images:true},
    });
    if (target !== "ubuntu" && (!slide || !isManagedVideoSlide(slide.name))) throw new Error("INVALID_SLIDE");

    // For Ubuntu only, absence of a settings row previously meant mobile-only.
    // Keep an explicit empty row if both versions are removed to prevent fallback.
    const old = slide?.images.find(image=>image.language===Languages.RU);
    const desktop = device === "desktop" ? next : old?.desctopImg ?? "";
    const mobile = device === "mobile" ? next : old?.mobileImg ?? (target === "ubuntu" && !slide ? UBUNTU_VIDEO_ASSET : "");
    const images = localizedImages(desktop,mobile);
    if(file!==null && !restoreOriginal) await publishVideoAssets(tx,owner,[file]);
    if (slide) await tx.slide.update({where:{id:slide.id},data:{images:{deleteMany:{},create:images}}});
    else if (target === "ubuntu") await tx.slide.create({data:{name:UBUNTU_VIDEO_SLOT,href:UBUNTU_DEFAULT_LINK,location:1,images:{create:images}}});
    const previous=device==="desktop" ? old?.desctopImg : old?.mobileImg;
    if(previous && previous!==next) await markDetachedVideo(tx,previous);
  });
  refreshSlides();
}
