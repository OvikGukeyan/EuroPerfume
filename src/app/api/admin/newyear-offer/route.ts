import {randomBytes} from "node:crypto";
import {NextResponse} from "next/server";
import {Prisma,UserRole} from "@prisma/client";
import {prisma} from "@/prisma/prisma-client";
import {getUserSession} from "@/src/shared/server-lib/get-user-session";
import {marketingOptOutToken,optOutUserId} from "@/src/shared/server-lib/marketing-optout";
import {NEWYEAR_OFFER,newyearOfferOpen} from "@/src/shared/lib/subscriber-offer";
import {NEWYEAR_CAMPAIGN_ID as campaignId,NEWYEAR_CAMPAIGN_NAME,NEWYEAR_ORIGIN,NEWYEAR_SUBJECT,NEWYEAR_TERMS} from "@/src/shared/lib/newyear-newsletter-config";
import {renderNewyearNewsletter,newyearAttachments} from "@/src/shared/lib/newyear-newsletter-template";

const audience={verified:{not:null},accountConsent:{is:{marketingConfirmedAt:{not:null},marketingWithdrawnAt:null}}} as const;
const dates={startsAt:new Date(NEWYEAR_OFFER.startsAt),endsAt:new Date(NEWYEAR_OFFER.endsAt)};
const provider="https://api.resend.com";
export const maxDuration=60;
async function authorized(){return (await getUserSession())?.role===UserRole.ADMIN;}
function sameProductionOrigin(request:Request){
 return new URL(request.url).origin===NEWYEAR_ORIGIN&&request.headers.get("origin")===NEWYEAR_ORIGIN;
}
async function policyReady(){
 const [row]=await prisma.$queryRaw<{ready:boolean}[]>`
  SELECT EXISTS (SELECT 1 FROM pg_constraint
   WHERE conrelid='public."CouponPolicy"'::regclass
   AND conname='CouponPolicy_kind_check' AND convalidated
   AND pg_get_constraintdef(oid) LIKE '%EPNEW15-%') AS ready`;
 return row?.ready===true;
}
async function status(){
 const rows=await prisma.marketingDelivery.groupBy({by:["status"],where:{campaignId},_count:{_all:true}});
 return {counts:Object.fromEntries(rows.map(row=>[row.status,row._count._all])),
   eligible:await prisma.user.count({where:audience}),
   prepared:Boolean(await prisma.marketingCampaign.findUnique({where:{id:campaignId},select:{id:true}})),
   open:newyearOfferOpen(Date.now()),policyReady:await policyReady()};
}
export async function GET(){
 if(!await authorized())return NextResponse.json({error:"FORBIDDEN"},{status:403});
 return NextResponse.json(await status(),{headers:{"Cache-Control":"no-store"}});
}

export async function POST(request:Request){
 if(!sameProductionOrigin(request)||!await authorized())return NextResponse.json({error:"FORBIDDEN"},{status:403});
 const input=await request.json().catch(()=>null);
 if(input?.campaignId!==campaignId||!["prepare_draft","send_approved"].includes(input?.action))
  return NextResponse.json({error:"INPUT"},{status:400});
 if(!newyearOfferOpen(Date.now()))return NextResponse.json({error:"OUTSIDE_APPROVED_DATES"},{status:409});
 if(input.action==="prepare_draft"){
  // This action never creates coupon codes, calls the provider or sends email.
  const existing=await prisma.marketingCampaign.findUnique({where:{id:campaignId},select:{id:true}});
  if(existing)return NextResponse.json(await status());
  const users=await prisma.user.findMany({where:audience,select:{id:true},orderBy:{id:"asc"},take:501});
  if(!users.length||users.length>500||!Number.isSafeInteger(input.expectedEligible)||input.expectedEligible!==users.length)return NextResponse.json({error:"AUDIENCE_CHANGED"},{status:409});
  try {
   await prisma.marketingCampaign.create({data:{id:campaignId,segment:"ALL",name:NEWYEAR_CAMPAIGN_NAME,status:"SUBSCRIBER_ONLY",
     subjectDe:NEWYEAR_SUBJECT,subjectRu:NEWYEAR_SUBJECT,bodyRu:"Утверждённое письмо только на немецком языке.",
     bodyDe:NEWYEAR_TERMS,deliveries:{create:users.map(user=>({userId:user.id}))}}});
  }catch(e){if(!(e instanceof Prisma.PrismaClientKnownRequestError&&e.code==="P2002"))throw e;}
  return NextResponse.json(await status());
 }
 // Sending is a separate explicit operation on the prepared, fixed consented cohort.
 if(input.confirmation!=="SEND_NEWYEAR_15")return NextResponse.json({error:"CONFIRMATION_REQUIRED"},{status:409});
 const campaign=await prisma.marketingCampaign.findUnique({where:{id:campaignId},select:{id:true,status:true}});
 if(campaign?.status!=="SUBSCRIBER_ONLY")return NextResponse.json({error:"QUEUE_NOT_READY"},{status:409});
 if(!await policyReady())return NextResponse.json({error:"NEWYEAR_POLICY_MIGRATION_REQUIRED"},{status:503});
 const key=process.env.RESEND_API_KEY;
 if(!key||optOutUserId(marketingOptOutToken(1))!==1)return NextResponse.json({error:"EMAIL_NOT_READY"},{status:503});
 const queued=await prisma.marketingDelivery.findMany({where:{campaignId,status:"QUEUED"},select:{id:true,userId:true},
  orderBy:{userId:"asc"},take:5});
 for(const row of queued){
  if(!newyearOfferOpen(Date.now()))break;
  const claim=await prisma.marketingDelivery.updateMany({where:{id:row.id,status:"QUEUED"},data:{status:"SENDING"}});
  if(!claim.count)continue;
  const code="EPNEW15-"+randomBytes(10).toString("hex").toUpperCase();
  let providerCalled=false;
  try{
   const recipient=await prisma.user.findFirst({where:{id:row.userId,...audience},select:{email:true,fullName:true}});
   if(!recipient?.email){
    await prisma.marketingDelivery.update({where:{id:row.id},data:{status:"SKIPPED",lastError:"CONSENT_NOT_CURRENT"}});
    continue;
   }
   const token=marketingOptOutToken(row.userId);
   const html=renderNewyearNewsletter(code,token,recipient.fullName);
   const subject=NEWYEAR_SUBJECT;
   await prisma.$transaction([
    prisma.promoCode.create({data:{code,discount:NEWYEAR_OFFER.percentage,expiresAt:dates.endsAt}}),
    prisma.couponPolicy.create({data:{code,kind:`SUBSCRIBER:${row.userId}`,globalLimit:1,perUserLimit:1,...dates}})
   ]);
   const current=await prisma.user.findFirst({where:{id:row.userId,email:recipient.email,...audience},select:{id:true}});
   if(!current||!newyearOfferOpen(Date.now()))throw new Error("NOT_ELIGIBLE_NOW");
   providerCalled=true;
   const response=await fetch(provider+"/emails",{method:"POST",headers:{Authorization:"Bearer "+key,
     "Content-Type":"application/json","Idempotency-Key":"ep-newyear-2027/"+row.id},
     body:JSON.stringify({from:"Euro Perfume <info@euro-perfume.com>",to:[recipient.email],subject,html,attachments:newyearAttachments,text:"Dein persönlicher Neujahrsvorteil: 15 % auf teilnahmeberechtigte nicht reduzierte Duftabfüllungen bis 03.01.2027, 23:59 Uhr. Dein Code: "+code+". Zum Shop: "+NEWYEAR_ORIGIN+"/de. "+NEWYEAR_TERMS+" Newsletter abbestellen: "+NEWYEAR_ORIGIN+"/de/newsletter/leave?token="+encodeURIComponent(token),
      headers:{"List-Unsubscribe":"<"+NEWYEAR_ORIGIN+"/de/newsletter/leave?token="+encodeURIComponent(token)+">"}}),signal:AbortSignal.timeout(10000)});
   const result=response.ok?await response.json():null;
   if(typeof result?.id!=="string")throw new Error("PROVIDER_NOT_CONFIRMED");
   await prisma.marketingDelivery.update({where:{id:row.id},data:{status:"SENT",providerId:result.id,sentAt:new Date()}});
  }catch{
   if(!providerCalled)await prisma.promoCode.updateMany({where:{code},data:{isActive:false}});
   // Never automatically retry a provider ambiguity; a real message might already be accepted.
   await prisma.marketingDelivery.updateMany({where:{id:row.id,status:"SENDING"},data:{status:providerCalled?"UNKNOWN":"FAILED",lastError:providerCalled?"PROVIDER_NOT_CONFIRMED":"NOT_SENT"}});
  }
  await new Promise(resolve=>setTimeout(resolve,575));
 }
 return NextResponse.json(await status());
}
