import "server-only";
import { Prisma } from "@prisma/client";
import { prisma } from "@/prisma/prisma-client";
import { isSlideVideoAssetId, MAX_SLIDE_VIDEO_BYTES, SLIDE_VIDEO_CHUNK_BYTES, slideVideoAssetPath } from "../lib/slide-video";

type Asset = {byte_size:number; bytes_uploaded:number; verified_at:Date|null; first_published_at:Date|null};
type Tx = Prisma.TransactionClient;
const detachedGraceDays = 30;
const pendingLifetime = 36; // hours
const maxPendingPerAdmin = 4;
const maxTotalVideoBytes = 256 * 1024 * 1024;
const maxTotalAssets = 64;

export async function beginVideoAsset(owner:number,id:string,size:number) {
  if (!Number.isSafeInteger(size) || size < 32 || size > MAX_SLIDE_VIDEO_BYTES) throw new Error("INVALID_SIZE");
  await prisma.$transaction(async tx=>{
    await tx.$queryRaw`SELECT 1::integer FROM pg_advisory_xact_lock(124734851::int, -2::int)`;
    await tx.$executeRaw`
      DELETE FROM europerfume_internal.slide_video_asset a WHERE a.id IN (
        SELECT id FROM europerfume_internal.slide_video_asset
        WHERE first_published_at IS NULL AND created_at < now() - (${pendingLifetime}::int * interval '1 hour')
        ORDER BY created_at LIMIT 12 FOR UPDATE SKIP LOCKED
      )`;
    await tx.$executeRaw`
      DELETE FROM europerfume_internal.slide_video_asset a WHERE a.id IN (
        SELECT v.id FROM europerfume_internal.slide_video_asset v
        WHERE v.detached_at < now() - (${detachedGraceDays}::int * interval '1 day')
          AND NOT EXISTS (
            SELECT 1 FROM public."SlideImage" i
            WHERE i."desctopImg"='/api/slide-video/' || v.id::text || '.mp4'
              OR i."mobileImg"='/api/slide-video/' || v.id::text || '.mp4'
          )
        ORDER BY v.detached_at LIMIT 12 FOR UPDATE SKIP LOCKED
      )`;
    const [stats]=await tx.$queryRaw<{total:number; owned_pending:number; allocated:bigint}[]>`
      SELECT count(*)::int AS total,
        count(*) FILTER (WHERE owner_id=${owner}::int AND first_published_at IS NULL)::int AS owned_pending,
        coalesce(sum(byte_size),0)::bigint AS allocated
      FROM europerfume_internal.slide_video_asset`;
    if (stats.total>=maxTotalAssets || stats.owned_pending>=maxPendingPerAdmin ||
        stats.allocated + BigInt(size)>BigInt(maxTotalVideoBytes)) throw new Error("UPLOAD_CAPACITY");
    await tx.$executeRaw`
      INSERT INTO europerfume_internal.slide_video_asset(id,owner_id,byte_size)
      VALUES (${id}::uuid,${owner}::int,${size}::int)`;
  });
}

async function ownAsset(tx:Tx,owner:number,id:string) {
  if (!isSlideVideoAssetId(id)) throw new Error("INVALID_VIDEO");
  const [asset] = await tx.$queryRaw<Asset[]>`
    SELECT byte_size,bytes_uploaded,verified_at,first_published_at FROM europerfume_internal.slide_video_asset
    WHERE id=${id}::uuid AND owner_id=${owner}::int FOR UPDATE`;
  if (!asset) throw new Error("INVALID_VIDEO");
  return asset;
}

export async function appendVideoChunk(owner:number,id:string,part:number,bytes:Uint8Array) {
  if (!Number.isSafeInteger(part) || part<0 || part>=Math.ceil(MAX_SLIDE_VIDEO_BYTES/SLIDE_VIDEO_CHUNK_BYTES) ||
      bytes.byteLength<1 || bytes.byteLength>SLIDE_VIDEO_CHUNK_BYTES) throw new Error("INVALID_CHUNK");
  await prisma.$transaction(async tx=>{
    const asset=await ownAsset(tx,owner,id);
    if (asset.verified_at) throw new Error("INVALID_CHUNK");
    const start=part*SLIDE_VIDEO_CHUNK_BYTES;
    const length=Math.min(SLIDE_VIDEO_CHUNK_BYTES,asset.byte_size-start);
    if (asset.bytes_uploaded!==start || length<=0 || bytes.byteLength!==length) throw new Error("INVALID_CHUNK");
    if (part===0 && String.fromCharCode(...bytes.slice(4,8))!=="ftyp") throw new Error("INVALID_MP4");
    await tx.$executeRaw`
      INSERT INTO europerfume_internal.slide_video_chunk(asset_id,chunk_index,data)
      VALUES (${id}::uuid,${part}::int,${bytes}::bytea)`;
    await tx.$executeRaw`UPDATE europerfume_internal.slide_video_asset SET bytes_uploaded=${start+length}::int WHERE id=${id}::uuid`;
  });
}
export async function cancelUnpublishedVideo(owner:number,id:string) {
  if (!isSlideVideoAssetId(id)) return;
  await prisma.$executeRaw`DELETE FROM europerfume_internal.slide_video_asset
    WHERE id=${id}::uuid AND owner_id=${owner}::int AND first_published_at IS NULL`;
}

export async function readVideoPart(client:Pick<Tx,"$queryRaw">, id:string, start:number, count:number) {
  const chunk=Math.floor(start/SLIDE_VIDEO_CHUNK_BYTES);
  const position=(start%SLIDE_VIDEO_CHUNK_BYTES)+1;
  const [row]=await client.$queryRaw<{data:Uint8Array}[]>`
    SELECT substring(data FROM ${position}::int FOR ${count}::int) AS data
    FROM europerfume_internal.slide_video_chunk
    WHERE asset_id=${id}::uuid AND chunk_index=${chunk}::int`;
  return row?.data;
}

async function readVideoHeader(tx:Tx,id:string,start:number,count:number) {
  const available=SLIDE_VIDEO_CHUNK_BYTES-start%SLIDE_VIDEO_CHUNK_BYTES;
  const first=await readVideoPart(tx,id,start,Math.min(available,count));
  if (!first) throw new Error("INVALID_MP4");
  if (first.byteLength>=count || available>=count) return Buffer.from(first);
  const second=await readVideoPart(tx,id,start+available,count-available);
  if (!second) throw new Error("INVALID_MP4");
  return Buffer.concat([first,second]);
}

export async function finalizeVideoAsset(owner:number,id:string) {
  await prisma.$transaction(async tx=>{
    const asset=await ownAsset(tx,owner,id);
    if (asset.verified_at) return;
    if (asset.bytes_uploaded!==asset.byte_size) throw new Error("VIDEO_INCOMPLETE");
    let offset=0, boxes=0, moov=false, mdat=false;
    while(offset<asset.byte_size){
      if (++boxes>128 || asset.byte_size-offset<8) throw new Error("INVALID_MP4");
      const header=await readVideoHeader(tx,id,offset,Math.min(16,asset.byte_size-offset));
      if (header.length<8) throw new Error("INVALID_MP4");
      let length=header.readUInt32BE(0);
      let minimum=8;
      if (length===1) {
        if(header.length<16) throw new Error("INVALID_MP4");
        const large=header.readBigUInt64BE(8);
        if(large>BigInt(asset.byte_size-offset)) throw new Error("INVALID_MP4");
        length=Number(large); minimum=16;
      } else if (length===0) length=asset.byte_size-offset;
      if (length<minimum || length>asset.byte_size-offset) throw new Error("INVALID_MP4");
      const kind=header.toString("ascii",4,8);
      if (offset===0) {
        // ISO BMFF file type box: 4-byte major, 4-byte minor, then 4-byte compatible brands.
        if (kind!=="ftyp" || length<minimum+8 || length>256 || (length-minimum)%4!==0) throw new Error("INVALID_MP4");
        const branding=await readVideoHeader(tx,id,minimum,length-minimum);
        const brands=[branding.toString("ascii",0,4)];
        for(let i=8;i+4<=branding.length;i+=4) brands.push(branding.toString("ascii",i,i+4));
        if(!brands.some(brand=>/^(iso[2-9m]|mp4[12]|avc1|M4V |MSNV|dash|cmf[cs])$/.test(brand))) throw new Error("INVALID_MP4");
      }
      if(kind==="moov" && length>=minimum+8) moov=true;
      if(kind==="mdat" && length>minimum) mdat=true;
      offset+=length;
    }
    if (!moov || !mdat) throw new Error("INVALID_MP4");
    await tx.$executeRaw`UPDATE europerfume_internal.slide_video_asset SET verified_at=now() WHERE id=${id}::uuid`;
  },{timeout:10000});
}

export async function publishVideoAssets(tx:Tx,owner:number,ids:string[]) {
  // Consistent ordering when two simultaneous calls share the same clips.
  for(const id of [...new Set(ids)].sort()){
    const asset=await ownAsset(tx,owner,id);
    if (!asset.verified_at) throw new Error("VIDEO_INCOMPLETE");
    await tx.$executeRaw`
      UPDATE europerfume_internal.slide_video_asset
      SET first_published_at=coalesce(first_published_at,now()),detached_at=NULL WHERE id=${id}::uuid`;
  }
}
export async function markDetachedVideo(tx:Tx,href:string) {
  const match=/^\/api\/slide-video\/([^/]+)\.mp4$/.exec(href);
  if (!isSlideVideoAssetId(match?.[1])) return;
  await tx.$executeRaw`
    UPDATE europerfume_internal.slide_video_asset
    SET detached_at=coalesce(detached_at,now())
    WHERE id=${match[1]}::uuid AND first_published_at IS NOT NULL
      AND NOT EXISTS (
        SELECT 1 FROM public."SlideImage" WHERE "desctopImg"=${href} OR "mobileImg"=${href}
      )`;
}
export async function publicVideoSize(id:string) {
  if(!isSlideVideoAssetId(id)) return null;
  const href=slideVideoAssetPath(id);
  const [asset]=await prisma.$queryRaw<{byte_size:number}[]>`
    SELECT a.byte_size FROM europerfume_internal.slide_video_asset a
    WHERE a.id=${id}::uuid AND a.first_published_at IS NOT NULL AND EXISTS (
      SELECT 1 FROM public."SlideImage" i JOIN public."Slide" s ON s.id=i."slideId"
      WHERE (i."desctopImg"=${href} OR i."mobileImg"=${href})
        AND (s."visibleFrom" IS NULL OR s."visibleFrom"<=now())
        AND (s."visibleUntil" IS NULL OR s."visibleUntil">now())
        AND s.location IN (1,2)
    )`;
  return asset?.byte_size ?? null;
}
export { prisma as videoAssetReader };
