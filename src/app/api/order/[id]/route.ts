import { getUserSession } from "@/src/shared/server-lib/get-user-session";
import { prisma } from "@/prisma/prisma-client";
import { OrderStatus } from "@prisma/client";
import {z} from "zod";
import {changeEnquiryStatus} from "@/src/shared/server-lib/preinvoice-loyalty";
import { NextRequest, NextResponse } from "next/server";


export async function PATCH(req: NextRequest,{params}:{params:Promise<{id:string}>}){
 const session=await getUserSession();
 if(session?.role!=="ADMIN")return NextResponse.json({message:"Forbidden"},{status:403});
 if(req.headers.get("origin")!==new URL(req.url).origin)return NextResponse.json({message:"Invalid origin"},{status:403});
 const id=Number((await params).id);
 if(!Number.isSafeInteger(id)||id<=0)return NextResponse.json({message:"Invalid order ID"},{status:400});
 const parsed=z.object({status:z.nativeEnum(OrderStatus)}).safeParse(await req.json().catch(()=>null));
 if(!parsed.success)return NextResponse.json({message:"Invalid status"},{status:400});
 try{
  const result=await prisma.$transaction(tx=>changeEnquiryStatus(tx,id,parsed.data.status),{timeout:15000});
  return NextResponse.json({message:"Order updated",...result});
 }catch(e){
  const code=e instanceof Error?e.message:"FAILED";
  const known=/^(?:ORDER_NOT_FOUND|INVOICE_EXISTS_USE_STORNO|PAYMENT_EXISTS_REFUND_PROCEDURE|SHIPPING_ALREADY_CONFIRMED|PRICING_SNAPSHOT_INVALID|LOYALTY_ACCOUNT_REQUIRED|LOYALTY_LEDGER_MISMATCH|COUPON_COUNTER_MISMATCH|RESTORE_COUPON_MISMATCH|RESTORE_COUPON_LIMIT|RESTORE_COUPON_REUSED|RESTORE_POINTS_UNAVAILABLE)$/.test(code);
  if(!known)console.error("[ORDER STATUS]",e);
  return NextResponse.json({message:known?code:"ORDER_STATUS_FAILED"},{status:!known?500:code==="ORDER_NOT_FOUND"?404:409});
 }
}

export async function DELETE(req:NextRequest,{params}:{params:Promise<{id:string}>}){
 const session=await getUserSession();
 if(session?.role!=="ADMIN")return NextResponse.json({message:"Forbidden"},{status:403});
 // Do not erase orders with monetary documents or immutable loyalty/coupon audit trails.
 // Use cancellation via PATCH for any submitted enquiry.
 return NextResponse.json({message:"Use status CENCELLED; orders cannot be hard-deleted"},{status:405});
}

export async function GET(req: NextRequest,  { params }: { params: Promise<{ id: string }> }) {
    const session=await getUserSession();
    if(session?.role!=="ADMIN")return NextResponse.json({message:"Forbidden"},{status:403});
    try {
        const id = Number((await params).id);
        if (isNaN(id)) {
            return NextResponse.json({ message: 'Invalid order ID' }, { status: 400 });
        }

        const order = await prisma.order.findFirst({
            where: {
                id
            },
            include: {
                items: {
                    include: {
                        product: {
                            include: {
                                productGroup: true,
                                brand: true
                            }
                        }
                    }
                }
            }
        })

        if (!order) {
            return NextResponse.json({ message: 'Order not found!' })
        }

        return NextResponse.json(order)
    }
    catch (error) {
        console.log('[ORDER GET] Server error', error);
        return NextResponse.json({ message: 'Faild to get the order' }, { status: 500 })
    }
}