import {timingSafeEqual} from "node:crypto";
import {lifecycleMailReport,runLifecycleMail} from "@/src/shared/server-lib/lifecycle-email";
import {runOwnerLifecycleMailProof,runOwnerRestockDesignProof,runOwnerRestockTaupeProof,runOwnerRestockShopifyProof} from "@/src/shared/server-lib/owner-lifecycle-mail-proof";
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
    if(new URL(request.url).searchParams.get("report")==="1") return Response.json(await lifecycleMailReport(),{headers});
    // Exactly two approved synthetic owner fixtures, unrelated to the customer lifecycle queue.
    await runOwnerLifecycleMailProof();
    await runOwnerRestockDesignProof();
    await runOwnerRestockTaupeProof();
    await runOwnerRestockShopifyProof();
    return Response.json(await runLifecycleMail(),{headers});
  } catch {
    return Response.json({status:"unavailable"},{status:503,headers});
  }
}
