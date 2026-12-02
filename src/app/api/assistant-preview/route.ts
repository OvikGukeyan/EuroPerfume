import {NextRequest, NextResponse} from 'next/server';
import {z} from 'zod';
import {faq,recommend} from '@/src/shared/lib/store-assistant';
import {storeAssistantCatalog,storeAssistantPreviewAllowed} from '@/src/shared/server-lib/store-assistant-catalog';

export const dynamic='force-dynamic';
const headers={'Cache-Control':'private, no-store','X-Robots-Tag':'noindex, nofollow'};
const input=z.object({question:z.string().trim().min(1).max(400),language:z.enum(['ru','de']),previous:z.string().max(450).optional()}).strict();

export async function POST(req:NextRequest) {
  if(!storeAssistantPreviewAllowed()) return new NextResponse(null,{status:404,headers});
  const origin=req.headers.get('origin');
  if(origin && origin !== req.nextUrl.origin && origin !== `https://${req.headers.get('host')}`) return new NextResponse(null,{status:403,headers});
  if(!req.headers.get('content-type')?.includes('application/json')) return new NextResponse(null,{status:415,headers});
  if(Number(req.headers.get('content-length')??0)>4096) return new NextResponse(null,{status:413,headers});
  const raw=await req.text().catch(()=>'');
  if(raw.length>4096) return new NextResponse(null,{status:413,headers});
  let value:unknown; try{ value=JSON.parse(raw); } catch { return new NextResponse(null,{status:400,headers}); }
  const parsed=input.safeParse(value);
  if(!parsed.success) return new NextResponse(null,{status:400,headers});
  const {question,language,previous}=parsed.data;
  const fixed=faq(question,language);
  if(fixed) return NextResponse.json(fixed,{headers});
  try {
    const data=await storeAssistantCatalog();
    return NextResponse.json(recommend(question,language,data,previous),{headers});
  } catch {
    // Don't log the question or send it to any model/provider.
    return NextResponse.json({text:language==='ru'?'Каталог сейчас недоступен. Я не буду гадать. Попробуй ещё раз.':'Der Katalog ist gerade nicht erreichbar. Bitte versuche es erneut.',support:true},{status:503,headers});
  }
}
