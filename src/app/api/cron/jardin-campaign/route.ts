import { timingSafeEqual } from "node:crypto";
import { runJardinOutbox } from "@/src/shared/server-lib/jardin-campaign";

export const runtime="nodejs";
export const dynamic="force-dynamic";
export async function GET(request:Request) {
  const key=process.env.CRON_SECRET;
  const incoming=request.headers.get("authorization") ?? "";
  if (!key) return new Response(null,{status:404});
  const given=Buffer.from(incoming), expected=Buffer.from(`Bearer ${key}`);
  if(given.length!==expected.length || !timingSafeEqual(given,expected)) return new Response(null,{status:401});
  try { return Response.json(await runJardinOutbox(),{headers:{"Cache-Control":"no-store"}}); }
  catch { return Response.json({status:"unavailable"},{status:503,headers:{"Cache-Control":"no-store"}}); }
}
