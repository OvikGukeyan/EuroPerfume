import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {bottlePhotoSrc, isNormalizedBottlePhoto} from "../src/shared/lib/full-bottle";
import {couponQuote} from "../src/shared/lib/coupon-eligibility";
import {offerPrices} from "../src/shared/lib/day-offer";
import {removeConnectedStudioBackground} from "../src/shared/lib/bottle-background";
const src=(p:string)=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
const excluded={price:190,discountPrice:150,promotionExcluded:true,dayOfferStartsAt:new Date("2026-12-01"),dayOfferEndsAt:new Date("2027-01-01")};
const allowed={...excluded,promotionExcluded:false};
const now=Date.parse("2026-12-09T15:00:00Z");
assert.equal(offerPrices(excluded,1,false,now).effective,190);
assert.equal(offerPrices(excluded,1,false,now).discounted,false);
assert.ok(offerPrices(allowed,1,false,now).effective<190);
for(const code of ["WELCOME10","BRANCH15","EPDEC10-X"]){
 const quote=couponQuote([
  {productId:711,grossCents:19000,excluded:true,newsletterPerfume:true},
  {productId:586,grossCents:35000,excluded:true,newsletterPerfume:true},
  {productId:417,grossCents:10000,excluded:false,newsletterPerfume:true}
 ],10,code,now);
 assert.equal(quote.excludedCents,54000,"Original bottles must not participate in ANY code");
 if(code!=="EPDEC10-X")assert.equal(quote.discountCents,1000,"Decant remains eligible");
}
const width=24,height=24,pixels=new Uint8Array(width*height*4);
for(let y=0;y<height;y++)for(let x=0;x<width;x++){
 const i=(y*width+x)*4,foreground=x>=8&&x<16&&y>=5&&y<20;
 pixels[i]=foreground?220:12;pixels[i+1]=foreground?60:12;pixels[i+2]=foreground?80:12;pixels[i+3]=255;
}
const cutout=removeConnectedStudioBackground(pixels,width,height);
assert.equal(cutout[3],0,"Flat black corner removed");
assert.equal(cutout[(10*width+10)*4+3],255,"Foreground bottle preserved");
for (const background of [[110,110,110],[20,70,145],[247,247,247]]) {
 const photo=new Uint8Array(pixels);
 for(let i=0;i<photo.length;i+=4) if(photo[i]===12) photo.set(background,i);
 const result=removeConnectedStudioBackground(photo,width,height);
 assert.equal(result[3],0,"Plain studio backgrounds of different colors are removed");
 assert.equal(result[(10*width+10)*4+3],255,"Bottle remains visible");
}
const mixed=new Uint8Array(pixels);
mixed.set([200,170,90],0);
assert.deepEqual(removeConnectedStudioBackground(mixed,width,height),mixed,"Ambiguous backdrop is preserved");
for(const original of [
 "https://www.xerjoff.com/cdn/shop/files/photo.png",
 "https://parfums-de-marly.com/cdn/shop/files/photo.png",
 "/local-packshot.png",
]) {
 assert.equal(bottlePhotoSrc(691,original),original,"Existing image is not routed through an unsupported proxy");
 assert.equal(isNormalizedBottlePhoto(original),false);
}
const normalized=bottlePhotoSrc(711,"https://thgjecpmxhqwfoknvjiu.supabase.co/storage/v1/object/public/images/full-bottles/gaba.webp");
assert.equal(normalized,"/api/bottle-photo/711?v=2");
assert.equal(isNormalizedBottlePhoto(normalized),true);
assert.equal(bottlePhotoSrc(711),"");
const read=src("src/app/full-bottle-actions.ts");
assert.match(read,/promotionExcluded/);
assert.match(read,/normalizeBottlePhoto/);
assert.match(src("src/shared/lib/full-bottle.ts"),/\/api\/bottle-photo\//);
assert.match(src("src/app/api/promocode/validate/route.ts"),/item\.product\.promotionExcluded/);
assert.match(src("src/shared/lib/get-cart-details.ts"),/item\.product\.promotionExcluded/);
assert.match(src("src/app/\[locale\]/\(checkout\)/checkout/page.tsx"),/item\.promotionExcluded/);
assert.match(src("src/shared/lib/tax.ts"),/item\.product\.promotionExcluded/);
console.log("Full bottles: coupon exclusion, personal offer, sale, grey-packshot and dark studio background PASS.");
