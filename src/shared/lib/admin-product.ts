export type ProductDeleteError = "FORBIDDEN" | "NOT_FOUND" | "BOTTLE_LINKED" | "HISTORY_LINKED" | "FAILED";

export type ProductDeleteResult =
  | { ok: true }
  | { ok: false; reason: ProductDeleteError };

export type ProductDeletionDependencies = {
  bottleParentId: number | null;
  _count: { fullBottles: number; OrderItem: number; StockMovement: number; supplyItems: number };
};

export function productDeletionBlocker(product: ProductDeletionDependencies): ProductDeleteError | null {
  if (product.bottleParentId != null || product._count.fullBottles > 0) return "BOTTLE_LINKED";
  if (product._count.OrderItem || product._count.StockMovement || product._count.supplyItems) return "HISTORY_LINKED";
  return null;
}

// Prisma Decimal values can arrive as strings in search responses.
function positivePrice(value: unknown): number | null {
  if (typeof value !== "number" && (typeof value !== "string" || !value.trim())) return null;
  const amount = Number(value);
  return Number.isFinite(amount) && amount > 0 ? amount : null;
}

export function adminProductPrice(price: unknown, discountPrice: unknown): number | null {
  return positivePrice(discountPrice) ?? positivePrice(price);
}


export type ProductPriceError = "FORBIDDEN" | "INVALID_ID" | "EMPTY" | "INVALID_PRICE" | "NOT_FOUND" | "FAILED";
export type SavedProductPrices = { price: number; discountPrice: number | null };
export type ProductPriceResult = { ok: true; prices: SavedProductPrices } | { ok: false; reason: ProductPriceError };

type ProductPriceChange = { id: number; data: { price?: string; discountPrice?: string } };

// Blank fields mean unchanged. Accept either decimal separator, never grouping,
// partial numbers, NaN, or other values that Prisma cannot store as Decimal.
function parsePriceField(value: FormDataEntryValue | null): string | undefined | null {
  if (value === null) return undefined;
  if (typeof value !== "string") return null;
  const amount = value.trim();
  if (!amount) return undefined;
  if (!/^(?:\d{1,15}(?:[.,]\d{1,30})?|[.,]\d{1,30})$/.test(amount)) return null;
  const normalized = amount.replace(",", ".");
  return normalized.startsWith(".") ? `0${normalized}` : normalized;
}

export function parseProductPriceChange(form: FormData): { ok: true; change: ProductPriceChange } | { ok: false; reason: ProductPriceError } {
  const id = form.get("id");
  if (typeof id !== "string" || !/^\d+$/.test(id) || !Number.isSafeInteger(Number(id)) || Number(id) <= 0) {
    return { ok: false, reason: "INVALID_ID" };
  }
  const price = parsePriceField(form.get("price"));
  const discountPrice = parsePriceField(form.get("discountPrice"));
  if (price === null || discountPrice === null) return { ok: false, reason: "INVALID_PRICE" };
  if (price === undefined && discountPrice === undefined) return { ok: false, reason: "EMPTY" };
  return { ok: true, change: { id: Number(id), data: {
    ...(price !== undefined ? { price } : {}),
    ...(discountPrice !== undefined ? { discountPrice } : {}),
  } } };
}
