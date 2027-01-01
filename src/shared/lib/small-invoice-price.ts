import { offerPrices, catalogQuoteTime } from "./day-offer";
import { decantAddVolume } from "./decant-pack";

export type SmallInvoiceQuote = { id?: number; price: number; onTap: boolean; packMl: number | null };

/** A current catalog suggestion, not evidence of payment or a historical price. */
export function suggestedSmallInvoiceTotal(quote: SmallInvoiceQuote | null, quantityText: string, today: string, now = Date.now()) {
  if (!quote || !Number.isFinite(quote.price) || quote.price <= 0 || !/^\d{1,3}$/.test(quantityText)) return "";
  const quantity = Number(quantityText);
  if (!quantity) return "";
  const when = catalogQuoteTime(today, now);
  if (!Number.isFinite(when)) return "";
  const totalQuantity = quote.onTap ? decantAddVolume(quote.packMl ?? 0, quantity) : quantity;
  if (totalQuantity === null) return "";
  const { regular } = offerPrices(quote, totalQuantity, quote.onTap, when, true, quote.packMl);
  return regular > 0 && regular < 1000 ? regular.toFixed(2) : "";
}
