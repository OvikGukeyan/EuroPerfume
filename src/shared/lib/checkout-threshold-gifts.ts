import { isJardinCode } from "./jardin-coupon";
import { isChristmasOfferCode, isNewyearOfferCode } from "./subscriber-offer";
import { qualifiesForMontaleGift, type MontaleGiftState } from "./montale-gift";
import { qualifiesForPersianGold, type PersianGoldGiftState } from "./persian-gold-gift";

/** Mirror the existing server policy, including mutual exclusion with these coupons. */
export function checkoutThresholdGiftQuote({
  code, goodsCents, couponCents, pointsCents, montaleState, montaleSeen,
  montaleUnavailable, persianGoldState, persianGoldUnavailable,
}: {
  code: string;
  goodsCents: number;
  couponCents: number;
  pointsCents: number;
  montaleState: MontaleGiftState;
  montaleSeen: boolean;
  montaleUnavailable: boolean;
  persianGoldState: PersianGoldGiftState;
  persianGoldUnavailable: boolean;
}) {
  const thresholdGiftsAllowed = !isJardinCode(code) && !isChristmasOfferCode(code) && !isNewyearOfferCode(code);
  const montaleAmountEligible = thresholdGiftsAllowed && qualifiesForMontaleGift(goodsCents, couponCents, pointsCents);
  const quotedMontale = !montaleUnavailable && montaleAmountEligible && (montaleSeen || montaleState === "eligible");
  const quotedPersianGold = thresholdGiftsAllowed && !quotedMontale && persianGoldState === "eligible"
    && !persianGoldUnavailable && qualifiesForPersianGold(goodsCents, couponCents, pointsCents);
  return { thresholdGiftsAllowed, montaleAmountEligible, quotedMontale, quotedPersianGold };
}
