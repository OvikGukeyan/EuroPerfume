import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import ts from "typescript";
import { z } from "zod";
import { createHash } from "node:crypto";

function getModule(path,deps){
 const source=fs.readFileSync(path,"utf8");
 const built=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
 const mod={exports:{}};
 new Function("require","module","exports",built)(name=>deps[name],mod,mod.exports);
 return mod.exports;
}
const ruleMocks={isUuid:()=>true,isLocale:x=>x==="de"||x==="ru"||x==="en",isTier:()=>true,proxyIdentity:()=>({customerId:null})};
const flow=getModule("src/shared/server-lib/shopify-jardin/flow.ts",{"./rules":ruleMocks,"node:crypto":{createHash}});
const now=Date.now(), shop="jardin-proof.myshopify.com", collection="gid://shopify/Collection/41";
const time=n=>new Date(n).toISOString().replace(/\.\d{3}Z$/,"Z");
const base={
 EP_SHOPIFY_JARDIN_ENABLED:"yes",EP_SHOPIFY_JARDIN_MODE:"test",EP_SHOPIFY_JARDIN_SHOP:shop,
 EP_SHOPIFY_JARDIN_ORIGIN:"https://"+shop,EP_SHOPIFY_JARDIN_CLIENT_ID:"mock-id",EP_SHOPIFY_JARDIN_CLIENT_SECRET:"mock-secret",
 EP_SHOPIFY_JARDIN_ELIGIBLE_COLLECTION:collection,EP_SHOPIFY_JARDIN_TEST_EMAIL:"owner@example.test",
 EP_SHOPIFY_JARDIN_READINESS_PROOF:"native-discount-flow-omnisend-inbox-checkout-v1",EP_SHOPIFY_JARDIN_READINESS_SHOP:shop,
 EP_SHOPIFY_JARDIN_READINESS_COLLECTION:collection,EP_SHOPIFY_JARDIN_READINESS_ELIGIBLE_COUNT:"2",
 EP_SHOPIFY_JARDIN_READINESS_CHECKED_AT:time(now-1000),
};

test("readiness requires exact environment, dated proof, and a positive eligible count",()=>{
 const config=flow.campaignConfig(base);
 assert(flow.campaignReadinessEvidence(base,config,now));
 for(const [key,value] of [
   ["READINESS_PROOF",""],["READINESS_ELIGIBLE_COUNT","0"],["READINESS_ELIGIBLE_COUNT","NaN"],["READINESS_SHOP","other.myshopify.com"],
   ["READINESS_COLLECTION","gid://shopify/Collection/42"],["READINESS_CHECKED_AT",time(now-86400001)],
   ["READINESS_CHECKED_AT",time(now+3600000)],["READINESS_CHECKED_AT","2026-02-31T12:00:00Z"],
 ]) assert.equal(flow.campaignReadinessEvidence({...base,["EP_SHOPIFY_JARDIN_"+key]:value},config,now),false,key);
 assert.equal(flow.campaignReadinessEvidence(base,{...config,mode:"production"},now),false);
});
test("GET is signed/status-only, fails closed, and POST cannot bypass readiness",async()=>{
 Object.assign(process.env,base);
 let active=true,mutations=0,validSignature=true;
 const noSideEffects=()=>{++mutations;throw Error("GET must never mutate");};
 const module=getModule("src/app/api/shopify-jardin/proxy/route.ts",{
  "next/server":{NextResponse:{json:(body,init)=>Response.json(body,init)}},zod:{z},
  "node:crypto":{randomUUID:()=>noSideEffects()},
  "@/src/shared/server-lib/shopify-jardin/rules":{...ruleMocks,proxyIdentity:()=>validSignature?{customerId:null}:null},
  "@/src/shared/server-lib/shopify-jardin/flow":flow,
  "@/src/shared/server-lib/shopify-jardin/providers":{confirmedShopifyEmail:noSideEffects,ensureShopifyCode:noSideEffects,sendShopifyJardinFlow:noSideEffects},
  "@/src/shared/server-lib/shopify-jardin/store":{active:async s=>{assert.equal(s,shop);if(active==="error")throw Error("mock DB error");return active;},
    beginEmail:noSideEffects,bind:noSideEffects,finishEmail:noSideEffects,hold:noSideEffects,recordUniqueDiscount:noSideEffects,reservation:noSideEffects},
 });
 const url="https://backend.example.test/api/shopify-jardin/proxy";
 const get=(origin)=>module.GET(new Request(url,{headers:origin?{origin}:{}}));
 const response=await get();
 assert.deepEqual(await response.json(),{state:"ready"});
 assert.match(response.headers.get("cache-control"),/private, no-store/);
 validSignature=false;assert.deepEqual(await (await get()).json(),{state:"inactive"});validSignature=true;
 assert.deepEqual(await (await get("https://other.invalid")).json(),{state:"inactive"});
 for(const state of [false,"error"]){active=state;assert.deepEqual(await (await get()).json(),{state:"inactive"});}
 active=true;process.env.EP_SHOPIFY_JARDIN_READINESS_ELIGIBLE_COUNT="0";
 assert.deepEqual(await (await get()).json(),{state:"inactive"});
 const post=new Request(url,{method:"POST",headers:{"content-type":"application/json"},body:'{"action":"catch","locale":"de"}'});
 assert.deepEqual(await (await module.POST(post)).json(),{state:"inactive"});
 assert.equal(mutations,0);
});
