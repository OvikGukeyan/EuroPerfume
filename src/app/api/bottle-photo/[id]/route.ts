import {NextResponse} from "next/server";
import {prisma} from "@/prisma/prisma-client";
import {normalizeBottlePhoto} from "@/src/shared/server-lib/bottle-photo";
export const runtime="nodejs";
export const dynamic="force-dynamic";
const host="thgjecpmxhqwfoknvjiu.supabase.co";
function trusted(value:string):URL|null{
 try{
  const u=new URL(value);
  return u.protocol==="https:"&&u.hostname===host&&!u.port&&!u.username&&!u.password&&u.pathname.startsWith("/storage/v1/object/public/images/")?u:null;
 }catch{return null;}
}
export async function GET(_request:Request,{params}:{params:Promise<{id:string}>}){
 const {id:raw}=await params;
 if(!/^\d{1,10}$/.test(raw))return NextResponse.json({error:"NOT_FOUND"},{status:404});
 const id=Number(raw);
 try{
  const product=await prisma.product.findUnique({where:{id},select:{imageUrl:true,bottleParentId:true,productGroup:{select:{labelDe:true}}}});
  if(!product||(!product.bottleParentId&&product.productGroup.labelDe!=="Originalflakons")||!product.imageUrl[0])return NextResponse.json({error:"NOT_FOUND"},{status:404});
  // Old bottle image URLs outside the dedicated directory may still be our
  // public image bucket. Don't follow arbitrary remote URLs.
  const source=trusted(product.imageUrl[0]);
  if(!source)return NextResponse.json({error:"IMAGE_UNAVAILABLE"},{status:404});
  const response=await fetch(source.toString(),{signal:AbortSignal.timeout(9000),cache:"force-cache"});
  if(!response.ok)return NextResponse.json({error:"IMAGE_UNAVAILABLE"},{status:502});
  if(Number(response.headers.get("content-length")||0)>5_000_000)return NextResponse.json({error:"IMAGE_TOO_LARGE"},{status:413});
  const input=Buffer.from(await response.arrayBuffer());
  if(input.byteLength>5_000_000)return NextResponse.json({error:"IMAGE_TOO_LARGE"},{status:413});
  const output=await normalizeBottlePhoto(input);
  return new Response(new Uint8Array(output),{headers:{"Content-Type":"image/webp","Cache-Control":"public,max-age=300,s-maxage=900,stale-while-revalidate=3600","X-Content-Type-Options":"nosniff"}});
 }catch(e){console.error("[BOTTLE_IMAGE]",id,e instanceof Error?e.message:"processing error");return NextResponse.json({error:"IMAGE_PROCESSING_FAILED"},{status:503});}
}
