import {createHash} from "node:crypto";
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
// This native-transport draft remains publication-blocked. A separately
// reviewed production canary and rollout gate are required before live enablement.
export function campaignReadinessEvidence(env:Record<string,string|undefined>,
 config:{mode:string;shop:string;collectionId:string},now=Date.now()){
 if(config.mode!=="test"||env.EP_SHOPIFY_JARDIN_READINESS_PROOF!=="native-discount-flow-omnisend-inbox-checkout-v1"||
    env.EP_SHOPIFY_JARDIN_READINESS_SHOP!==config.shop||
    env.EP_SHOPIFY_JARDIN_READINESS_COLLECTION!==config.collectionId)return false;
 const count=env.EP_SHOPIFY_JARDIN_READINESS_ELIGIBLE_COUNT??"";
 const proofAt=env.EP_SHOPIFY_JARDIN_READINESS_CHECKED_AT??"";
 if(!/^[1-9][0-9]{0,8}$/.test(count) || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/.test(proofAt))return false;
 const timestamp=Date.parse(proofAt);
 return Number.isFinite(timestamp) && new Date(timestamp).toISOString()===proofAt.replace("Z",".000Z") &&
   now>=timestamp && now-timestamp<24*60*60*1000;
}
export function storefrontOriginAllowed(supplied:string|null,config:{origin:string}){
 // Shopify can omit an Origin header while proxying. Any supplied Origin must match exactly.
 return supplied===null||supplied===config.origin;
}

const BOOTSTRAP_SHOP="euro-perfume-jardin-qa.myshopify.com";
const BOOTSTRAP_WINDOW_MS=90*60*1000;
export type BootstrapEvidence={customerId:string;openedAt:Date;expiresAt:Date};
export function campaignBootstrapEvidence(env:Record<string,string|undefined>,
 config:{mode:string;shop:string;origin:string;collectionId:string},now=Date.now()):BootstrapEvidence|null{
 const developmentRuntime=env.VERCEL_ENV==="preview"||(!env.VERCEL_ENV&&env.NODE_ENV==="development");
 if(env.EP_SHOPIFY_JARDIN_BOOTSTRAP!=="yes"||!developmentRuntime||config.mode!=="test"||
    config.shop!==BOOTSTRAP_SHOP||config.origin!=="https://"+BOOTSTRAP_SHOP||
    env.EP_SHOPIFY_JARDIN_BOOTSTRAP_FIXTURE!=="single-regular-price-product-no-mail-v1"||
    env.EP_SHOPIFY_JARDIN_BOOTSTRAP_COLLECTION!==config.collectionId)return null;
 const customerId=env.EP_SHOPIFY_JARDIN_BOOTSTRAP_CUSTOMER_ID??"";
 const fingerprint=env.EP_SHOPIFY_JARDIN_BOOTSTRAP_DB_SHA256??"";
 const db=env.DATABASE_URL;
 const proofAt=env.EP_SHOPIFY_JARDIN_BOOTSTRAP_CHECKED_AT??"";
 if(!/^[1-9]\d{0,19}$/.test(customerId)||!db||!/^[a-f0-9]{64}$/.test(fingerprint)||
    createHash("sha256").update(db).digest("hex")!==fingerprint||
    !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/.test(proofAt))return null;
 const timestamp=Date.parse(proofAt);
 if(!Number.isFinite(timestamp)||new Date(timestamp).toISOString()!==proofAt.replace("Z",".000Z")||
    timestamp>now||now-timestamp>=BOOTSTRAP_WINDOW_MS)return null;
 return {customerId,openedAt:new Date(timestamp),expiresAt:new Date(timestamp+BOOTSTRAP_WINDOW_MS)};
}
