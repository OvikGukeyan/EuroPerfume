import {NextRequest, NextResponse} from 'next/server';
import {z} from 'zod';
import {isGiftCampaignQuestion} from '@/src/shared/lib/assistant-checkout-faq';
import {guideFragrance} from '@/src/shared/lib/assistant-guided-selection';
import {faq,type Answer} from '@/src/shared/lib/store-assistant';
import {persianGoldGiftState} from '@/src/shared/server-lib/persian-gold-gift';
import {storeAssistantCatalog} from '@/src/shared/server-lib/store-assistant-catalog';
import {recordAssistantReview} from '@/src/shared/server-lib/assistant-review';

export const dynamic='force-dynamic';
const headers={'Cache-Control':'private, no-store','X-Robots-Tag':'noindex, nofollow'};
const common={language:z.enum(['ru','de']),shareReview:z.boolean()};
const input=z.union([
  z.object({...common,question:z.string().trim().min(1).max(400),previous:z.string().max(450).optional()}).strict(),
  z.object({...common,feedback:z.literal('negative'),question:z.string().trim().max(400)}).strict()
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
const isUnanswered=(a:Answer)=>Boolean(a.support||(!a.cards?.length&&!a.choices?.length&&/не удалось надёжно определить|nicht sicher zuordnen|не нашлось|нет доступных совпадений|kein passender Duft|nicht[s]? Ähnliches|не нашёл|не удалось получить|Keine Antwort/iu.test(a.text)));

export async function POST(req:NextRequest) {
  const origin=req.headers.get('origin');
  if(origin!==req.nextUrl.origin&&origin!==`https://${req.headers.get('host')}`)return new NextResponse(null,{status:403,headers});
  if(!req.headers.get('content-type')?.toLowerCase().startsWith('application/json'))return new NextResponse(null,{status:415,headers});
  if(!rateAllowed(req))return new NextResponse(null,{status:429,headers});
  if(Number(req.headers.get('content-length')??0)>4096)return new NextResponse(null,{status:413,headers});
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
      if(count>4096){await reader.cancel();return new NextResponse(null,{status:413,headers});}
      raw+=decoder.decode(part.value,{stream:true});
    }
    value=JSON.parse(raw+decoder.decode());
  } catch {return new NextResponse(null,{status:400,headers});}
  const parsed=input.safeParse(value);
  if(!parsed.success)return new NextResponse(null,{status:400,headers});
  const {question,language,shareReview}=parsed.data;
  if('feedback' in parsed.data){
    await recordAssistantReview({question:shareReview?question:'',language,reason:'negative_feedback'});
    return new NextResponse(null,{status:204,headers});
  }
  const {previous}=parsed.data;
  try{
    const gift=isGiftCampaignQuestion(question)?await persianGoldGiftState().catch(()=>undefined):undefined;
    const known=faq(question,language,gift,true);
    const answer=known??guideFragrance(question,language,await freshCatalog(),previous);
    if(!known&&isUnanswered(answer))await recordAssistantReview({question:shareReview?question:'',language,reason:'unresolved'});
    return NextResponse.json(answer,{headers});
  }catch{
    await recordAssistantReview({question:'',language,reason:'request_error'});
    return NextResponse.json({text:language==='ru'?'Каталог сейчас недоступен. Попробуй ещё раз или напиши нашей команде.':'Der Katalog ist gerade nicht erreichbar. Versuch es erneut oder schreib unserem Team.',support:true},{status:503,headers});
  }
}
