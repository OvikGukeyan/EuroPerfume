import "server-only";
import {prisma} from "@/prisma/prisma-client";
import {outsideCatalogArchive} from "@/src/shared/lib/catalog-archive";
import {fragranceName} from "@/src/shared/lib/full-bottle";
import type {EmailPick} from "@/src/shared/components/shared/email-templates/editorial-email";

const approvedOrigin="https://euro-perfume-inky.vercel.app";
const imageUrl=(src:string)=>{
 try {
  const u=new URL(src,approvedOrigin);
  if(u.username||u.password||u.protocol!=="https:"||u.port)return null;
  if(u.origin===approvedOrigin && /^\/(?:assets|images)\//.test(u.pathname))return u.href;
  if(u.hostname==="thgjecpmxhqwfoknvjiu.supabase.co"&&u.pathname.startsWith("/storage/v1/object/public/images/"))return u.href;
 }catch { /* catalog may contain an empty or old image */ }
 return null;
};

export async function welcomeEditorialProduct(id:number):Promise<EmailPick|null>{
 const row=await prisma.product.findFirst({
  where:{...outsideCatalogArchive,id,available:true,bottleParentId:null,concentration:{not:null}},
  select:{id:true,name:true,imageUrl:true,brand:{select:{name:true}}}
 });
 if(!row)return null;
 const image=row.imageUrl.map(imageUrl).find((src):src is string=>!!src);
 if(!image)return null;
 const title=fragranceName(row.name);
 return {id:row.id,title,image,alt:`${row.brand.name} · ${title}`};
}

export async function readWelcomeEditorialPick():Promise<{ready:boolean;pick:EmailPick|null}>{
 try{
  const rows=await prisma.$queryRaw<{product_id:number|null}[]>`SELECT product_id FROM europerfume_internal.welcome_editorial_pick WHERE singleton=true`;
  const id=rows.length?rows[0].product_id:356;
  return {ready:true,pick:id===null?null:await welcomeEditorialProduct(id)};
 }catch{
  // Fail soft: an editorial recommendation must not prevent the welcome code from being sent.
  return {ready:false,pick:null};
 }
}

export async function saveWelcomeEditorialPick(productId:number|null):Promise<EmailPick|null>{
 const pick=productId===null?null:await welcomeEditorialProduct(productId);
 if(productId!==null&&!pick)throw new Error("PRODUCT_NOT_ELIGIBLE");
 await prisma.$executeRaw`INSERT INTO europerfume_internal.welcome_editorial_pick(singleton,product_id)
  VALUES (true,${productId}) ON CONFLICT (singleton) DO UPDATE SET product_id=EXCLUDED.product_id,updated_at=now()`;
 return pick;
}
