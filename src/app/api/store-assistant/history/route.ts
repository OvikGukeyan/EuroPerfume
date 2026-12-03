import {NextRequest, NextResponse} from 'next/server';
import {getUserSession} from '@/src/shared/server-lib/get-user-session';
import {clearAssistantHistory, putAssistantConversation, readAssistantHistory} from '@/src/shared/server-lib/assistant-private-history';
import {assistantHistoryAccountHeader, assistantHistoryMaxBytes, assistantHistoryWriteSchema, sanitizeHistory} from '@/src/shared/lib/assistant-private-history';

export const dynamic='force-dynamic';
const headers={'Cache-Control':'private, no-store', 'X-Robots-Tag':'noindex, nofollow'};
const reject=(status:number)=>new NextResponse(null,{status,headers});
const sameOrigin=(req:NextRequest)=>{
  const origin=req.headers.get('origin');
  return origin!==null&&(origin===req.nextUrl.origin||origin===`https://${req.headers.get('host')}`);
};
async function currentOwner() {
  const id=Number((await getUserSession())?.id);
  return Number.isSafeInteger(id)&&id>0?id:null;
}
async function requestJson(req:NextRequest):Promise<{value:unknown}|{status:number}> {
  if(!req.headers.get('content-type')?.toLowerCase().startsWith('application/json'))return {status:415};
  if(Number(req.headers.get('content-length')??0)>assistantHistoryMaxBytes)return {status:413};
  const reader=req.body?.getReader();
  if(!reader)return {status:400};
  try {
    let count=0,raw='';
    const decoder=new TextDecoder();
    for(;;){
      const part=await reader.read();
      if(part.done)break;
      count+=part.value.byteLength;
      if(count>assistantHistoryMaxBytes){await reader.cancel();return {status:413};}
      raw+=decoder.decode(part.value,{stream:true});
    }
    return {value:JSON.parse(raw+decoder.decode())};
  }catch{return {status:400};}
}

export async function GET() {
  try {
    const owner=await currentOwner();
    if(owner===null)return reject(401);
    return NextResponse.json(await readAssistantHistory(owner),{headers});
  }catch{return reject(503);}
}

export async function PUT(req:NextRequest) {
  if(!sameOrigin(req))return reject(403);
  try {
    const owner=await currentOwner();
    if(owner===null)return reject(401);
    const token=req.headers.get(assistantHistoryAccountHeader);
    if(!token)return reject(409);
    const body=await requestJson(req);
    if('status' in body)return reject(body.status);
    const input=assistantHistoryWriteSchema.safeParse(body.value);
    if(!input.success)return reject(400);
    const conversation=sanitizeHistory(input.data.conversation);
    if(!conversation.entries.length)return reject(400);
    const saved=await putAssistantConversation(owner,token,conversation);
    return saved?NextResponse.json(saved,{headers}):reject(409);
  }catch{return reject(503);}
}

export async function DELETE(req:NextRequest) {
  if(!sameOrigin(req))return reject(403);
  try {
    const owner=await currentOwner();
    if(owner===null)return reject(401);
    const token=req.headers.get(assistantHistoryAccountHeader);
    if(!token)return reject(409);
    const account=await clearAssistantHistory(owner,token);
    return account?new NextResponse(null,{status:204,headers:{...headers,[assistantHistoryAccountHeader]:account}}):reject(409);
  }catch{return reject(503);}
}
