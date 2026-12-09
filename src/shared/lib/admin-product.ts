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
