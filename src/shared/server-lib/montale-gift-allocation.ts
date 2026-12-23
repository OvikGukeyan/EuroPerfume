import { createHash } from "node:crypto";
import type { Prisma } from "@prisma/client";
import { MONTALE_GIFT as gift, normalizedGiftEmail, qualifiesForMontaleGift, type MontaleGiftState } from "../lib/montale-gift";

// Private campaign quota: do not send to clients or bundle with shared UI metadata.
export const MONTALE_GIFT_SLOTS = 10;
export const montaleBuyerKey = (email: string) =>
  createHash("sha256").update(gift.slug + "\0" + normalizedGiftEmail(email)).digest("hex");
type Quote = { subtotalGrossCents: number; discountGrossCents: number; loyaltyDiscountCents?: number };
type Reservation = { slot: number; buyerKey: string; accountKey: string | null; promotionId: string };

export async function reserveMontaleGift(
  tx: Prisma.TransactionClient, userId: number | null, checkoutEmail: string, quote: Quote,
): Promise<Reservation | null> {
  if (!normalizedGiftEmail(checkoutEmail) || !qualifiesForMontaleGift(
    quote.subtotalGrossCents, quote.discountGrossCents, quote.loyaltyDiscountCents ?? 0,
  )) return null;
  // Serialize all claims for this campaign only; a rollback also releases its slot.
  // Retail availability is deliberately NOT a prerequisite for the independently reserved physical 20 ml pool.
  const [campaign] = await tx.$queryRaw<{ lastSlot: number; slots: number; promotionId: string }[]>`
    SELECT "lastSlot", slots, "promotionId" FROM public."PallasGiftCampaign"
    WHERE id = ${gift.slug} AND enabled AND slots = ${MONTALE_GIFT_SLOTS} AND "productId" = ${gift.productId}
      AND "startsAt" <= now() AND ("endsAt" IS NULL OR "endsAt" > now()) FOR UPDATE`;
  if (!campaign || campaign.lastSlot >= campaign.slots) return null;
  const account = userId ? await tx.user.findUnique({ where: { id: userId }, select: { verified: true, email: true } }) : null;
  const buyerKey = montaleBuyerKey(checkoutEmail);
  const accountKey = account?.verified ? montaleBuyerKey(account.email) : null;
  const [previous] = await tx.$queryRaw<{ found: boolean }[]>`
    SELECT EXISTS(SELECT 1 FROM public."PallasGiftClaim"
      WHERE "campaignId" = ${gift.slug}
        AND ("buyerKey" IN (${buyerKey}, ${accountKey}) OR "accountKey" IN (${buyerKey}, ${accountKey}))) AS found`;
  if (previous?.found) return null;
  const [advanced] = await tx.$queryRaw<{ slot: number }[]>`
    UPDATE public."PallasGiftCampaign" SET "lastSlot" = "lastSlot" + 1
    WHERE id = ${gift.slug} AND "lastSlot" < slots RETURNING "lastSlot" AS slot`;
  if (!advanced) return null;
  return { slot: advanced.slot, buyerKey, accountKey, promotionId: campaign.promotionId };
}

export async function linkMontaleGift(tx: Prisma.TransactionClient, orderId: number, reservation: Reservation) {
  await tx.$executeRaw`
    INSERT INTO public."PallasGiftClaim" ("campaignId", slot, "buyerKey", "accountKey", "orderId", quantity, "giftMl")
    VALUES (${gift.slug}, ${reservation.slot}, ${reservation.buyerKey}, ${reservation.accountKey}, ${orderId}, 1, ${gift.ml})`;
}

export function montaleGiftSnapshot(reservation: Reservation, orderedAt: Date) {
  return {promotionId: reservation.promotionId, snapshot:{
    slug: gift.slug, titleRu: "Подарок к заказу", titleDe: "Geschenk zur Bestellung",
    productIds: [] as number[], requiredMl: 0, giftId: gift.productId, giftName: gift.name,
    giftMl: gift.ml, giftGrossCents: 0, qualifiedAt: orderedAt.toISOString(),
  }};
}

/** Shared by the public status route and the isolated migration tests. Only status is returned. */
export async function readMontaleGiftState(client: Pick<Prisma.TransactionClient, "$queryRaw">, accountEmail: string | null = null): Promise<MontaleGiftState> {
  const accountKey = accountEmail ? montaleBuyerKey(accountEmail) : null;
  const [row] = await client.$queryRaw<{ lastSlot: number; seen: boolean }[]>`
    SELECT g."lastSlot",
      EXISTS(SELECT 1 FROM public."PallasGiftClaim" c
        WHERE c."campaignId" = g.id AND (c."buyerKey" = ${accountKey} OR c."accountKey" = ${accountKey})) AS seen
    FROM public."PallasGiftCampaign" g
    WHERE g.id = ${gift.slug} AND g.enabled AND g.slots = ${MONTALE_GIFT_SLOTS} AND g."productId" = ${gift.productId}
      AND g."startsAt" <= now() AND (g."endsAt" IS NULL OR g."endsAt" > now())`;
  return !row ? "off" : row.lastSlot >= MONTALE_GIFT_SLOTS ? "exhausted" : row.seen ? "claimed" : "eligible";
}
