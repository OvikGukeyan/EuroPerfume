import type { SecretBoxDirection } from "../../lib/secret-box";
import { Brand, Cart, CartItem, Product, ProductGroup, ProductVariation } from "@prisma/client";
import { ProductDTO, SafeProduct } from "./product.dto";

export type SafeCart = Omit<Cart, "totalAmount"> & {
  totalAmount: number;
};
export type CartItemDTO = CartItem & {
  aromaBox?: boolean;
  product: (SafeProduct & {
    productGroup?: ProductGroup;
    brand: Brand;
  });
  variation?: ProductVariation;
};

export type CartPromotionSummary={id:string;slug:string;titleRu:string;titleDe:string;giftMl:number;giftName:string;giftImage:string;giftPrice:number;requiredMl:number;productIds:number[];eligible:boolean;live?:boolean;giftProductId:number|null};
export interface CartDTO extends SafeCart {
  promotions?: CartPromotionSummary[];
  items: CartItemDTO[];
}

export interface CreateCartItemValues {
  productId: number;
  volume: number; // one atomizer size for a decant, one unit for a bottle
  packCount?: number;
  secretBoxDirection?: SecretBoxDirection;
  variationId?: number;
}
