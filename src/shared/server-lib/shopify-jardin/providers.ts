import "server-only";
import {SHOP,eventContent,shopifyDiscountInput,type Locale,type Tier} from "./rules";

type Config={clientId:string;clientSecret:string;omnisendKey:string;collectionId:string};
const timeOut=()=>AbortSignal.timeout(6000);
let auth:{owner:string;token:string;expires:number}|null=null;
async function token(config:Config){
 if(auth&&auth.owner===config.clientId&&auth.expires>Date.now()+60000)return auth.token;
 const response=await fetch(`https://${SHOP}/admin/oauth/access_token`,{
  method:"POST",headers:{"content-type":"application/x-www-form-urlencoded"},
  body:new URLSearchParams({grant_type:"client_credentials",client_id:config.clientId,client_secret:config.clientSecret}),signal:timeOut(),cache:"no-store",
 });
 if(!response.ok)throw Error("SHOPIFY_AUTH");
 const data:{access_token?:string;expires_in?:number}=await response.json();
 if(!data.access_token||!data.expires_in)throw Error("SHOPIFY_AUTH");
 auth={owner:config.clientId,token:data.access_token,expires:Date.now()+data.expires_in*1000};
 return auth.token;
}
async function shopify<T>(cfg:Config,query:string,variables:Record<string,unknown>):Promise<T>{
 const response=await fetch(`https://${SHOP}/admin/api/2026-10/graphql.json`,{
  method:"POST",headers:{"content-type":"application/json","x-shopify-access-token":await token(cfg)},body:JSON.stringify({query,variables}),signal:timeOut(),cache:"no-store",
 });
 if(!response.ok){if(response.status===401)auth=null;throw Error("SHOPIFY_API");}
 const data:{data?:T;errors?:unknown[]}=await response.json();
 if(data.errors?.length||!data.data)throw Error("SHOPIFY_GRAPHQL");
 return data.data;
}

export async function confirmedShopifyEmail(cfg:Config,customerId:string):Promise<string|null>{
 const row=await shopify<{customer:{verifiedEmail:boolean;defaultEmailAddress:{emailAddress:string;validFormat:boolean}|null}|null}>(cfg,
  "query JardinCustomer($id:ID!){customer(id:$id){verifiedEmail defaultEmailAddress{emailAddress validFormat}}}",
  {id:`gid://shopify/Customer/${customerId}`});
 return row.customer?.verifiedEmail&&row.customer.defaultEmailAddress?.validFormat?row.customer.defaultEmailAddress.emailAddress:null;
}

const definition=`id codeDiscount { __typename ... on DiscountCodeBasic {
  appliesOncePerCustomer usageLimit endsAt status
  combinesWith { orderDiscounts productDiscounts shippingDiscounts }
  context { __typename ... on DiscountCustomers { customers { id } } }
  customerGets {
    value { __typename ... on DiscountPercentage { percentage } }
    items { __typename ... on DiscountCollections { collections(first:2) { nodes { id } pageInfo { hasNextPage } } } }
  }
} }`;
type DiscountNode={
 id:string;codeDiscount:{
  __typename:string;appliesOncePerCustomer:boolean;usageLimit:number|null;endsAt:string|null;status:string;
  combinesWith:{orderDiscounts:boolean;productDiscounts:boolean;shippingDiscounts:boolean};
  context:{__typename:string;customers?:{id:string}[]};
  customerGets:{value:{__typename:string;percentage?:number};items:{__typename:string;collections?:{nodes:{id:string}[];pageInfo:{hasNextPage:boolean}}}};
 };
};
function validDefinition(node:DiscountNode,tier:Tier,customerId:string,collectionId:string){
 const d=node.codeDiscount;
 const groups=d.customerGets?.items.collections;
 return d.__typename==="DiscountCodeBasic"&&d.status==="ACTIVE"&&d.appliesOncePerCustomer===true&&d.usageLimit===1&&d.endsAt===null&&
  d.combinesWith.orderDiscounts===false&&d.combinesWith.productDiscounts===false&&d.combinesWith.shippingDiscounts===false&&
  d.context.__typename==="DiscountCustomers"&&d.context.customers?.length===1&&d.context.customers[0].id===`gid://shopify/Customer/${customerId}`&&
  d.customerGets.value.__typename==="DiscountPercentage"&&Math.abs(Number(d.customerGets.value.percentage)-tier/100)<1e-8&&
  d.customerGets.items.__typename==="DiscountCollections"&&groups?.nodes.length===1&&groups.nodes[0].id===collectionId&&!groups.pageInfo.hasNextPage;
}

export async function ensureShopifyCode(cfg:Config,input:{code:string;tier:Tier;customerId:string}){
 const lookup=async()=> (await shopify<{codeDiscountNodeByCode:DiscountNode|null}>(cfg,
  `query JardinDiscount($code:String!){codeDiscountNodeByCode(code:$code){${definition}}}`,{code:input.code})).codeDiscountNodeByCode;
 let found=await lookup();
 if(!found){
  const res=await shopify<{discountCodeBasicCreate:{codeDiscountNode:DiscountNode|null;userErrors:{code?:string}[]}}>(cfg,
   `mutation JardinCreate($input:DiscountCodeBasicInput!){discountCodeBasicCreate(basicCodeDiscount:$input){codeDiscountNode{${definition}} userErrors{code}}}`,
   {input:shopifyDiscountInput({...input,collectionId:cfg.collectionId})});
  found=res.discountCodeBasicCreate.codeDiscountNode??await lookup();
 }
 if(!found||!validDefinition(found,input.tier,input.customerId,cfg.collectionId))throw Error("SHOPIFY_DISCOUNT_NOT_VERIFIED");
 return found.id;
}

export async function sendShopifyJardinEvent(cfg:Config,input:{email:string;code:string;tier:Tier;locale:Locale;token:string}):Promise<"accepted"|"unknown"|"rejected">{
 // Omnisend's event ID does not dedupe real-time workflow deliveries. The DB reserves
 // the only attempt before invoking this call. Do not retry an uncertain acceptance.
 try{
  const response=await fetch("https://api.omnisend.com/api/events",{
   method:"POST",headers:{"content-type":"application/json","Omnisend-Version":"2026-03-15","X-API-KEY":cfg.omnisendKey},
   body:JSON.stringify({...eventContent(input.email,input.code,input.tier,input.locale),eventID:input.token}),signal:timeOut(),cache:"no-store",
  });
  return response.ok?"accepted":response.status>=500?"unknown":"rejected";
 }catch { return "unknown"; }
}
