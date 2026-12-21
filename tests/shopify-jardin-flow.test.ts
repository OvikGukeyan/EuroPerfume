import test from "node:test";
import assert from "node:assert/strict";
import {buildFlowRequest,campaignConfig,dispatchFlow,FLOW_HANDLE,storefrontOriginAllowed} from "../src/shared/server-lib/shopify-jardin/flow";

const testEnv={
 EP_SHOPIFY_JARDIN_ENABLED:"yes",EP_SHOPIFY_JARDIN_MODE:"test",EP_SHOPIFY_JARDIN_SHOP:"jardin-qa.myshopify.com",
 EP_SHOPIFY_JARDIN_ORIGIN:"https://jardin-qa.myshopify.com",EP_SHOPIFY_JARDIN_CLIENT_ID:"fixture-id",
 EP_SHOPIFY_JARDIN_CLIENT_SECRET:"fixture-not-a-secret",EP_SHOPIFY_JARDIN_ELIGIBLE_COLLECTION:"gid://shopify/Collection/12",
 EP_SHOPIFY_JARDIN_TEST_EMAIL:"fixture@example.test",
};
const award={customerId:"12345",code:"EP-SHOP-"+"A".repeat(32),tier:10 as const,locale:"de" as const,awardReference:"gid://shopify/DiscountCodeNode/333"};
test("explicit inactive default, exact shop and HTTPS origin, recipient allowlist for test",()=>{
 assert.equal(campaignConfig({}),null);
 assert.equal(campaignConfig({...testEnv,EP_SHOPIFY_JARDIN_ENABLED:"no"}),null);
 assert.equal(campaignConfig({...testEnv,EP_SHOPIFY_JARDIN_SHOP:"bf161c-cg.myshopify.com",EP_SHOPIFY_JARDIN_ORIGIN:"https://bf161c-cg.myshopify.com"}),null);
 assert.equal(campaignConfig({...testEnv,EP_SHOPIFY_JARDIN_TEST_EMAIL:undefined}),null);
 assert.equal(campaignConfig({...testEnv,EP_SHOPIFY_JARDIN_ORIGIN:"https://jardin-qa.myshopify.com/wrong"}),null);
 assert.equal(campaignConfig({...testEnv,EP_SHOPIFY_JARDIN_MODE:"production"}),null);
 const cfg=campaignConfig(testEnv);assert.ok(cfg);
 assert.equal(storefrontOriginAllowed("https://europerfume.eu",cfg),false);
 assert.equal(storefrontOriginAllowed(cfg.origin,cfg),true);
 assert.equal(storefrontOriginAllowed(null,cfg),true);
 const prod=campaignConfig({...testEnv,EP_SHOPIFY_JARDIN_MODE:"production",EP_SHOPIFY_JARDIN_SHOP:"bf161c-cg.myshopify.com",EP_SHOPIFY_JARDIN_ORIGIN:"https://europerfume.eu",EP_SHOPIFY_JARDIN_TEST_EMAIL:undefined});
 assert.equal(prod?.mode,"production");
});
test("official fixture payload contains a numeric customer reference and no token, email or URL",()=>{
 assert.deepEqual(buildFlowRequest(award),{
  handle:FLOW_HANDLE,payload:{customer_id:12345,Locale:"de","Award reference":"gid://shopify/DiscountCodeNode/333","Discount percentage":10,"Discount code":award.code}
 });
 assert.equal(buildFlowRequest({...award,customerId:"9007199254740993"}),null);
 assert.equal(buildFlowRequest({...award,awardReference:"reservation-fixture"}),null);
});
test("Flow receipt is not Omnisend delivery; each attempt makes at most one call",async()=>{
 let calls=0;
 assert.equal(await dispatchFlow(async(query,variables)=>{
  calls++;assert.match(query,/flowTriggerReceive/);assert.deepEqual(variables,buildFlowRequest(award));
  return {flowTriggerReceive:{userErrors:[]}};
 },award),"flow_accepted");
 assert.equal(calls,1);
 assert.equal(await dispatchFlow(async()=>({flowTriggerReceive:{userErrors:[{message:"fixture failure"}]}}),award),"flow_rejected");
 assert.equal(await dispatchFlow(async()=>({flowTriggerReceive:null}),award),"flow_unknown");
 assert.equal(await dispatchFlow(async()=>{calls++;throw Error("transport unknown");},award),"flow_unknown");
 assert.equal(await dispatchFlow(async()=>{calls++;}, {...award,code:"invalid"}),"flow_rejected");
 assert.equal(calls,2);
});
