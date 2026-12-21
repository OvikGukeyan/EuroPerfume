import {NextResponse} from "next/server";
import {UserRole} from "@prisma/client";
import {z} from "zod";
import {getUserSession} from "@/src/shared/server-lib/get-user-session";
import {saveWelcomeEditorialPick} from "@/src/shared/server-lib/welcome-editorial-pick";

const schema=z.object({productId:z.number().int().positive().max(2147483647).nullable()}).strict();

export async function POST(request:Request){
 const user=await getUserSession();
 if(!user||user.role!==UserRole.ADMIN)return NextResponse.json({error:"FORBIDDEN"},{status:403});
 if(request.headers.get("origin")!==new URL(request.url).origin)return NextResponse.json({error:"ORIGIN"},{status:403});
 const data=schema.safeParse(await request.json().catch(()=>null));
 if(!data.success)return NextResponse.json({error:"INPUT"},{status:400});
 try{
  const pick=await saveWelcomeEditorialPick(data.data.productId);
  return NextResponse.json({pick});
 }catch(e){
  const unavailable=e instanceof Error&&e.message==="PRODUCT_NOT_ELIGIBLE";
  return NextResponse.json({error:unavailable?"PRODUCT_NOT_ELIGIBLE":"SAVE_FAILED"},{status:unavailable?422:503});
 }
}
