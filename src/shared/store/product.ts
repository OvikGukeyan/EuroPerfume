import { Api } from "../services/api-client";
import { create } from "zustand";
import { ProductDTO } from "../services/dto/product.dto";
import { GetSearchParams } from "../server-lib/find-products";
import { deleteProduct, toggleProductAvailability } from "@/src/app/actions";
import { getAvailableFilters } from "../lib";
import type { ProductDeleteResult } from "../lib/admin-product";

export interface AvailableFilters {
  brands: { text: string; value: string }[] | null;
  classifications: { ru: string; de: string; value: string }[] | null;
  concentrations: { text: string; value: string }[] | null;
  genders: { ru: string; de: string; value: string }[] | null;
  aromas: { ru: string; de: string; value: string }[] | null;
  baseNotes: { ru: string; de: string; value: string }[] | null;
  topNotes: { ru: string; de: string; value: string }[] | null;
  heartNotes: { ru: string; de: string; value: string }[] | null;
  prices: { priceFrom: number; priceTo: number } | null;
}
interface ProductState {
  items: ProductDTO[];
  pages: number;
  availableFilters: AvailableFilters | null;
  loading: boolean;
  error: boolean;

  fetchAllProducts: (params?: GetSearchParams, background?: boolean) => Promise<void>;
  deleteProduct: (id: number) => Promise<ProductDeleteResult>;
  switchAvailability: (id: number, available: boolean) => Promise<void>;
}

let productsRequestId = 0;
const deletedProductIds = new Set<number>();

export const useProductStore = create<ProductState>((set, get) => ({
  items: [],
  pages: 1,
  availableFilters: null,
  loading: true,
  error: false,

  fetchAllProducts: async (params?: GetSearchParams, background = false) => {
    const requestId = ++productsRequestId;
    try {
      if (!background) set({ loading: true });
      const { products, totalPages, availableFilters } = await Api.products.getAll(params);
      if (requestId !== productsRequestId) return;
      set({
        items: products.filter((product) => !deletedProductIds.has(product.id)),
        pages: totalPages,
        availableFilters,
      });
    } catch (error) {
      console.error(error);
    } finally {
      if (requestId === productsRequestId) set({ loading: false });
    }
  },

  deleteProduct: async (id: number) => {
    try {
      const result = await deleteProduct(id);
      if (result.ok) {
        deletedProductIds.add(id);
        set((state) => ({ items: state.items.filter((item) => item.id !== id) }));
      }
      return result;
    } catch (error) {
      console.error("Error [DELETE_PRODUCT]", error);
      return { ok: false, reason: "FAILED" };
    }
  },

  switchAvailability: async (id: number, available: boolean) => {
    try {
      set({ loading: true, error: false });
      await toggleProductAvailability(id, available);
      set({
        items: get().items.map((item) =>
          item.id === id ? { ...item, available: available } : item
        ),
      });
    } catch (error) {
      console.error(error);
      set({ error: true });
    } finally {
      set({ loading: false });
    }
  },
}));
