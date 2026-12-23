import {assistantBodyLimit,assistantQuestionLimit} from '@/src/shared/lib/assistant-input-limits';
import {recommendationBrowseLimit} from '@/src/shared/lib/store-assistant';
import {isGiftCampaignQuestion} from '@/src/shared/lib/assistant-checkout-faq';
import {persianGoldGiftState} from '@/src/shared/server-lib/persian-gold-gift';
import {montaleGiftState} from '@/src/shared/server-lib/montale-gift';
import {NextRequest, NextResponse} from 'next/server';
import {z} from 'zod';
import {adaptBottlePicker,onlineFragranceGuide} from '@/src/shared/server-lib/assistant-online-references';
import {faq,recommend} from '@/src/shared/lib/store-assistant';
import {storeAssistantCatalog,storeAssistantPreviewAllowed} from '@/src/shared/server-lib/store-assistant-catalog';

export const dynamic='force-dynamic';
const headers={'Cache-Control':'private, no-store','X-Robots-Tag':'noindex, nofollow'};
const input=z.object({question:z.string().trim().min(1).max(assistantQuestionLimit),language:z.enum(['ru','de']),previous:z.string().max(450).optional(),bottlePicker:z.union([z.literal(true),z.literal('photos')]).optional(),seenIds:z.array(z.number().int().positive().max(2147483647)).min(1).max(recommendationBrowseLimit-1).optional()}).strict();

export async function POST(req:NextRequest) {
  if(!storeAssistantPreviewAllowed()) return new NextResponse(null,{status:404,headers});
  const origin=req.headers.get('origin');
  if(origin && origin !== req.nextUrl.origin && origin !== `https://${req.headers.get('host')}`) return new NextResponse(null,{status:403,headers});
  if(!req.headers.get('content-type')?.includes('application/json')) return new NextResponse(null,{status:415,headers});
  if(Number(req.headers.get('content-length')??0)>assistantBodyLimit) return new NextResponse(null,{status:413,headers});
  const raw=await req.text().catch(()=>'');
  if(raw.length>assistantBodyLimit) return new NextResponse(null,{status:413,headers});
  let value:unknown; try{ value=JSON.parse(raw); } catch { return new NextResponse(null,{status:400,headers}); }
  const parsed=input.safeParse(value);
  if(!parsed.success) return new NextResponse(null,{status:400,headers});
  const {question,language,previous,seenIds,bottlePicker}=parsed.data;
  const [giftState,montaleState]=isGiftCampaignQuestion(question)?await Promise.all([
    persianGoldGiftState().catch(()=>undefined),montaleGiftState().catch(()=>undefined)
  ]):[undefined,undefined];
  const fixed=faq(question,language,giftState,false,montaleState);
  if(fixed) return NextResponse.json(fixed,{headers});
  try {
    const data=await storeAssistantCatalog();
    return NextResponse.json(adaptBottlePicker(await onlineFragranceGuide(question,language,data,previous,seenIds?{seenIds}:undefined),language,bottlePicker),{headers});
  } catch {
    // Don't log the question or send it to any model/provider.
    return NextResponse.json({text:language==='ru'?'Каталог сейчас недоступен. Я не буду гадать. Попробуй ещё раз.':'Der Katalog ist gerade nicht erreichbar. Bitte versuche es erneut.',support:true},{status:503,headers});
  }
}

// Read-only preview smoke check. No customer data or catalog records in the response.
export async function GET() {
  if(!storeAssistantPreviewAllowed()) return new NextResponse(null,{status:404,headers});
  try {
    const data=await storeAssistantCatalog();
    const stocked=data.filter(r=>r.formats.length);
    const sample=stocked.find(r=>r.id===709)??stocked[0];
    const verify=(language:'ru'|'de')=> {
      if(!sample) return false;
      const {ml,cents}=sample.formats[0];
      return recommend(`${sample.name} ${ml} ml`,language,data).cards?.some(c=>c.id===sample.id&&c.formats.some(f=>f.cents===cents&&f.ml===ml))??false;
    };
    return NextResponse.json({catalogConnected:stocked.length>0,selectable:stocked.length,
      hasConfirmedInventory:stocked.filter(r=>r.formats.some(f=>f.physicalStock)).length,
      withPerfumers:stocked.filter(r=>r.perfumer?.trim()).length,withNotes:stocked.filter(r=>r.notes.length).length,
      exactMatchRu:verify('ru'),exactMatchDe:verify('de'),unknownExcluded:
        !(recommend('У вас есть BDK Пример несущестующего названия?','ru',data).cards?.length),
      giftPurchaseExcluded: !(recommend('Есть The Persian Gold 5 мл купить отдельно, не подарок?','ru',data).cards?.length),
      dispatchOnly: !(recommend('Только то, что точно можно отправить: 5 мл до 25 €, инжир, без ванили','ru',data).cards?.some(card=>card.formats.some(f=>!f.physicalStock))),
      syntheticOrderOnly: true,emailDisabled: true},{headers});
  } catch {
    return NextResponse.json({catalogConnected:false},{status:503,headers});
  }
}
