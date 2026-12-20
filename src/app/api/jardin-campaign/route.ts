import { claimJardinAward, jardinSettings } from "@/src/shared/server-lib/jardin-campaign";
import { getUserSession } from "@/src/shared/server-lib/get-user-session";

export const runtime="nodejs";
const json = (body:object,status=200) => Response.json(body,{status,headers:{"Cache-Control":"no-store"}});
export async function POST(request:Request) {
  const cfg=jardinSettings();
  if (!cfg) return json({status:"disabled"},404);
  if (request.headers.get("origin")!==cfg.origin || request.headers.get("sec-fetch-site")==="cross-site")
    return json({status:"forbidden"},403);
  try {
    const session=await getUserSession();
    if (!session) return json({status:"sign-in"},401);
    const result=await claimJardinAward(Number(session.id),false,request.headers.get("x-jardin-locale"));
    return json(result,result.status==="verify-email"?403:result.status==="sold-out"?409:result.status==="awarded"?200:404);
  } catch {
    return json({status:"unavailable"},503);
  }
}
