import { isSlideVideoAssetId, SLIDE_VIDEO_CHUNK_BYTES } from "@/src/shared/lib/slide-video";
import { videoByteRange } from "@/src/shared/lib/video-byte-range";
import { publicVideoSize, readVideoPart, videoAssetReader } from "@/src/shared/server-lib/slide-video-db";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
type Context = {params:Promise<{file:string}>};
async function serve(request:Request, {params}:Context) {
  const {file}=await params;
  const id=file.endsWith(".mp4") ? file.slice(0,-4) : "";
  if(!isSlideVideoAssetId(id)) return new Response(null,{status:404,headers:{"Cache-Control":"no-store"}});
  const size=await publicVideoSize(id);
  if(size===null) return new Response(null,{status:404,headers:{"Cache-Control":"no-store"}});
  const etag=`"slide-video-${id}"`;
  const headers=new Headers({
    "Accept-Ranges":"bytes",
    "Content-Type":"video/mp4",
    "X-Content-Type-Options":"nosniff",
    // The bytes are immutable, but removal changes visibility; never cache an
    // asset without checking it is still published.
    "Cache-Control":"public, max-age=0, must-revalidate, no-transform",
    ETag:etag,
  });
  const ifNoneMatch=request.headers.get("if-none-match")?.split(",").map(tag=>tag.trim().replace(/^W\//,""));
  if(ifNoneMatch?.some(tag=>tag===etag||tag==="*")) return new Response(null,{status:304,headers});
  const ifRange=request.headers.get("if-range");
  const raw=request.method==="GET" && (!ifRange || ifRange===etag) ? request.headers.get("range") : null;
  // Unsupported range units or multipart requests get a regular representation.
  const range=raw && /^bytes=/i.test(raw) && !raw.includes(",") ? videoByteRange(raw,size) : undefined;
  if(range===null){
    headers.set("Content-Range",`bytes */${size}`);
    headers.set("Content-Length","0");
    return new Response(null,{status:416,headers});
  }
  const start=range?.start ?? 0;
  const end=range?.end ?? size-1;
  headers.set("Content-Length",String(end-start+1));
  if(range) headers.set("Content-Range",`bytes ${start}-${end}/${size}`);
  if(request.method==="HEAD") return new Response(null,{headers});
  let offset=start;
  const body=new ReadableStream<Uint8Array>({
    async pull(controller) {
      const length=Math.min(end-offset+1,SLIDE_VIDEO_CHUNK_BYTES-offset%SLIDE_VIDEO_CHUNK_BYTES);
      if(length<1) return controller.close();
      try {
        const bytes=await readVideoPart(videoAssetReader,id,offset,length);
        if(bytes?.byteLength!==length) throw new Error("Missing video data");
        controller.enqueue(bytes);
        offset+=length;
        if(offset>end) controller.close();
      } catch(error) { controller.error(error); }
    },
  });
  return new Response(body,{status:range ? 206 : 200,headers});
}

export const GET=serve;
export const HEAD=serve;
