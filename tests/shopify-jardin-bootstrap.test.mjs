import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import ts from "typescript";
import { z } from "zod";
import * as crypto from "node:crypto";
import { PGlite } from "@electric-sql/pglite";
import * as loadedRules from "../src/shared/server-lib/shopify-jardin/rules.ts";
const rules=loadedRules.default??loadedRules;
function getModule(path,deps){
 const source=fs.readFileSync(path,"utf8");
 const built=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
 const mod={exports:{}};
 new Function("require","module","exports",built)(name=>deps[name],mod,mod.exports);
 return mod.exports;
}
const flow=getModule("src/shared/server-lib/shopify-jardin/flow.ts",{"node:crypto":crypto});
const now=Date.now(), shop="euro-perfume-jardin-qa.myshopify.com", origin="https://"+shop, collection="gid://shopify/Collection/94";
const secret="synthetic-test-secret", who="41", address="fixture-owner@example.test";
const fixtureDb="postgresql://fixture.example.test/isolated", TEST_CODE="EP-SHOP-"+"A".repeat(32);
const toDate=t=>new Date(t).toISOString().replace(/\.\d{3}Z$/,"Z");
const base={
 VERCEL_ENV:"preview", DATABASE_URL:fixtureDb,
 EP_SHOPIFY_JARDIN_ENABLED:"yes",EP_SHOPIFY_JARDIN_MODE:"test",EP_SHOPIFY_JARDIN_SHOP:shop,
 EP_SHOPIFY_JARDIN_ORIGIN:origin,EP_SHOPIFY_JARDIN_CLIENT_ID:"mock-id",EP_SHOPIFY_JARDIN_CLIENT_SECRET:secret,
 EP_SHOPIFY_JARDIN_ELIGIBLE_COLLECTION:collection,EP_SHOPIFY_JARDIN_TEST_EMAIL:address,
 EP_SHOPIFY_JARDIN_BOOTSTRAP:"yes",EP_SHOPIFY_JARDIN_BOOTSTRAP_FIXTURE:"single-regular-price-product-no-mail-v1",
 EP_SHOPIFY_JARDIN_BOOTSTRAP_CUSTOMER_ID:who,EP_SHOPIFY_JARDIN_BOOTSTRAP_COLLECTION:collection,
 EP_SHOPIFY_JARDIN_BOOTSTRAP_CHECKED_AT:toDate(now-1000),
 EP_SHOPIFY_JARDIN_BOOTSTRAP_DB_SHA256:crypto.createHash("sha256").update(fixtureDb).digest("hex"),
};
test("isolated bootstrap evidence is exact, time-bound, and cannot authorize production",()=>{
 const config=flow.campaignConfig(base);
 assert(flow.campaignBootstrapEvidence(base,config,now));
 assert(flow.campaignBootstrapEvidence({...base,VERCEL_ENV:undefined,NODE_ENV:"development"},config,now));
 assert.equal(flow.campaignBootstrapEvidence({...base,VERCEL_ENV:undefined,NODE_ENV:"production"},config,now),null);
 for(const [k,v] of [
  ["VERCEL_ENV","production"],["DATABASE_URL","postgresql://other.example.test/different"],
  ["EP_SHOPIFY_JARDIN_BOOTSTRAP","no"],["EP_SHOPIFY_JARDIN_BOOTSTRAP_CUSTOMER_ID",""],
  ["EP_SHOPIFY_JARDIN_BOOTSTRAP_COLLECTION","gid://shopify/Collection/95"],
  ["EP_SHOPIFY_JARDIN_BOOTSTRAP_CHECKED_AT",toDate(now-91*60*1000)],
  ["EP_SHOPIFY_JARDIN_BOOTSTRAP_CHECKED_AT",toDate(now+6000)],
 ]) assert.equal(flow.campaignBootstrapEvidence({...base,[k]:v},config,now),null,k);
 assert.equal(flow.campaignBootstrapEvidence(base,{...config,mode:"production"},now),null);
 assert.equal(flow.campaignBootstrapEvidence(base,{...config,shop:"bf161c-cg.myshopify.com",origin:"https://europerfume.eu"},now),null);
 assert.equal(rules.jardinNativeTitle("BOOTSTRAP","de"),"EPJARDIN_V2|BOOTSTRAP|DE");
 assert(!/^EPJARDIN_V2\|(QA|LIVE)\|(?:DE|RU|EN)$/.test(rules.jardinNativeTitle("BOOTSTRAP","de")));
});
test("signed exact test shopper only: status is read-only, one native award, never a mail promise",async()=>{
 Object.assign(process.env,base);
 let active=true, email=address, holds=0, claims=0, mintings=0, customerReads=0, known=null;
 const token="437d9cbf-326b-44c9-8601-34e084e54e0c";
 const shopId="gid://shopify/DiscountCodeNode/91";
 const module=getModule("src/app/api/shopify-jardin/proxy/route.ts",{
  "next/server":{NextResponse:{json:(body,init)=>Response.json(body,init)}},zod:{z},
  "node:crypto":crypto,"@/src/shared/server-lib/shopify-jardin/rules":rules,
  "@/src/shared/server-lib/shopify-jardin/flow":flow,
  "@/src/shared/server-lib/shopify-jardin/providers":{
   confirmedShopifyEmail:async(_cfg,id)=>{assert.equal(id,who);customerReads++;return email;},
   ensureShopifyCode:async(_cfg,params)=>{mintings++;assert.equal(params.stage,"BOOTSTRAP");assert.equal(params.customerId,who);return shopId;}
  },
  "@/src/shared/server-lib/shopify-jardin/store":{
   active:async()=>{throw Error("bootstrap must not use normal readiness");},
   activeBootstrap:async(s,proof)=>{assert.equal(s,shop);assert.equal(proof.customerId,who);return active;},
   reservation:async()=>known,
   hold:async(_id,person,locale)=>{
    assert.equal(person,who);holds++;
    if(known)return {row:known,prior:known.phase==="awarded"};
    known={token,customer_id:person,percentage:10,locale,phase:"held",expires_at:new Date(Date.now()+900000)};
    return {row:known};
   },
   bind:async(_t,id)=>{assert.equal(id,who);claims++;if(known.phase==="awarded")return {row:known};
    return {row:{...known,phase:"minting",code:TEST_CODE},work:true};
   },
   recordUniqueDiscount:async(_tok,_person,id)=>{
    assert.equal(id,shopId);known={...known,code:TEST_CODE,phase:"awarded",discount_id:id};return known;
   },
  },
 });
 const request=(method,id=who,options={})=>{
  const params={logged_in_customer_id:id,path_prefix:"/apps/ep-jardin",shop:options.shop||shop,timestamp:String(Math.floor(Date.now()/1000))};
  const signature=crypto.createHmac("sha256",options.bad?"wrong-secret":secret).update(Object.entries(params).map(([k,v])=>k+"="+v).sort().join("")).digest("hex");
  const url="https://fixture.example.test/api/shopify-jardin/proxy?"+new URLSearchParams({...params,signature});
  const body=method==="GET"?undefined:JSON.stringify({action:options.action||"catch",locale:"de",...(options.action==="claim"?{token}:{})});
  return module[method](new Request(url,{method,headers:{"content-type":"application/json",origin:options.origin||origin},body})).then(x=>x.json());
 };
 for(const v of [["",{}],["42",{}],[who,{bad:true}],[who,{shop:"bf161c-cg.myshopify.com"}],[who,{origin:"https://europerfume.eu"}]]){
  assert.deepEqual(await request("GET",...v),{state:"inactive"});
  assert.deepEqual(await request("POST",...v),{state:"inactive"});
 }
 assert.equal(customerReads,0); assert.equal(holds,0);
 email="outside@example.test";
 assert.deepEqual(await request("POST"),{state:"inactive"});assert.equal(holds,0);
 email=address;active=false;
 assert.deepEqual(await request("GET"),{state:"inactive"});assert.deepEqual(await request("POST"),{state:"inactive"});
 active=true;assert.deepEqual(await request("GET"),{state:"ready"});assert.equal(holds,0);assert.equal(mintings,0);
 const held=await request("POST");assert.equal(held.state,"held");assert.equal(holds,1);
 const awarded=await request("POST",who,{action:"claim"});
 assert.equal(awarded.state,"awarded");assert.equal(awarded.delivery,"not_sent");assert.equal(awarded.handoff,"qa_native_no_mail");
 assert(!JSON.stringify(awarded).includes(TEST_CODE));assert(!JSON.stringify(awarded).includes(address));
 await request("POST",who,{action:"claim"});assert.equal(mintings,1);assert.equal(claims,2);
});

test("bootstrap DB requires its own markers, one-award control and no foreign or historical row",async()=>{
 const db=await PGlite.create();
 await db.exec("CREATE SCHEMA europerfume_shopify_jardin; CREATE TABLE europerfume_shopify_jardin.control (singleton bool,active bool,email_window_limit int,window_starts_at timestamptz,window_ends_at timestamptz); CREATE TABLE europerfume_shopify_jardin.claims (phase text,customer_id text,expires_at timestamptz,created_at timestamptz);");
 await db.exec("INSERT INTO europerfume_shopify_jardin.control VALUES(true,true,1,now()-interval '30 seconds',now()+interval '30 minutes')");
 const template=chunks=>chunks.map((s,i)=>i===0?s:"$"+i+s).join("");
 const store=getModule("src/shared/server-lib/shopify-jardin/store.ts",{
  "server-only":{},"@prisma/client":{},"./rules":rules,"node:crypto":crypto,
  "@/prisma/prisma-client":{prisma:{$queryRaw:(q,...v)=>db.query(template(q),v).then(r=>r.rows)}}
 });
 const proof={customerId:who,openedAt:new Date(Date.now()-60000),expiresAt:new Date(Date.now()+3600000)};
 assert.equal(await store.activeBootstrap(shop,proof),false);
 await db.query("SELECT set_config('europerfume.jardin_shop',$1,false),set_config('europerfume.jardin_bootstrap_fixture','separate-qa-db-v1',false)",[shop]);
 assert.equal(await store.activeBootstrap(shop,proof),true);
 await db.exec("UPDATE europerfume_shopify_jardin.control SET email_window_limit=2");
 assert.equal(await store.activeBootstrap(shop,proof),false);
 await db.exec("UPDATE europerfume_shopify_jardin.control SET email_window_limit=1");
 await db.exec("INSERT INTO europerfume_shopify_jardin.claims VALUES('held','other',now()+interval '15 minutes',now())");
 assert.equal(await store.activeBootstrap(shop,proof),false);
 await db.exec("DELETE FROM europerfume_shopify_jardin.claims; INSERT INTO europerfume_shopify_jardin.claims VALUES('awarded','41',now()+interval '15 minutes',now()-interval '10 minutes')");
 assert.equal(await store.activeBootstrap(shop,proof),false);
 await db.exec("UPDATE europerfume_shopify_jardin.claims SET created_at=now()");
 assert.equal(await store.activeBootstrap(shop,proof),true);
 await db.exec("INSERT INTO europerfume_shopify_jardin.claims VALUES('awarded','41',now()+interval '15 minutes',now())");
 assert.equal(await store.activeBootstrap(shop,proof),false);
 await db.close();
});
