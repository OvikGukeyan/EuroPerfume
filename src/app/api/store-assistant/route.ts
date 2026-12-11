import {assistantBodyLimit,assistantQuestionLimit} from '@/src/shared/lib/assistant-input-limits';
import {recommendationBrowseLimit} from '@/src/shared/lib/store-assistant';
import {after, NextRequest, NextResponse} from 'next/server';
import {z} from 'zod';
import {isGiftCampaignQuestion} from '@/src/shared/lib/assistant-checkout-faq';
import {adaptBottlePicker,onlineFragranceGuide} from '@/src/shared/server-lib/assistant-online-references';
import {catalogName} from '@/src/shared/lib/assistant-name-search';
import {faq,type Answer} from '@/src/shared/lib/store-assistant';
import {persianGoldGiftState} from '@/src/shared/server-lib/persian-gold-gift';
import {storeAssistantCatalog} from '@/src/shared/server-lib/store-assistant-catalog';
import {assistantFeedbackReason} from '@/src/shared/lib/assistant-review-privacy';
import {classifyUnansweredAssistantQuestion} from '@/src/shared/lib/assistant-review-topic';
import {recordAssistantQuestion,recordAssistantReview} from '@/src/shared/server-lib/assistant-review';

import {getUserSession} from '@/src/shared/server-lib/get-user-session';
import {UserRole} from '@prisma/client';
import {shouldRecordAssistantStats} from '@/src/shared/lib/assistant-stats-policy';

export const dynamic='force-dynamic';
const headers={'Cache-Control':'private, no-store','X-Robots-Tag':'noindex, nofollow'};
// Older loaded tabs may send the former opt-in; its value is ignored.
const common={language:z.enum(['ru','de']),shareReview:z.boolean().optional()};
const input=z.union([
  z.object({...common,question:z.string().trim().min(1).max(assistantQuestionLimit),previous:z.string().max(450).optional(),bottlePicker:z.union([z.literal(true),z.literal('photos')]).optional(),seenIds:z.array(z.number().int().positive().max(2147483647)).min(1).max(recommendationBrowseLimit-1).optional()}).strict(),
  z.object({...common,feedback:z.enum(['positive','negative']),question:z.string().trim().max(400).optional()}).strict()
]);
const hits=new Map<string,{n:number,until:number}>();
function rateAllowed(req:NextRequest){
  const key=req.headers.get('x-vercel-forwarded-for')?.slice(0,100)??'unknown';
  const now=Date.now();
  if(hits.size>=1024)for(const [ip,b] of hits)if(b.until<=now)hits.delete(ip);
  if(!hits.has(key)&&hits.size>=1024)return false;
  const old=hits.get(key);
  const bucket=old&&old.until>now?old:{n:0,until:now+60_000};
  hits.set(key,bucket);
  return ++bucket.n<=24;
}
let catalog:ReturnType<typeof storeAssistantCatalog>|undefined;
let validUntil=0;
function freshCatalog(){
  if(!catalog||Date.now()>validUntil){
    validUntil=Date.now()+12_000;
    catalog=storeAssistantCatalog().catch(error=>{catalog=undefined;throw error;});
  }
  return catalog;
}
// Only fields already visible to shoppers. Typeahead runs in the browser,
// keeping partially typed queries out of requests and review storage.
export async function GET() {
  try {
    const names=(await freshCatalog()).filter(row=>row.formats.length>0).map(catalogName);
    return NextResponse.json({names},{headers:{...headers,'Cache-Control':'public, max-age=60, s-maxage=60'}});
  }catch{
    return NextResponse.json({names:[]},{status:503,headers});
  }
}
const isUnanswered=(a:Answer)=>Boolean(a.support||(!a.cards?.length&&!a.choices?.length&&!a.catalogOptions?.length&&!a.bottleOptions?.length&&/не нашёл такого названия|ich finde diesen namen nicht|не удалось надёжно определить|nicht sicher zuordnen|не нашлось|нет доступных совпадений|kein passender Duft|nicht[s]? Ähnliches|не нашёл|не удалось получить|Keine Antwort/iu.test(a.text)));

export async function POST(req:NextRequest) {
  const origin=req.headers.get('origin');
  if(origin!==req.nextUrl.origin&&origin!==`https://${req.headers.get('host')}`)return new NextResponse(null,{status:403,headers});
  if(!req.headers.get('content-type')?.toLowerCase().startsWith('application/json'))return new NextResponse(null,{status:415,headers});
  if(!rateAllowed(req))return new NextResponse(null,{status:429,headers});
  if(Number(req.headers.get('content-length')??0)>assistantBodyLimit)return new NextResponse(null,{status:413,headers});
  const reader=req.body?.getReader();
  if(!reader)return new NextResponse(null,{status:400,headers});
  let value:unknown;
  try {
    let count=0,raw='';
    const decoder=new TextDecoder();
    for(;;){
      const part=await reader.read();
      if(part.done)break;
      count+=part.value.byteLength;
      if(count>assistantBodyLimit){await reader.cancel();return new NextResponse(null,{status:413,headers});}
      raw+=decoder.decode(part.value,{stream:true});
    }
    value=JSON.parse(raw+decoder.decode());
  } catch {return new NextResponse(null,{status:400,headers});}
  const parsed=input.safeParse(value);
  if(!parsed.success)return new NextResponse(null,{status:400,headers});
  const {language}=parsed.data;
  // Resolve the role server-side; never trust a client-supplied test flag.
  const sessionRole=process.env.VERCEL_ENV==='production'
    ? await getUserSession().then(user=>user?.role??null).catch(()=>undefined)
    : undefined;
  const countQuestion=shouldRecordAssistantStats(process.env.VERCEL_ENV,sessionRole,UserRole.ADMIN);
  if('feedback' in parsed.data){
    if(!countQuestion)return new NextResponse(null,{status:204,headers});
    // Ratings are anonymous totals; legacy client question fields are ignored.
    const saved=await recordAssistantReview({language,reason:assistantFeedbackReason(parsed.data.feedback)});
    return new NextResponse(null,{status:saved?204:503,headers});
  }
  const {question,previous,seenIds,bottlePicker}=parsed.data;
  try{
    const gift=isGiftCampaignQuestion(question)?await persianGoldGiftState().catch(()=>undefined):undefined;
    const known=faq(question,language,gift,true);
    const answer=known??await onlineFragranceGuide(question,language,await freshCatalog(),previous,seenIds?{seenIds}:undefined);
    const result=adaptBottlePicker(answer,language,bottlePicker);
    const missingPhoto=Boolean(answer.bottleOptions?.length&&!result.bottleOptions?.length&&bottlePicker==='photos');
    if(countQuestion&&!seenIds&&!known&&(isUnanswered(answer)||missingPhoto)) {
      after(async()=>{ await recordAssistantReview({topic:missingPhoto?'topic:catalog-name':classifyUnansweredAssistantQuestion(question,result.text),question,language,reason:'unresolved',countQuestion}); });
    } else if(countQuestion) {
      after(async()=>{ await recordAssistantQuestion(language); });
    }
    return NextResponse.json(result,{headers});
  }catch{
    if(countQuestion)after(async()=>{ await recordAssistantReview({language,reason:'request_error',countQuestion}); });
    return NextResponse.json({text:language==='ru'?'Каталог сейчас недоступен. Попробуй ещё раз или напиши нашей команде.':'Der Katalog ist gerade nicht erreichbar. Versuch es erneut oder schreib unserem Team.',support:true},{status:503,headers});
  }
}
