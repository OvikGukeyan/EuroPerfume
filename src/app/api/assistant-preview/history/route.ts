import {NextRequest, NextResponse} from 'next/server';
import {z} from 'zod';
import {prisma} from '@/prisma/prisma-client';
import {getUserSession} from '@/src/shared/server-lib/get-user-session';
import {storeAssistantPreviewAllowed} from '@/src/shared/server-lib/store-assistant-catalog';

export const dynamic='force-dynamic';
const headers={'Cache-Control':'private, no-store','X-Robots-Tag':'noindex, nofollow'};
const card=z.object({id:z.number().int().positive(),name:z.string().max(250),brand:z.string().max(250),
  perfumer:z.string().max(250).nullable(),concentration:z.string().max(80).nullable(),
  formats:z.array(z.object({ml:z.number().int().positive(),cents:z.number().int().positive(),kind:z.enum(['decant','bottle']),physicalStock:z.boolean().optional()})).max(8),
  matches:z.array(z.string().max(200)).max(40),pyramid:z.array(z.object({name:z.string().max(200),stage:z.enum(['TOP','HEART','BASE'])})).max(100).optional(),
  group:z.array(z.string().max(150)).max(20).optional()});
const payload=z.array(z.object({id:z.string().uuid(),date:z.number().int().nonnegative(),query:z.string().max(450),entries:z.array(z.object({
  id:z.string().uuid(),user:z.string().max(400).optional(),answer:z.object({text:z.string().max(1200),cards:z.array(card).max(3).optional(),link:z.enum(['return-and-exchange','profile','delivery-and-payment','/discovery/index.html']).optional(),support:z.boolean().optional()}).optional(),
  poll:z.boolean().optional(),vote:z.enum(['up','down']).optional(),tracking:z.object({number:z.enum(['10026','10027','10028']),stage:z.enum(['transit','label','delivered'])}).optional(),
})).max(30)})).max(12);
const json=(value:unknown,status=200)=>NextResponse.json(value,{status,headers});
const notFound=()=>new NextResponse(null,{status:404,headers});
const enabled=()=>storeAssistantPreviewAllowed()&&process.env.ASSISTANT_PREVIEW_ACCOUNT_HISTORY==='true';
async function ownerId():Promise<number|null> {
  const session=await getUserSession();
  const id=Number(session?.id);
  if(!Number.isSafeInteger(id)||id<1)return null;
  const user=await prisma.user.findUnique({where:{id},select:{verified:true}});
  return user?.verified?id:null;
}
export async function GET() {
  if(!enabled())return notFound();
  try{
    const id=await ownerId();
    if(!id)return json({error:'sign-in required'},401);
    const rows=await prisma.$queryRaw<{threads:unknown}[]>`SELECT threads FROM public."AssistantPreviewHistory" WHERE "userId"=${id}`;
    const parsed=payload.safeParse(rows[0]?.threads??[]);
    return json({history:parsed.success?parsed.data:[]});
  }catch{return json({error:'history unavailable'},503);}
}
export async function PUT(req:NextRequest) {
  if(!enabled())return notFound();
  const origin=req.headers.get('origin');
  if(!origin||(origin!==req.nextUrl.origin&&origin!==`https://${req.headers.get('host')}`))return json({error:'not allowed'},403);
  if(!req.headers.get('content-type')?.includes('application/json'))return json({error:'expected JSON'},415);
  if(Number(req.headers.get('content-length')??0)>96000)return json({error:'too large'},413);
  const input=await req.text().catch(()=>'');
  if(new TextEncoder().encode(input).length>96000)return json({error:'too large'},413);
  let body:unknown;
  try{body=JSON.parse(input);}catch{return json({error:'invalid JSON'},400);}
  const parsed=payload.safeParse(body);
  if(!parsed.success)return json({error:'invalid history'},400);
  try{
    const id=await ownerId();
    if(!id)return json({error:'sign-in required'},401);
    const value=JSON.stringify(parsed.data);
    await prisma.$executeRaw`INSERT INTO public."AssistantPreviewHistory" ("userId",threads,"updatedAt") VALUES (${id},${value}::jsonb,now())
      ON CONFLICT ("userId") DO UPDATE SET threads=EXCLUDED.threads,"updatedAt"=now()`;
    return json({saved:true});
  }catch{return json({error:'history unavailable'},503);}
}
