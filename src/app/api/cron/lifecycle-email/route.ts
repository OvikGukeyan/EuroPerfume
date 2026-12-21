import {timingSafeEqual} from "node:crypto";
import {lifecycleMailReport,runLifecycleMail} from "@/src/shared/server-lib/lifecycle-email";
export const runtime="nodejs";
export const dynamic="force-dynamic";
export const maxDuration=60;
export async function GET(request:Request) {
  const key=process.env.CRON_SECRET;
  const headers={"Cache-Control":"no-store"};
  if(!key) return new Response(null,{status:404,headers});
  const given=Buffer.from(request.headers.get("authorization")??"");
  const expected=Buffer.from(`Bearer ${key}`);
  if(given.length!==expected.length || !timingSafeEqual(given,expected)) return new Response(null,{status:401,headers});
  try {
    return Response.json(await (new URL(request.url).searchParams.get("report")==="1" ? lifecycleMailReport() : runLifecycleMail()),{headers});
  } catch {
    return Response.json({status:"unavailable"},{status:503,headers});
  }
}
