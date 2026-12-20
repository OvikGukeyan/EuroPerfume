import { isJardinSameOrigin } from "@/src/shared/lib/jardin-request";
import { claimJardinAward, jardinSettings } from "@/src/shared/server-lib/jardin-campaign";
import { getUserSession } from "@/src/shared/server-lib/get-user-session";

export const runtime="nodejs";
const json = (body:object,status=200) => Response.json(body,{status,headers:{"Cache-Control":"no-store"}});
export async function POST(request:Request) {
  const cfg=jardinSettings();
  if (!cfg) return json({status:"disabled"},404);
  if (!isJardinSameOrigin(request.headers,cfg.origin))
    return json({status:"forbidden"},403);
  try {
    const session=await getUserSession();
    if (!session) return json({status:"sign-in"},401);
    const result=await claimJardinAward(Number(session.id),false,request.headers.get("x-jardin-locale"));
    return json(result,result.status==="verify-email"?403:result.status==="sold-out"?409:result.status==="awarded"?200:404);
  } catch (error) {
    // Do not log request metadata, SQL, account fields, or raw exception messages.
    const code = error !== null && typeof error === "object" && "code" in error &&
      typeof error.code === "string" && /^P[0-9]{4}$/.test(error.code) ? error.code : "unexpected";
    console.error("[jardin] claim unavailable:", code);
    return json({status:"unavailable"},503);
  }
}
