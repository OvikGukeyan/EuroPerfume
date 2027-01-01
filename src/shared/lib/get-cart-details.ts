import { bottlePhotoSrc } from "./full-bottle";
import { secretBoxDirectionFor, type SecretBoxDirection } from "./secret-box";
import { dayOfferActive, hasPreVatPriceHistory, offerPrices, CATALOG_ROUNDING_START_MS, CATALOG_REBASE_START_MS, catalogRoundingActive, isExactTenPercent } from "./day-offer";
import { TAX_SETTINGS } from "../../config/tax";
import { minimumOrderGoodsCents } from "./minimum-order";
import { cartPackMl } from "./decant-pack";
import { roundMoney } from "./money";
import type { Brand, ProductGroup } from "@prisma/client";
import type { CartDTO, CartPromotionSummary } from "../services/dto/cart.dto";
import { calcCartItemTotalPrice } from "./calc-cart-item-total-price";

export type CartStateItem = {
  allowBackorder?: boolean;
  promotionExcluded?: boolean;
  dayOffer?: boolean;
  showDayOfferComparison?: boolean;
  discounted?: boolean;
  offerBoundary?: string | null;
  aromaBox?: boolean;
  secretBoxDirection?: SecretBoxDirection | null;
  id: number;
  productId:number;
  categoryId?:number;
  newsletterDecant?:boolean;
  quantity: number;
  packMl?: number | null;
  invalidPack?: boolean;
  variationId?: number | null;
  name: string;
  brand: Brand;
  imageUrl?: string;
  variationName?: string;
  productGroup?: ProductGroup;
  groupName?: string;
  price: number;
  disabled: boolean;
};
interface ReturnProps {
  items: CartStateItem[];
  promotions: CartPromotionSummary[];
  totalAmount: number;
  minimumOrderCents: number;
  offerRefreshAt: number | null;
}
export function cartItemDisplayName(item: Pick<CartStateItem, "name" | "showDayOfferComparison">, ru: boolean, now = Date.now()): string {
  return item.name + (item.showDayOfferComparison && !hasPreVatPriceHistory(now) ? (ru ? " · Товар дня −10%" : " · Tagesangebot −10%") : "");
}

export const getCartDetails = (data: CartDTO, now = Date.now()): ReturnProps => {
  const items = data.items.map((item) => {
    const prices = offerPrices({...item.product,id:item.productId}, item.quantity, Boolean(item.product.productGroup?.onTap), now, true, item.packMl);
    return {
      allowBackorder: item.product.allowBackorder === true,
      promotionExcluded: item.product.promotionExcluded === true,
      dayOffer: dayOfferActive(item.product, now),
      // The existing active flag is used by coupon eligibility; display is independent.
      showDayOfferComparison: prices.dayOffer && prices.discounted && !hasPreVatPriceHistory(now) && (!catalogRoundingActive(now) || isExactTenPercent(prices.regular, prices.effective)),
      discounted: prices.discountRule ?? prices.discounted,
      offerBoundary: item.product.dayOfferEndsAt ? String(item.product.dayOfferEndsAt) : null,
      id: item.id,
      productId:item.productId,
      categoryId:item.product.categoryId,
      newsletterDecant:item.product.bottleParentId===null && item.product.productGroup?.onTap===true,
      aromaBox: item.aromaBox,
      secretBoxDirection: secretBoxDirectionFor(item.productId, item.secretBoxDirection),
      quantity: item.quantity,
      packMl: item.product.productGroup?.onTap ? cartPackMl(item.quantity, item.packMl) : null,
      invalidPack: Boolean(item.product.productGroup?.onTap) && !cartPackMl(item.quantity, item.packMl),
      variationId: item.variationId,
      name: item.product.name,
      brand: item.product.brand,
      imageUrl: (item.product.bottleParentId != null || item.product.productGroup?.labelDe==="Originalflakons")
        ? bottlePhotoSrc(item.productId, item.product.imageUrl[0] || item.variation?.imageUrl) : item.product.imageUrl[0] || item.variation?.imageUrl,
      variationName: item.variation?.name || "",
      productGroup: item.product?.productGroup,
      price: calcCartItemTotalPrice(
        item.product.price,
        item.quantity,
        Boolean(item.product.productGroup?.onTap),
        item.product.discountPrice || undefined,
        {...item.product,id:item.productId},
        now, true, item.packMl
      ),
      disabled: false,
    };
  }) as CartStateItem[];
  const boundaries = [...data.items.flatMap(i => [i.product.dayOfferStartsAt, i.product.dayOfferEndsAt]), TAX_SETTINGS.VAT_START_AT, CATALOG_ROUNDING_START_MS, CATALOG_REBASE_START_MS]
    .filter(Boolean).map(d => new Date(d!).getTime()).filter(t => t > now);
  return {
    minimumOrderCents: minimumOrderGoodsCents(data.items, now),
    offerRefreshAt: boundaries.length ? Math.min(...boundaries) : null,
    totalAmount: roundMoney(items.reduce((sum, item) => sum + item.price, 0)),
    items,
    promotions:data.promotions||[],
  };
};
