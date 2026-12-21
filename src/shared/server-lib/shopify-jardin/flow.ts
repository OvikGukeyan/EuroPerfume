import {isLocale,isTier,type Locale,type Tier} from "./rules";

export const FLOW_HANDLE="ep-jardin-award-ready";
export type FlowResult="flow_accepted"|"flow_rejected"|"flow_unknown";
const LIVE_SHOP="bf161c-cg.myshopify.com";
const LIVE_ORIGIN="https://europerfume.eu";
export function campaignConfig(env:Record<string,string|undefined>){
 if(env.EP_SHOPIFY_JARDIN_ENABLED!=="yes")return null;
 const mode=env.EP_SHOPIFY_JARDIN_MODE,shop=env.EP_SHOPIFY_JARDIN_SHOP,origin=env.EP_SHOPIFY_JARDIN_ORIGIN;
 const clientId=env.EP_SHOPIFY_JARDIN_CLIENT_ID,clientSecret=env.EP_SHOPIFY_JARDIN_CLIENT_SECRET;
 const collectionId=env.EP_SHOPIFY_JARDIN_ELIGIBLE_COLLECTION;
 const testEmail=env.EP_SHOPIFY_JARDIN_TEST_EMAIL?.trim().toLowerCase();
 if(!shop||!/^[a-z0-9][a-z0-9-]*\.myshopify\.com$/.test(shop)||!origin||!clientId||!clientSecret||
    !collectionId||!/^gid:\/\/shopify\/Collection\/[1-9][0-9]*$/.test(collectionId))return null;
 if(mode==="production"&&shop===LIVE_SHOP&&origin===LIVE_ORIGIN&&!testEmail)return {mode,shop,origin,clientId,clientSecret,collectionId};
 if(mode==="test"&&shop!==LIVE_SHOP&&origin==="https://"+shop&&testEmail&&/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(testEmail))
    return {mode,shop,origin,clientId,clientSecret,collectionId,testEmail};
 return null;
}
export function storefrontOriginAllowed(supplied:string|null,config:{origin:string}){
 // Shopify can omit an Origin header while proxying. Any supplied Origin must match exactly.
 return supplied===null||supplied===config.origin;
}
export const FLOW_MUTATION="mutation JardinFlow($handle:String!,$payload:JSON!){flowTriggerReceive(handle:$handle,payload:$payload){userErrors{field message}}}";
type Award={customerId:string;code:string;tier:Tier;locale:Locale;awardReference:string};
export function buildFlowRequest(input:Award){
 const customerId=Number(input.customerId);
 if(!/^[1-9][0-9]*$/.test(input.customerId)||!Number.isSafeInteger(customerId)||!/^EP-SHOP-[0-9A-F]{32}$/.test(input.code)||
    !isTier(input.tier)||!isLocale(input.locale)||!/^gid:\/\/shopify\/(DiscountCodeNode|DiscountNode)\/[1-9][0-9]*$/.test(input.awardReference))return null;
 return {handle:FLOW_HANDLE,payload:{customer_id:customerId,Locale:input.locale,"Award reference":input.awardReference,"Discount percentage":input.tier,"Discount code":input.code}};
}
export async function dispatchFlow(send:(query:string,variables:Record<string,unknown>)=>Promise<unknown>,input:Award):Promise<FlowResult>{
 const args=buildFlowRequest(input);
 if(!args)return "flow_rejected";
 try{
  const result=await send(FLOW_MUTATION,args) as {flowTriggerReceive?:{userErrors?:unknown[]}}|null;
  const errors=result?.flowTriggerReceive?.userErrors;
  if(!Array.isArray(errors))return "flow_unknown";
  return errors.length?"flow_rejected":"flow_accepted";
 }catch{return "flow_unknown";}
}
