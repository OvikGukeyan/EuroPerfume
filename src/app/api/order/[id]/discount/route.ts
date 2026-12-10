import { prisma } from "@/prisma/prisma-client";
import { getUserSession } from "@/src/shared/server-lib/get-user-session";
import { lockEditableOrder } from "@/src/shared/server-lib/preinvoice-loyalty";
import { manualDiscountBaseCents, priceManualOrderDiscount, readPricing } from "@/src/shared/lib/tax";
import { NextResponse } from "next/server";
import { z } from "zod";

const input = z.object({
  percent: z.number().int().min(0).max(100),
  expectedUpdatedAt: z.string().datetime(),
}).strict();

export async function PATCH(req: Request, { params }: { params: Promise<{id:string}> }) {
  const session = await getUserSession();
  if (session?.role !== "ADMIN") return NextResponse.json({ code:"FORBIDDEN" }, { status:403 });
  if (req.headers.get("origin") !== new URL(req.url).origin)
    return NextResponse.json({ code:"FORBIDDEN" }, { status:403 });

  const id = Number((await params).id);
  const parsed = input.safeParse(await req.json().catch(() => null));
  if (!Number.isSafeInteger(id) || id <= 0 || !parsed.success)
    return NextResponse.json({ code:"INVALID_INPUT" }, { status:400 });

  try {
    const pricing = await prisma.$transaction(async tx => {
      const order = await lockEditableOrder(tx, id);
      if (order.peymentId) throw Error("PAYMENT_ALREADY_CONFIRMED");
      if (order.updatedAt.toISOString() !== parsed.data.expectedUpdatedAt) throw Error("ORDER_CHANGED");
      const prior = readPricing(order.pricingSnapshot);
      if (!prior || !prior.lines.length || Math.round(Number(order.totalAmount) * 100) !== prior.totalGrossCents)
        throw Error("PRICING_SNAPSHOT_INVALID");
      if (order.promocode || prior.subscriberOffer || prior.loyaltyDiscountCents ||
          (!prior.manualDiscountPercent && (prior.discountGrossCents || order.discount)) ||
          await tx.couponRedemption.findUnique({ where:{orderId:id}, select:{id:true} }))
        throw Error("OTHER_DISCOUNT");
      const revised = priceManualOrderDiscount(prior, parsed.data.percent);
      if (parsed.data.percent > 0 && (!manualDiscountBaseCents(prior) || !revised.discountGrossCents))
        throw Error("NO_ELIGIBLE_ITEMS");
      await tx.order.update({ where:{id}, data:{
        totalAmount: revised.totalGrossCents / 100,
        discount: revised.manualDiscountPercent ?? 0,
        pricingSnapshot: revised,
      } });
      return revised;
    }, { timeout:15000 });
    return NextResponse.json({ discountGrossCents:pricing.discountGrossCents, totalGrossCents:pricing.totalGrossCents });
  } catch (error) {
    const code = error instanceof Error ? error.message : "";
    if (code === "ORDER_NOT_FOUND") return NextResponse.json({code}, {status:404});
    if (["INVOICE_ALREADY_ISSUED","PAYMENT_ALREADY_CONFIRMED","ORDER_NOT_EDITABLE","ORDER_CHANGED",
         "PRICING_SNAPSHOT_INVALID","OTHER_DISCOUNT","NO_ELIGIBLE_ITEMS"].includes(code))
      return NextResponse.json({code}, {status:409});
    console.error("[MANUAL ORDER DISCOUNT]", error);
    return NextResponse.json({code:"FAILED"}, {status:500});
  }
}
