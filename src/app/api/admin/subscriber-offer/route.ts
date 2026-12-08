import {randomBytes} from "node:crypto";
import {NextResponse} from "next/server";
import {UserRole} from "@prisma/client";
import {prisma} from "@/prisma/prisma-client";
import {getUserSession} from "@/src/shared/server-lib/get-user-session";
import {marketingOptOutToken,optOutUserId} from "@/src/shared/server-lib/marketing-optout";
import {SUBSCRIBER_OFFER,subscriberOfferSendOpen} from "@/src/shared/lib/subscriber-offer";
import {renderSubscriberNewsletter,SUBSCRIBER_CAMPAIGN_ID as campaignId,SUBSCRIBER_ORIGIN,SUBSCRIBER_SUBJECT} from "@/src/shared/lib/subscriber-newsletter-template";

const audience={verified:{not:null},accountConsent:{is:{marketingConfirmedAt:{not:null},marketingWithdrawnAt:null}}} as const;
const dates={startsAt:new Date(SUBSCRIBER_OFFER.startsAt),endsAt:new Date(SUBSCRIBER_OFFER.endsAt)};
const provider="https://api.resend.com";
async function authorized(){return (await getUserSession())?.role===UserRole.ADMIN;}
export async function GET(){
 if(!await authorized())return NextResponse.json({error:"FORBIDDEN"},{status:403});
 const rows=await prisma.marketingDelivery.findMany({where:{campaignId},select:{status:true,providerId:true}});
 const counts:Record<string,number>={};
 for(const row of rows)counts[row.status]=(counts[row.status]??0)+1;
 const states:Record<string,number>={};
 const key=process.env.RESEND_API_KEY;
 if(key) for(const row of rows.filter(r=>r.status==="SENT"&&r.providerId)){
  try{
   const r=await fetch(provider+"/emails/"+encodeURIComponent(row.providerId!),{headers:{Authorization:"Bearer "+key},cache:"no-store"});
   const data=r.ok?await r.json():null;
   const event=typeof data?.last_event==="string"?data.last_event:"unknown";
   states[event]=(states[event]??0)+1;
  }catch{states.unknown=(states.unknown??0)+1;}
  await new Promise(resolve=>setTimeout(resolve,575));
 }
 return NextResponse.json({counts,providerLastEvent:states,eligible:await prisma.user.count({where:audience})},{headers:{"Cache-Control":"no-store"}});
}

export async function POST(request:Request){
 if(new URL(request.url).origin!==SUBSCRIBER_ORIGIN||request.headers.get("origin")!==SUBSCRIBER_ORIGIN||!await authorized())return NextResponse.json({error:"FORBIDDEN"},{status:403});
 const input=await request.json().catch(()=>null);
 if(input?.action!=="send_approved"||input?.campaignId!==campaignId)return NextResponse.json({error:"INPUT"},{status:400});
 if(!subscriberOfferSendOpen(Date.now()))return NextResponse.json({error:"OUTSIDE_APPROVED_DATES"},{status:409});
 const key=process.env.RESEND_API_KEY;
 if(!key||optOutUserId(marketingOptOutToken(1))!==1)return NextResponse.json({error:"EMAIL_NOT_READY"},{status:503});
 // No generic newsletter path may send this campaign. Queue a fixed consented cohort once.
 let campaign=await prisma.marketingCampaign.findUnique({where:{id:campaignId},select:{id:true}});
 if(!campaign){
  const valid=await prisma.product.count({where:{id:{in:[710,709,588]},categoryId:1,available:true,discountPrice:null,
   OR:[{dayOfferStartsAt:null},{dayOfferEndsAt:null},{dayOfferStartsAt:{gte:dates.endsAt}},{dayOfferEndsAt:{lte:dates.startsAt}}]}});
  if(valid!==3)return NextResponse.json({error:"FEATURED_PRODUCTS_CHANGED"},{status:409});
  const users=await prisma.user.findMany({where:audience,select:{id:true},take:101});
  if(!users.length||users.length>100)return NextResponse.json({error:"AUDIENCE_CHANGED"},{status:409});
  try {
   campaign=await prisma.marketingCampaign.create({data:{id:campaignId,segment:"ALL",name:"EURO PERFUME · 09–11.12.2026 · 10 %",status:"SUBSCRIBER_ONLY",
    subjectDe:SUBSCRIBER_SUBJECT,subjectRu:SUBSCRIBER_SUBJECT,bodyRu:"Утверждённое письмо только на немецком.",bodyDe:"Freigegebener Newsletter: 10 % ab 80 € ohne Sale.",
    deliveries:{create:users.map(user=>({userId:user.id}))}},select:{id:true}});
  }catch(e){if((e as {code?:string}).code!=="P2002")throw e;campaign=await prisma.marketingCampaign.findUnique({where:{id:campaignId},select:{id:true}});}
 }
 if(!campaign)return NextResponse.json({error:"QUEUE_NOT_READY"},{status:503});
 const queued=await prisma.marketingDelivery.findMany({where:{campaignId,status:"QUEUED"},select:{id:true,userId:true},orderBy:{userId:"asc"},take:5});
 for(const row of queued){
  if(!subscriberOfferSendOpen(Date.now()))break;
  // Claim globally once. An ambiguous call remains UNKNOWN and is never auto-retried.
  const claim=await prisma.marketingDelivery.updateMany({where:{id:row.id,status:"QUEUED"},data:{status:"SENDING"}});
  if(!claim.count)continue;
  const code="EPDEC10-"+randomBytes(10).toString("hex").toUpperCase();
  let providerCalled=false;
  try{
   const recipient=await prisma.user.findFirst({where:{id:row.userId,...audience},select:{email:true}});
   if(!recipient?.email){
    await prisma.marketingDelivery.update({where:{id:row.id},data:{status:"SKIPPED",lastError:"CONSENT_NOT_CURRENT"}});
    continue;
   }
   const token=marketingOptOutToken(row.userId);
   const html=renderSubscriberNewsletter(code,token);
   await prisma.$transaction([
    prisma.promoCode.create({data:{code,discount:10,expiresAt:dates.endsAt}}),
    prisma.couponPolicy.create({data:{code,kind:`SUBSCRIBER:${row.userId}`,globalLimit:1,perUserLimit:1,...dates}})
   ]);
   const current=await prisma.user.findFirst({where:{id:row.userId,email:recipient.email,...audience},select:{id:true}});
   if(!current||!subscriberOfferSendOpen(Date.now()))throw new Error("NOT_ELIGIBLE_NOW");
   providerCalled=true;
   const r=await fetch(provider+"/emails",{method:"POST",headers:{Authorization:"Bearer "+key,"Content-Type":"application/json","Idempotency-Key":"ep-subscriber-dec26/"+row.id},
    body:JSON.stringify({from:"Euro Perfume <info@euro-perfume.com>",to:[recipient.email],subject:SUBSCRIBER_SUBJECT,html,
     headers:{"List-Unsubscribe":"<"+SUBSCRIBER_ORIGIN+"/de/newsletter/leave?token="+encodeURIComponent(token)+">"}}),signal:AbortSignal.timeout(10000)});
   const response=r.ok?await r.json():null;
   if(typeof response?.id!=="string")throw new Error("PROVIDER_NOT_CONFIRMED");
   await prisma.marketingDelivery.update({where:{id:row.id},data:{status:"SENT",providerId:response.id,sentAt:new Date()}});
  }catch{
   if(!providerCalled)await prisma.promoCode.updateMany({where:{code},data:{isActive:false}});
   await prisma.marketingDelivery.updateMany({where:{id:row.id,status:"SENDING"},data:{status:providerCalled?"UNKNOWN":"FAILED",lastError:providerCalled?"PROVIDER_NOT_CONFIRMED":"NOT_SENT"}});
  }
  await new Promise(resolve=>setTimeout(resolve,575));
 }
 const left=await prisma.marketingDelivery.count({where:{campaignId,status:"QUEUED"}});
 return NextResponse.json({queued:left});
}
