import {createHmac,randomInt,timingSafeEqual} from "node:crypto";

export type Locale="de"|"en"|"ru";
export type Tier=5|10|15;
export const PATH="/apps/ep-jardin";
export const TIERS={5:770,10:150,15:80} as const;
export const HOLD_MINUTES=15;
export const isUuid=(s:unknown):s is string=>typeof s==="string"&&/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(s);
export const isTier=(n:number):n is Tier=>n===5||n===10||n===15;
export const isLocale=(x:unknown):x is Locale=>x==="de"||x==="en"||x==="ru";

export function proxyIdentity(url:URL,secret:string,allowedShop:string,now=Date.now()):{customerId:string|null}|null {
 const q=url.searchParams;
 // The storefront sends no query parameters. Refuse duplicates/extra fields so every
 // interpreted parameter is unambiguous. Shopify app-proxy signing excludes signature.
 const core=["logged_in_customer_id","path_prefix","shop","timestamp"] as const;
 if(!secret||[...q.keys()].length!==5||[...core,"signature"].some(k=>q.getAll(k).length!==1))return null;
 const supplied=q.get("signature")!;
 const shop=q.get("shop");
 const path=q.get("path_prefix");
 const stamp=q.get("timestamp")!;
 const shopper=q.get("logged_in_customer_id")!;
 if(shop!==allowedShop||path!==PATH||!/^\d{10}$/.test(stamp)||!(/^[a-f0-9]{64}$/.test(supplied))||!(shopper===""||/^[1-9]\d{0,19}$/.test(shopper)))return null;
 if(Math.abs(Math.floor(now/1000)-Number(stamp))>180)return null;
 const canonical=core.map(k=>`${k}=${q.get(k)}`).sort().join("");
 const expected=createHmac("sha256",secret).update(canonical).digest();
 return timingSafeEqual(expected,Buffer.from(supplied,"hex"))?{customerId:shopper||null}:null;
}

export function chooseTier(consumed:Partial<Record<Tier,number>>,next:(limit:number)=>number=randomInt):Tier|null {
 const weights=([5,10,15] as const).map(t=>[t,Math.max(0,TIERS[t]-(consumed[t]||0))] as const);
 const total=weights.reduce((sum,[,n])=>sum+n,0);
 if(!total)return null;
 let index=next(total);
 for(const [tier,count] of weights){if(index<count)return tier;index-=count;}
 return null;
}

export type JardinStage="QA"|"LIVE"|"BOOTSTRAP";
export function jardinNativeTitle(stage:JardinStage,locale:Locale){
 if((stage!=="QA"&&stage!=="LIVE"&&stage!=="BOOTSTRAP")||!isLocale(locale))throw new Error("INVALID_NATIVE_JARDIN_TITLE");
 return "EPJARDIN_V2|"+stage+"|"+locale.toUpperCase();
}
export function shopifyDiscountInput({code,tier,customerId,collectionId,stage,locale,now=new Date()}:{code:string;tier:Tier;customerId:string;collectionId:string;stage:JardinStage;locale:Locale;now?:Date}){
 if(!/^EP-SHOP-[0-9A-F]{32}$/.test(code)||!isTier(tier)||!/^[1-9]\d{0,19}$/.test(customerId)||!/^gid:\/\/shopify\/Collection\/[1-9]\d*$/.test(collectionId))throw new Error("INVALID_COUPON_INPUT");
 return {
  title:jardinNativeTitle(stage,locale),code,startsAt:now.toISOString(),endsAt:null,
  usageLimit:1,appliesOncePerCustomer:true,
  context:{customers:{add:[`gid://shopify/Customer/${customerId}`]}},
  combinesWith:{orderDiscounts:false,productDiscounts:false,shippingDiscounts:false},
  customerGets:{value:{percentage:tier/100},items:{collections:{add:[collectionId]}}},
 };
}
