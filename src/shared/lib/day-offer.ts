import { TAX_SETTINGS } from "../../config/tax";

export const CATALOG_VAT_START_MS = Date.parse(TAX_SETTINGS.VAT_START_AT);
// Price quotes accepted before this date retain their original cent-level prices.
export const CATALOG_ROUNDING_START_MS = Date.parse("2027-01-01T14:10:00+01:00");
export const CATALOG_VAT_HISTORY_END_MS = CATALOG_ROUNDING_START_MS + 30 * 86400000;
export const catalogRoundingActive = (at: number) => at >= CATALOG_ROUNDING_START_MS;

/** A 10% base discount followed by whole-euro rounding does not always equal 10% of the final price. */
export function isExactTenPercent(regular: number, effective: number): boolean {
  return regular > 0 && Math.round(regular * 100) * 9 === Math.round(effective * 100) * 10;
}

/** The new VAT-inclusive regular price is not a pre-cutover 30-day reference. */
export function hasPreVatPriceHistory(at: number): boolean {
  return at >= CATALOG_VAT_START_MS && at < CATALOG_VAT_HISTORY_END_MS;
}

/** Gross price for a new retail quote; catalog records remain the untaxed price basis. */
export function catalogGrossPrice(amount: number, at = Date.now()): number {
  if (at < CATALOG_VAT_START_MS) return amount;
  const basisCents = Math.round(amount * 100);
  const grossCents = Math.round(basisCents * (10000 + TAX_SETTINGS.GERMAN_RATE_BASIS_POINTS) / 10000);
  if (!catalogRoundingActive(at)) return grossCents / 100;
  // Round the actual gross price, not the net basis. Never turn a positive price into a free item.
  return grossCents > 0 ? Math.max(1, Math.round(grossCents / 100)) : 0;
}

export type DayOfferWindow = {
  dayOfferStartsAt?: Date | string | null;
  dayOfferEndsAt?: Date | string | null;
};
export type PriceSource = DayOfferWindow & {
  price: unknown; discountPrice?: unknown; promotionExcluded?: boolean | null;
};
export const DAY_OFFER_PERCENT = 10;

export function dayOfferActive(offer: DayOfferWindow | null | undefined, now = Date.now()): boolean {
  if (!offer?.dayOfferStartsAt || !offer.dayOfferEndsAt) return false;
  const start = new Date(offer.dayOfferStartsAt).getTime();
  const end = new Date(offer.dayOfferEndsAt).getTime();
  return Number.isFinite(start) && Number.isFinite(end) && start < end && now >= start && now < end;
}
export function linePrice(price: number, quantity: number, onTap: boolean): number {
  if (!Number.isFinite(price) || price < 0 || !Number.isInteger(quantity) || quantity <= 0) throw new Error("Invalid product price or quantity");
  const packaging = onTap ? (quantity <= 10 ? 1 : quantity <= 20 ? 2 : quantity <= 30 ? 3 : quantity <= 40 ? 4 : 5) : 0;
  return Math.round((price * quantity + packaging + Number.EPSILON) * 100) / 100;
}
export function offerPrices(product: PriceSource, quantity: number, onTap: boolean, now = Date.now(), applyCatalogVat = true, packMl?: number | null): { regular: number; effective: number; discounted: boolean; dayOffer: boolean; discountRule?: boolean } {
  if (!onTap && quantity > 1 && applyCatalogVat && catalogRoundingActive(now)) {
    const unit = offerPrices(product, 1, false, now, applyCatalogVat);
    return {...unit, regular: Math.round(unit.regular * 100) * quantity / 100, effective: Math.round(unit.effective * 100) * quantity / 100};
  }
  if (onTap && packMl && quantity % packMl === 0) {
    const unit = offerPrices(product, packMl, true, now, applyCatalogVat);
    const count = quantity / packMl;
    return {...unit, regular: Math.round(unit.regular * 100) * count / 100, effective: Math.round(unit.effective * 100) * count / 100};
  }
  const regular = linePrice(Number(product.price), quantity, onTap);
  const sale = product.promotionExcluded ? 0 : Number(product.discountPrice);
  const existing = sale > 0 && sale < Number(product.price) ? linePrice(sale, quantity, onTap) : regular;
  // Apply to the complete selling price, including the atomizer. Never stack.
  const dayEligible = !product.promotionExcluded && dayOfferActive(product, now);
  const day = dayEligible ? Math.round(Math.round(regular * 100) * 90 / 100) / 100 : regular;
  const effective = Math.min(existing, day);
  const grossRegular = applyCatalogVat ? catalogGrossPrice(regular, now) : regular;
  const grossEffective = applyCatalogVat ? catalogGrossPrice(effective, now) : effective;
  return { regular: grossRegular, effective: grossEffective,
    discounted: applyCatalogVat && catalogRoundingActive(now) ? grossEffective < grossRegular : effective < regular,
    ...(applyCatalogVat && catalogRoundingActive(now) ? {discountRule: effective < regular} : {}),
    dayOffer: dayEligible && day <= existing };
}
export function berlinOfferTime(value: string): Date {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value)) throw new Error("Укажите дату и время по Германии");
  const desired = Date.parse(value + ":00Z");
  if (!Number.isFinite(desired)) throw new Error("Некорректная дата");
  const formatter = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Berlin", year:"numeric", month:"2-digit", day:"2-digit", hour:"2-digit", minute:"2-digit", hourCycle:"h23" });
  let instant = desired;
  for (let i = 0; i < 3; i++) {
    const represented = Date.parse(formatter.format(new Date(instant)).replace(" ", "T") + ":00Z");
    instant += desired - represented;
  }
  if (formatter.format(new Date(instant)).replace(" ", "T") !== value) throw new Error("Это время не существует из-за перехода на летнее время");
  // Reject ambiguous autumn clock changes; an explicit offset is needed instead.
  if (formatter.format(new Date(instant - 3600000)).replace(" ", "T") === value || formatter.format(new Date(instant + 3600000)).replace(" ", "T") === value) throw new Error("Неоднозначное время перевода часов. Выберите другое время.");
  return new Date(instant);
}
