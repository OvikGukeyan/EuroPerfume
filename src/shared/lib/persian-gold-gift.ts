export const PERSIAN_GOLD_GIFT = {
  slug: "persian-gold-gift-2026",
  productId: 285,
  thresholdCents: 10_000,
  ml: 5,
  slots: 6,
  name: "Attar Collection · The Persian Gold",
  image: "/images/promotions/persian-gold-catalog.webp",
} as const;

export function qualifiesForPersianGold(goodsCents: number, couponCents = 0, pointsCents = 0) {
  return goodsCents - couponCents - pointsCents >= PERSIAN_GOLD_GIFT.thresholdCents;
}

export type PersianGoldGiftState = "off" | "eligible" | "exhausted";
