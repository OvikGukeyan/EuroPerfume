/** A separate allocation pool, not retail inventory or a purchasable promotion item. */
export const MONTALE_GIFT = {
  slug: "montale-mukhallat-gift-2026",
  productId: 404,
  thresholdCents: 10_000,
  ml: 2,
  name: "Montale Mukhallat",
} as const;

export type MontaleGiftState = "off" | "eligible" | "claimed" | "exhausted";
export function qualifiesForMontaleGift(goodsCents: number, couponCents = 0, pointsCents = 0) {
  return [goodsCents, couponCents, pointsCents].every(n => Number.isSafeInteger(n) && n >= 0)
    && goodsCents - couponCents - pointsCents >= MONTALE_GIFT.thresholdCents;
}
/** Remaining eligible goods at the current quote, keeping delivery separate. */
export function remainingMontaleGiftCents(goodsCents: number, couponCents = 0, pointsCents = 0) {
  return Math.max(0, MONTALE_GIFT.thresholdCents - goodsCents + couponCents + pointsCents);
}
export function normalizedGiftEmail(email: string) {
  return email.trim().toLowerCase();
}
