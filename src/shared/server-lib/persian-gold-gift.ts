import "server-only";
import { createHash } from "node:crypto";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/prisma/prisma-client";
import {
  PERSIAN_GOLD_GIFT as gift, qualifiesForPersianGold, type PersianGoldGiftState
} from "../lib/persian-gold-gift";

export async function persianGoldGiftState(): Promise<PersianGoldGiftState> {
  const rows = await prisma.$queryRaw<{ lastSlot: number }[]>`
    SELECT "lastSlot" FROM public."PallasGiftCampaign"
    WHERE id = ${gift.slug} AND enabled AND slots = ${gift.slots} AND "productId" = ${gift.productId}
      AND "startsAt" <= now() AND ("endsAt" IS NULL OR "endsAt" > now())`;
  return !rows[0] ? "off" : rows[0].lastSlot >= gift.slots ? "exhausted" : "eligible";
}

type Quote = { subtotalGrossCents: number; discountGrossCents: number; loyaltyDiscountCents?: number };
type Reservation = { slot: number; promotionId: string };

export async function reservePersianGoldGift(tx: Prisma.TransactionClient, quote: Quote): Promise<Reservation | null> {
  if (!qualifiesForPersianGold(quote.subtotalGrossCents, quote.discountGrossCents, quote.loyaltyDiscountCents)) {
    return null;
  }
  // PostgreSQL serializes concurrent UPDATEs and rechecks the cap after waiting.
  // Advancing and saving the order/claim use the same transaction, so failure returns the slot.
  const [reservation] = await tx.$queryRaw<Reservation[]>`
    UPDATE public."PallasGiftCampaign"
    SET "lastSlot" = "lastSlot" + 1
    WHERE id = ${gift.slug} AND enabled AND "lastSlot" < slots AND slots = ${gift.slots}
      AND "productId" = ${gift.productId} AND "startsAt" <= now()
      AND ("endsAt" IS NULL OR "endsAt" > now())
    RETURNING "lastSlot" AS slot, "promotionId"`;
  return reservation ?? null;
}

export async function linkPersianGoldGift(tx: Prisma.TransactionClient, orderId: number, reservation: Reservation) {
  // The legacy table requires a unique 64-character key. This campaign is per order,
  // so use an order key instead of collecting or deduplicating customer identifiers.
  const orderKey = createHash("sha256").update(`${gift.slug}:order:${orderId}`).digest("hex");
  await tx.$executeRaw`
    INSERT INTO public."PallasGiftClaim" ("campaignId", slot, "buyerKey", "orderId", quantity, "giftMl")
    VALUES (${gift.slug}, ${reservation.slot}, ${orderKey}, ${orderId}, 1, ${gift.ml})`;
}
