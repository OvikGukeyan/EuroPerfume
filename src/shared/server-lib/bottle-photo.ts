import "server-only";
import sharp from "sharp";
import {removeConnectedStudioBackground} from "@/src/shared/lib/bottle-background";
export const BOTTLE_GALLERY_BACKGROUND="#f4f4f2";
/** Background normalization for original-bottle packshots only. */
export async function normalizeBottlePhoto(input:Buffer):Promise<Buffer>{
 const image=sharp(input,{limitInputPixels:12_000_000}).rotate().resize({width:1100,height:1100,fit:"inside",withoutEnlargement:true}).ensureAlpha();
 const {data,info}=await image.raw().toBuffer({resolveWithObject:true});
 const source=new Uint8Array(data);
 let transparent=false;
 for(let i=3;i<source.length;i+=4){if(source[i]<225){transparent=true;break;}}
 const pixels=transparent?source:removeConnectedStudioBackground(source,info.width,info.height);
 return sharp(Buffer.from(pixels),{raw:{width:info.width,height:info.height,channels:4}})
  .flatten({background:BOTTLE_GALLERY_BACKGROUND})
  .webp({quality:91,effort:4}).toBuffer();
}
