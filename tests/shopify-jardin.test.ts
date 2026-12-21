import test from "node:test";
import assert from "node:assert/strict";
import {createHmac} from "node:crypto";
import {SHOP,PATH,TIERS,chooseTier,eventContent,proxyIdentity,shopifyDiscountInput} from "../src/shared/server-lib/shopify-jardin/rules";

test("the 1,000 candidate Shopify slots do not use the 65-code Vercel inventory",()=>{
 assert.equal(Object.values(TIERS).reduce((a,b)=>a+b,0),1000);
 assert.equal(chooseTier({},()=>0),5);assert.equal(chooseTier({},()=>770),10);assert.equal(chooseTier({},()=>920),15);
 assert.equal(chooseTier({5:770,10:150,15:79},()=>0),15);
 assert.equal(chooseTier({5:770,10:150,15:80}),null);
});
test("official Shopify app-proxy verification recognizes the signed shop and customer",()=>{
 const now=1797843600000, secret="fixture-only-secret";
 const args={logged_in_customer_id:"123",path_prefix:PATH,shop:SHOP,timestamp:String(now/1000)};
 const signature=createHmac("sha256",secret).update(Object.entries(args).map(([k,v])=>k+"="+v).sort().join("")).digest("hex");
 const u=new URL("https://example.test/api/shopify-jardin/proxy?"+new URLSearchParams({...args,signature}));
 assert.deepEqual(proxyIdentity(u,secret,now),{customerId:"123"});
 assert.equal(proxyIdentity(u,secret,now+181000),null);
 assert.equal(proxyIdentity(u,"different-fixture-secret",now),null);
});
test("Shopify object limits one native code to its Shopify account and regular product collection without expiry or stacking",()=>{
 const code="EP-SHOP-"+"A".repeat(32);
 const d=shopifyDiscountInput({code,tier:15,customerId:"123",collectionId:"gid://shopify/Collection/93"});
 assert.strictEqual(d.endsAt,null);assert.strictEqual(d.usageLimit,1);assert.strictEqual(d.appliesOncePerCustomer,true);
 assert.deepEqual(d.context,{customers:{add:["gid://shopify/Customer/123"]}});
 assert.deepEqual(d.customerGets,{value:{percentage:.15},items:{collections:{add:["gid://shopify/Collection/93"]}}});
 assert.deepEqual(d.combinesWith,{orderDiscounts:false,productDiscounts:false,shippingDiscounts:false});
 assert.throws(()=>shopifyDiscountInput({code,tier:15,customerId:"123",collectionId:""}));
 const e=eventContent("fixture@example.test",code,15,"ru");
 assert.equal(e.eventName,"ep_shopify_jardin_code_ready_v1");assert.deepEqual(e.contact,{email:"fixture@example.test"});
 const link=new URL(e.properties.discountUrl);assert.equal(link.hostname,"europerfume.eu");assert.equal(link.searchParams.get("redirect"),"/ru");
 assert.equal(e.properties.locale,"ru");
});
