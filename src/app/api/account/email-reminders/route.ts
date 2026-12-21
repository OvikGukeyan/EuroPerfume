import { NextRequest } from "next/server";
import { getUserSession } from "@/src/shared/server-lib/get-user-session";
import { cancelLifecycleRequest, lifecycleRequestState, requestLifecycleMail } from "@/src/shared/server-lib/lifecycle-email";

export const runtime="nodejs";
export const dynamic="force-dynamic";
const reply=(status:string,code=200)=>Response.json({status},{status:code,headers:{"Cache-Control":"private, no-store"}});
async function handler(request:NextRequest) {
  try {
    if(request.method!=="GET" && request.headers.get("origin")!==request.nextUrl.origin) return reply("forbidden",403);
    const s=await getUserSession(), userId=Number(s?.id);
    if(!Number.isSafeInteger(userId) || userId<1) return reply("no-account",401);
    const kind=request.nextUrl.searchParams.get("kind"), id=Number(request.nextUrl.searchParams.get("productId"));
    if(kind!=="cart" && kind!=="restock") return reply("invalid",400);
    if(kind==="restock" && (!Number.isSafeInteger(id) || id<1 || id>2147483647)) return reply("invalid",400);
    const p=kind==="restock" ? id : undefined;
    if(request.method==="GET") return reply(await lifecycleRequestState(userId,kind,p));
    if(request.method==="DELETE") return reply(await cancelLifecycleRequest(userId,kind,p));
    const locale=request.nextUrl.searchParams.get("locale")==="ru" ? "ru" : "de";
    return reply(await requestLifecycleMail({userId,kind,productId:p,locale,token:request.cookies.get("cartToken")?.value}));
  } catch { return reply("temporarily-unavailable",503); }
}
export const GET=handler;
export const POST=handler;
export const DELETE=handler;
