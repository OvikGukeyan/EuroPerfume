import {NextResponse} from "next/server";
import {catalogDraftProductIds, ownBottlePhotoUrl} from "@/src/shared/lib/full-bottle";
import {outsideCatalogArchive} from "@/src/shared/lib/catalog-archive";
import {prisma} from "@/prisma/prisma-client";
import {normalizeBottlePhoto} from "@/src/shared/server-lib/bottle-photo";
export const runtime="nodejs";
export const dynamic="force-dynamic";
// Old tabs may still request the former proxy URLs. Redirect only to the
// two catalog CDNs already trusted by the storefront; never fetch them here.
function knownCatalogPhoto(value: string): URL | null {
  try {
    const u = new URL(value);
    return u.protocol === "https:" && !u.port && !u.username && !u.password &&
      ["www.xerjoff.com","parfums-de-marly.com"].includes(u.hostname) &&
      u.pathname.startsWith("/cdn/shop/files/") ? u : null;
  } catch { return null; }
}
const fallback = (source: URL) => NextResponse.redirect(source, {
  status: 307, headers: {"Cache-Control": "no-store"},
});
export async function GET(_request:Request,{params}:{params:Promise<{id:string}>}){
 const {id:raw}=await params;
 if(!/^\d{1,10}$/.test(raw))return NextResponse.json({error:"NOT_FOUND"},{status:404});
 const id=Number(raw);
 let source: URL | null = null;
 try{
  const product=await prisma.product.findFirst({where:{id:{equals:id,notIn:catalogDraftProductIds},...outsideCatalogArchive},select:{imageUrl:true,bottleParentId:true,productGroup:{select:{labelDe:true}}}});
  if(!product||(!product.bottleParentId&&product.productGroup.labelDe!=="Originalflakons")||!product.imageUrl[0])return NextResponse.json({error:"NOT_FOUND"},{status:404});
  // Old bottle image URLs outside the dedicated directory may still be our
  // public image bucket. Don't follow arbitrary remote URLs.
  source=ownBottlePhotoUrl(product.imageUrl[0]);
  if(!source){
   const legacy=knownCatalogPhoto(product.imageUrl[0]);
   return legacy ? fallback(legacy) : NextResponse.json({error:"IMAGE_UNAVAILABLE"},{status:404});
  }
  const response=await fetch(source.toString(),{signal:AbortSignal.timeout(9000),cache:"force-cache",redirect:"error"});
  if(!response.ok)return NextResponse.json({error:"IMAGE_UNAVAILABLE"},{status:502});
  if(Number(response.headers.get("content-length")||0)>5_000_000)return fallback(source);
  const input=Buffer.from(await response.arrayBuffer());
  if(input.byteLength>5_000_000)return fallback(source);
  const output=await normalizeBottlePhoto(input);
  return new Response(new Uint8Array(output),{headers:{"Content-Type":"image/webp","Cache-Control":"public,max-age=300,s-maxage=900,stale-while-revalidate=3600","X-Content-Type-Options":"nosniff"}});
 }catch(e){console.error("[BOTTLE_IMAGE]",id,e instanceof Error?e.message:"processing error");return source ? fallback(source) : NextResponse.json({error:"IMAGE_PROCESSING_FAILED"},{status:503});}
}
