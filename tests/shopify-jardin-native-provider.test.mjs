import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import ts from "typescript";
import * as loadedRules from "../src/shared/server-lib/shopify-jardin/rules.ts";
const rules=loadedRules.default??loadedRules;
const load=fetch=>{
 const source=fs.readFileSync("src/shared/server-lib/shopify-jardin/providers.ts","utf8");
 const built=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
 const mod={exports:{}};
 const deps={"server-only":{},"./rules":rules};
 new Function("require","module","exports","fetch",built)(name=>deps[name],mod,mod.exports,fetch);
 return mod.exports;
};
const code="EP-SHOP-"+"A".repeat(32), collectionId="gid://shopify/Collection/93", stage="QA", locale="de";
const args={code,stage,locale,tier:10,customerId:"123"};
const cfg={shop:"fixture.myshopify.com",clientId:"mock-id",clientSecret:"mock-secret",collectionId};
const record={
 id:"gid://shopify/DiscountCodeNode/1",
 codeDiscount:{__typename:"DiscountCodeBasic",title:"EPJARDIN_V2|QA|DE",status:"ACTIVE",appliesOncePerCustomer:true,usageLimit:1,endsAt:null,
 codes:{nodes:[{code}],pageInfo:{hasNextPage:false}},combinesWith:{orderDiscounts:false,productDiscounts:false,shippingDiscounts:false},
 context:{__typename:"DiscountCustomers",customers:[{id:"gid://shopify/Customer/123"}]},
 customerGets:{value:{__typename:"DiscountPercentage",percentage:.10},items:{__typename:"DiscountCollections",collections:{nodes:[{id:collectionId}],pageInfo:{hasNextPage:false}}}}
 }
};
function fixture(readback,preexisting=false){
 const timeline=[],ret=result=>Response.json(result);
 let lookups=0;
 const provider=load(async(url,spec)=>{
  if(url.endsWith("/admin/oauth/access_token"))return ret({access_token:"mock-token",expires_in:3600});
  assert.equal(url,"https://fixture.myshopify.com/admin/api/2026-10/graphql.json");
  const {query,variables}=JSON.parse(spec.body);
  if(query.includes("query JardinDiscount")){
   timeline.push("lookup"); assert.equal(variables.code,code);++lookups;
   return ret({data:{codeDiscountNodeByCode:preexisting||lookups>1?readback:null}});
  }
  assert(query.includes("mutation JardinCreate"));
  timeline.push("create");assert.equal(variables.input.title,"EPJARDIN_V2|QA|DE");
  assert(!variables.input.title.includes(code));
  return ret({data:{discountCodeBasicCreate:{codeDiscountNode:record,userErrors:[]}}});
 });
 return {provider,timeline};
}
test("a create is independently looked up, retry only reuses existing verified discount",async()=>{
 const fresh=fixture(record);
 assert.equal(await fresh.provider.ensureShopifyCode(cfg,args),record.id);
 assert.deepEqual(fresh.timeline,["lookup","create","lookup"]);
 const retry=fixture(record,true);
 assert.equal(await retry.provider.ensureShopifyCode(cfg,args),record.id);
 assert.deepEqual(retry.timeline,["lookup"]);
});
test("fails closed on absent readback and native title, code, customer, or policy mismatch",async()=>{
 const mutationValues=[
 null,{...record,codeDiscount:{...record.codeDiscount,title:"EPJARDIN_V2|LIVE|DE"}},
 {...record,codeDiscount:{...record.codeDiscount,codes:{...record.codeDiscount.codes,nodes:[{code},{code:"unexpected"}]}}},
 {...record,codeDiscount:{...record.codeDiscount,context:{__typename:"DiscountCustomers",customers:[{id:"gid://shopify/Customer/999"}]}}},
 {...record,codeDiscount:{...record.codeDiscount,combinesWith:{orderDiscounts:true,productDiscounts:false,shippingDiscounts:false}}},
 ];
 for(const value of mutationValues){const f=fixture(value); await assert.rejects(f.provider.ensureShopifyCode(cfg,args),/SHOPIFY_DISCOUNT_NOT_VERIFIED/);}
});
