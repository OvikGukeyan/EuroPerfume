import { SHOP_SETTINGS } from "../../config/shop";
import { offerPrices } from "./day-offer";

type MinimumOrderItem = {
  quantity: number;
  packMl?: number | null;
  productId?: number;
  product: { id?: number; price: unknown; productGroup?: { onTap: boolean | null } | null };
};

// Use regular merchandise prices, including the atomizer component of a decant,
// not the payable subtotal (sale, coupon, points, gifts, or delivery).
export function minimumOrderGoodsCents(items: readonly MinimumOrderItem[], at = Date.now()): number {
  return items.reduce((sum, { productId, product, quantity, packMl }) =>
    sum + Math.round(offerPrices({ id: product.id ?? productId, price: product.price }, quantity, Boolean(product.productGroup?.onTap), at, true, packMl).regular * 100), 0);
}

export function meetsMinimumOrder(goodsCents: number): boolean {
  return goodsCents >= SHOP_SETTINGS.MIN_ORDER_EUR * 100;
}
