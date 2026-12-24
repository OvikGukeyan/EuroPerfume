import { test } from "node:test";
import { strict as a } from "node:assert";
import { readFileSync } from "node:fs";
import type { Prisma } from "@prisma/client";
import { PGlite } from "@electric-sql/pglite";
import { MONTALE_GIFT as gift, qualifiesForMontaleGift } from "../src/shared/lib/montale-gift";
import { MONTALE_GIFT_SLOTS, montaleBuyerKey, reserveMontaleGift, linkMontaleGift, montaleGiftSnapshot, readMontaleGiftState } from "../src/shared/server-lib/montale-gift-allocation";
import { calcTotlalAmountWithDelivery } from "../src/shared/lib/calc-total-amount-with-delivery";
import { remapStorefrontLeadIndex } from "../src/shared/lib/storefront-lead-index";
import { faq } from "../src/shared/lib/store-assistant";

const source=(p:string)=>readFileSync(new URL("../"+p,import.meta.url),"utf8");

test("exact threshold, discounted amount and delivery remain independent",()=>{
  a.equal(gift.productId,404);a.equal(gift.ml,2);a.equal(MONTALE_GIFT_SLOTS,10);
  a.equal(qualifiesForMontaleGift(9999),false);a.equal(qualifiesForMontaleGift(10000),true);
  a.equal(qualifiesForMontaleGift(10999,900,100),false);a.equal(qualifiesForMontaleGift(11000,900,100),true);
  a.equal(qualifiesForMontaleGift(10000,1,0),false);
  a.equal(qualifiesForMontaleGift(9999,-1,0),false);
  a.equal(calcTotlalAmountWithDelivery(100,"DEU",0).deliveryPrice,0);
  a.equal(qualifiesForMontaleGift(10000,1000,0),false);
  a.equal(montaleBuyerKey(" Test@Example.invalid "),montaleBuyerKey("test@example.invalid"));
});

test("dormant migration, real SQL, serialized concurrent callers, duplicate identities, rollback, private caps and one zero-euro snapshot",async()=>{
  const db=new PGlite();
  try{
    await db.exec(`
      CREATE ROLE anon; CREATE ROLE authenticated;
      CREATE TABLE public."Brand"(id integer primary key,name text);
      CREATE TABLE public."ProductGroup"(id integer primary key,"onTap" boolean);
      CREATE TABLE public."Product"(id integer primary key, name text, "brandId" integer, "productGroupId" integer, "bottleParentId" integer, available boolean);
      CREATE TABLE public."Promotion"(id text primary key,slug text,"titleRu" text,"titleDe" text,active boolean,"requiredMl" integer,"giftMl" integer,"giftProductId" integer,"updatedAt" timestamptz);
      CREATE TABLE public."Order"(id integer primary key);
      CREATE TABLE public."OrderPromotion"("orderId" integer,"promotionId" text,snapshot jsonb);
      INSERT INTO "Brand" VALUES (1,'Argos'),(2,'Attar Collection'),(148,'Montale');
      INSERT INTO "ProductGroup" VALUES(1,true);
      INSERT INTO "Product" VALUES(295,'Argos Pallas Athene',1,1,null,false),(285,'The Persian Gold',2,1,null,false),(404,'Mukhallat',148,1,null,false);
      INSERT INTO "Order" VALUES(1),(2);
    `);
    await db.exec(source("supabase/migrations/20261125105100_pallas_gift_campaign.sql"));
    await db.exec(source("supabase/migrations/20261202102305_persian_gold_gift.sql"));
    await db.exec(`INSERT INTO "PallasGiftClaim" VALUES('pallas-athene-threshold-2026',1,repeat('a',64),null,1,1,5),('persian-gold-gift-2026',1,repeat('b',64),null,2,1,5);
      UPDATE "PallasGiftCampaign" SET "lastSlot"=1;`);
    const historical=(await db.query('SELECT * FROM "PallasGiftClaim" ORDER BY "campaignId"')).rows;
    await db.exec(source("supabase/migrations/20261223150500_montale_mukhallat_gift.sql"));
    const dormant=(await db.query<{enabled:boolean;lastSlot:number;slots:number}>('SELECT enabled,"lastSlot",slots FROM "PallasGiftCampaign" WHERE id=$1',[gift.slug])).rows[0];
    a.deepEqual(dormant,{enabled:false,lastSlot:0,slots:10});
    a.deepEqual((await db.query('SELECT * FROM "PallasGiftClaim" ORDER BY "campaignId"')).rows,historical);
    const quote={subtotalGrossCents:10000,discountGrossCents:0};
    const adapter=(tx:{query:(q:string,p?:any[])=>Promise<{rows:any[];affectedRows?:number}>})=>{
      const raw=(strings:TemplateStringsArray,args:unknown[])=>tx.query(strings.reduce((sql,x,i)=>sql+x+(i<args.length?"$"+(i+1):""),""),args);
      return {
        $queryRaw:async(strings:TemplateStringsArray,...args:unknown[])=>(await raw(strings,args)).rows,
        $executeRaw:async(strings:TemplateStringsArray,...args:unknown[])=>(await raw(strings,args)).affectedRows??0,
        user:{findUnique:async({where}:{where:{id:number}})=>where.id===42?{verified:true,email:"Member@Example.invalid"}:null},
      } as unknown as Prisma.TransactionClient;
    };
    const claim=async(id:number,email:string,uid:number|null,amount=10000,fail=false)=>db.transaction(async transaction=>{
      const tx=adapter(transaction);
      const r=await reserveMontaleGift(tx,uid,email,{...quote,subtotalGrossCents:amount});
      if(!r)return null;
      await transaction.query('INSERT INTO "Order" VALUES($1)',[id]);
      const snapshot=montaleGiftSnapshot(r,new Date("2026-12-23T12:00:00Z"));
      await transaction.query('INSERT INTO "OrderPromotion" VALUES($1,$2,$3)',[id,snapshot.promotionId,JSON.stringify(snapshot.snapshot)]);
      await linkMontaleGift(tx,id,r);
      if(fail)throw new Error("simulate order transaction rollback");
      return r;
    });
    a.equal(await readMontaleGiftState(adapter(db)),"off");
    a.equal(await claim(100,"before@example.invalid",null),null);
    await db.query('UPDATE "PallasGiftCampaign" SET enabled=true,"startsAt"=now() WHERE id=$1',[gift.slug]);
    a.equal(await readMontaleGiftState(adapter(db)),"eligible");
    a.equal(await claim(101,"below@example.invalid",null,9999),null);
    await a.rejects(claim(102,"rollback@example.invalid",null,10000,true));
    const counter=async()=>Number((await db.query<{lastSlot:number}>('SELECT "lastSlot" FROM "PallasGiftCampaign" WHERE id=$1',[gift.slug])).rows[0].lastSlot);
    a.equal(await counter(),0);
    const first=await claim(103,"member-checkout@example.invalid",42);
    a.equal(first?.slot,1);
    a.equal(await readMontaleGiftState(adapter(db),"Member@Example.invalid"),"claimed");
    a.equal(await claim(104,"  MEMBER-CHECKOUT@EXAMPLE.INVALID  ",null),null);
    a.equal(await claim(105,"member@example.invalid",null),null);
    a.equal(await claim(106,"new-checkout@example.invalid",42),null);
    // Launch simultaneous callers on the same local PostgreSQL/WASM engine. Its
    // transactions serialize; deployed SQL explicitly also locks the campaign row.
    const all=await Promise.all(Array.from({length:15},(_,i)=>claim(200+i,"distinct"+i+"@example.invalid",null)));
    a.equal(all.filter(Boolean).length,9);
    a.deepEqual(all.filter(Boolean).map(r=>r!.slot).sort((x,y)=>x-y),[2,3,4,5,6,7,8,9,10]);
    a.equal(await claim(300,"after@example.invalid",null),null);
    a.equal(await counter(),10);
    a.equal(await readMontaleGiftState(adapter(db)),"exhausted");
    const rows=(await db.query<{quantity:number;giftMl:number;slot:number}>('SELECT quantity,"giftMl",slot FROM "PallasGiftClaim" WHERE "campaignId"=$1 ORDER BY slot',[gift.slug])).rows;
    a.equal(rows.length,10);
    a.ok(rows.every(r=>r.quantity===1&&r.giftMl===2));
    a.deepEqual((await db.query('SELECT * FROM "PallasGiftClaim" WHERE "campaignId"<>$1 ORDER BY "campaignId"',[gift.slug])).rows,historical);
    const snapshots=(await db.query<{snapshot:{giftId:number;giftName:string;giftMl:number;giftGrossCents:number}}>('SELECT snapshot FROM "OrderPromotion"')).rows;
    a.equal(snapshots.length,10);
    a.ok(snapshots.every(({snapshot})=>snapshot.giftId===404&&snapshot.giftName===gift.name&&snapshot.giftMl===2&&snapshot.giftGrossCents===0));
    const sale=(await db.query<{available:boolean}>('SELECT available FROM "Product" WHERE id=404')).rows[0];
    a.equal(sale.available,false);
    a.match(source("src/shared/server-lib/montale-gift-allocation.ts"),/FOR UPDATE/);
    a.match(source("src/shared/server-lib/create-protected-invoice.ts"),/generateInvoicePdf\(order,invoiceNumber,pricing,taxSnapshot,issuedAt,giftLines\)/);
    a.match(source("src/app/actions.ts"),/await linkMontaleGift\(tx, order.id, montaleGift\)/);
    a.match(source("src/app/actions.ts"),/MONTALE_GIFT_CHANGED/);
  }finally{await db.close()}
});

test("active gift slides are first, hide on cap, no customer-facing count, and motion respects pause",()=>{
  const carusel=source("src/shared/components/shared/carusel.tsx");
  const hero=source("src/shared/components/shared/montale-gift-hero.tsx");
  const css=source("src/shared/components/shared/montale-gift-hero.css");
  a.ok(carusel.indexOf('key="montale-mukhallat-gift"') < carusel.indexOf('key="jardin-campaign"'));
  a.match(source('src/app/[locale]/(root)/page.tsx'),/montaleGift=\{montaleState === "eligible"\}/);
  a.match(carusel,/setMontaleEnded\(true\)/);
  a.match(carusel,/soleMontale = showMontale && slideCount === 1/);
  a.match(carusel,/slideCount > 1 \|\| videoSelected \|\| soleMontale/);
  a.match(carusel,/soleMontale && \(requestedPlayback \?\? motionAllowed\)/);
  a.match(carusel,/setInterval\(check,10_000\)/);
  a.match(carusel,/remapStorefrontLeadIndex\(previous,nextLayout,slideCount\)/);
  const desktop={hasMontale:true,hasJardin:true,hasReel:false,hasUbuntu:false};
  a.equal(remapStorefrontLeadIndex({...desktop,index:0},{...desktop,hasMontale:false},3),0);
  a.equal(remapStorefrontLeadIndex({...desktop,index:1},{...desktop,hasMontale:false},3),0);
  a.equal(remapStorefrontLeadIndex({...desktop,index:2},{...desktop,hasMontale:false},3),1);
  const mobile={...desktop,hasReel:true,hasUbuntu:true};
  a.equal(remapStorefrontLeadIndex({...mobile,index:2},{...mobile,hasMontale:false},5),1);
  a.equal(remapStorefrontLeadIndex({...mobile,index:3},{...mobile,hasMontale:false},5),2);
  a.equal(remapStorefrontLeadIndex({...mobile,index:5},{...mobile,hasMontale:false},5),4);
  a.match(carusel,/playing=\{\(requestedPlayback \?\? motionAllowed\)/);
  a.match(hero,/active && playing && visible && pageVisible/);
  a.match(css,/prefers-reduced-motion:no-preference/);
  a.match(hero,/<MontaleAromaMotion mobile=\{false\}\/>/);
  a.match(hero,/<MontaleAromaMotion mobile=\{true\}\/>/);
  a.match(hero,/preserveAspectRatio="xMidYMid slice"/);
  a.match(css,/montale-vapor-travel/);
  a.match(css,/montale-spray-bloom/);
  a.match(css,/montale-dew-glint/);
  a.match(css,/animation-play-state:paused/);
  a.match(css,/data-playing="true"/);
  a.doesNotMatch(css,/montale-gift-photo img\s*\{[^}]*animation/);
  a.match(css,/prefers-reduced-motion:reduce/);
  a.match(css,/bottom:calc\(clamp\(69px,10svh,94px\) \+ 48px\)/);
  a.doesNotMatch(hero,/EURO PERFUME|gift\.slots|10 подарков|10 Geschenke/);
  a.doesNotMatch(source('src/app/[locale]/(root)/offers/montale-mukhallat-gift-2026/page.tsx'),/gift\.slots|10 подарков|10 Geschenke/);
  a.doesNotMatch(source("src/app/api/montale-gift/route.ts"),/\b(?:lastSlot|slots|count)\b/);
});
test("Bazhena generic gift answers follow live Montale; historical named Persian remains unchanged",()=>{
  for(const lang of ["ru","de"] as const){
    const generic=lang==="ru"?"Как получить подарок к заказу?":"Wie bekomme ich ein Geschenk zur Bestellung?";
    const montale=faq(generic,lang,"off",true,"eligible")!;
    a.match(montale.text,/Montale Mukhallat/);
    a.match(montale.text,/2 (?:мл|ml)/);
    a.doesNotMatch(montale.text,/первых 10|ersten 10|Persian Gold/);
    const old=faq(lang==="ru"?"Как получить Persian Gold в подарок?":"Wie bekomme ich das Persian-Gold-Geschenk?",lang,"off",true,"eligible")!;
    a.match(old.text,/Persian Gold/);a.doesNotMatch(old.text,/Montale/);
    const exhausted=faq(generic,lang,"off",true,"exhausted")!;
    a.match(exhausted.text,/распределены|vergeben/);a.doesNotMatch(exhausted.text,/2 (?:мл|ml)/);
    const named=faq(lang==="ru"?"Montale Mukhallat в подарок?":"Montale Mukhallat als Geschenk?",lang,"off",true,"off")!;
    a.match(named.text,/Montale Mukhallat/);a.doesNotMatch(named.text,/2 (?:мл|ml)/);
  }
});
