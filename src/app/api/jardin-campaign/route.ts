import {NextRequest,NextResponse} from "next/server";
import { isJardinSameOrigin } from "@/src/shared/lib/jardin-request";
import { claimJardinAward, jardinSettings, jardinSafeError } from "@/src/shared/server-lib/jardin-campaign";
import {isJardinGuestTicket,jardinGuestCookie,jardinGuestCookieSeconds,newJardinGuestTicket,reserveJardinGuestHold} from "@/src/shared/server-lib/jardin-guest-hold";
import { getUserSession } from "@/src/shared/server-lib/get-user-session";

export const runtime="nodejs";
const json = (body:object,status=200) => NextResponse.json(body,{status,headers:{"Cache-Control":"no-store"}});
export async function POST(request:NextRequest) {
  const cfg=jardinSettings();
  if (!cfg) return json({status:"disabled"},404);
  if (!isJardinSameOrigin(request.headers,cfg.origin))
    return json({status:"forbidden"},403);
  let phase = "session";
  try {
    const session=await getUserSession();
    const cookie=request.cookies.get(jardinGuestCookie)?.value;
    const valid=isJardinGuestTicket(cookie)?cookie:undefined;
    if (!session) {
      phase="guest-hold";
      const ticket=valid??newJardinGuestTicket();
      const hold=await reserveJardinGuestHold(ticket,request.headers);
      const reply=json(hold,hold.status==="held"?200:409);
      if(!valid&&hold.status==="held"){
        reply.cookies.set(jardinGuestCookie,ticket,{httpOnly:true,secure:true,sameSite:"lax",path:"/",maxAge:jardinGuestCookieSeconds});
      }
      return reply;
    }
    phase = "claim";
    const result=await claimJardinAward(Number(session.id),false,request.headers.get("x-jardin-locale"),valid);
    return json(result,result.status==="verify-email"?403:["sold-out","limited","expired"].includes(result.status)?409:result.status==="awarded"?200:404);
  } catch (error) {
    // Do not log request metadata, SQL, account fields, or raw exception messages.
    console.error("[jardin] claim unavailable:", phase, jardinSafeError(error));
    return json({status:"unavailable"},503);
  }
}
