import assert from "node:assert/strict";
import {normalizeWeekArtwork} from "../src/shared/lib/week-artwork";
import {readFileSync,statSync} from "node:fs";
const read=(p:string)=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
const storefront=read("src/shared/components/shared/fragrance-day-hero.tsx");
const artwork=read("src/shared/components/shared/weekly-luxury-artwork.tsx");
const css=read("src/shared/components/shared/storefront-hero.css");
const admin=read("src/shared/components/shared/day-offer-admin.tsx");
assert.match(storefront,/WeeklyLuxuryArtwork/);
assert.match(admin,/WeeklyLuxuryArtwork/);
assert.match(storefront,/name=\{offer.name\}/);
assert.match(storefront,/brand=\{offer.brand\}/);
assert.match(storefront,/image=\{offer.image\}/);
assert.match(storefront,/salePrice=\{catalogGrossPrice\(offer.salePriceBasis,now\)\}/);
assert.match(storefront,/regularPrice=\{catalogGrossPrice\(offer.regularPriceBasis,now\)\}/);
assert.match(storefront,/showPriceComparison=\{showPriceComparison\}/);
assert.match(artwork,/showPriceComparison&&<p className="weekly-luxury-discount/);
assert.match(artwork,/showPriceComparison&&<del>/);
assert.match(storefront,/volume=\{offer.volume\}/);
assert.doesNotMatch(storefront,/offer.id===234/,"No single perfume should have a unique artwork override.");
assert.doesNotMatch(storefront,/initio-weekly-luxury-4x3.webp/,"Static promotional text must not be shown for every product.");
assert.match(read("src/shared/lib/week-artwork.ts"),/initio-desktop-wide-scene.webp/);
assert.match(artwork,/src=\{DEFAULT_WEEK_SCENE\}/);
assert.match(artwork,/if\(artwork\)return <WeeklyEditorial/);
assert.match(artwork,/src=\{artwork\.desktop\}/);
assert.match(css,/\.weekly-editorial-bottle\{[^}]*object-fit:contain/);
assert.match(css,/grid-template-areas:"intro" "bottle" "offer"/);
assert.match(artwork,/srcSet=\{artwork\.mobile\}/);
assert.match(artwork,/ru\?artwork.copyRu:artwork.copyDe/);
assert.match(artwork,/weekly-luxury-bottle/);
assert.match(artwork,/weekly-luxury-action/);
assert.match(artwork,/\{name\}/);
assert.match(artwork,/\{brand\}/);
assert.match(artwork,/\{money\(salePrice\)\}/);
assert.match(artwork,/\{money\(regularPrice\)\}/);
assert.match(css,/\.storefront-slide-frame\{[^}]*height:var\(--storefront-hero-height\)/);
assert.match(css,/\.weekly-luxury-bottle\{[\s\S]*?mix-blend-mode:multiply/);
assert.match(css,/mask-image:radial-gradient/);
assert.match(css,/@media\(max-width:389px\)/);
assert.match(css,/\.weekly-luxury-preview/);
console.log("Shared luxury fragrance-of-week hero: dynamic product, mobile, carousel parity, admin preview and white packshot blending PASS");

const manifest:Record<string,unknown>=JSON.parse(read("src/shared/lib/week-artwork-manifest.json"));
assert.ok(manifest && typeof manifest==="object"&&!Array.isArray(manifest));
for(const [key,input] of Object.entries(manifest)){
 const [id,start,end,...extra]=key.split("|");
 assert.ok(!extra.length&&/^[1-9]\d*$/.test(id)&&Number.isSafeInteger(Number(id)),key);
 assert.ok(Number.isFinite(Date.parse(start))&&new Date(start).toISOString()===start,key);
 assert.ok(Number.isFinite(Date.parse(end))&&new Date(end).toISOString()===end&&end>start,key);
 const entry=normalizeWeekArtwork(input);
 assert.ok(entry,`Invalid weekly artwork for ${key}`);
 for(const path of [entry.desktop,entry.mobile]){
  const asset=statSync(new URL("../public"+path,import.meta.url));
  assert.ok(asset.isFile()&&asset.size>0,`Missing weekly artwork asset: ${path}`);
 }
}
