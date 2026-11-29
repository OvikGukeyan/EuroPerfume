import toast from "react-hot-toast";
import { create } from "zustand";
import { Api } from "../services/api-client";
import { getCartDetails } from "../lib";
import type { CartPromotionSummary } from "../services/dto/cart.dto";
import { CartStateItem } from "../lib/get-cart-details";
import { CreateCartItemValues } from "../services/dto/cart.dto";




export interface CartState {
  offerRefreshAt: number | null;
  loading: boolean;
  itemLoading: boolean;
  error: boolean;
  loadError: boolean;
  totalAmount: number;
  minimumOrderCents: number;
  items: CartStateItem[];
  promotions: CartPromotionSummary[];

  fetchCartItems: () => Promise<void>;
  updateItemQuantity: (id: number, quantity: number) => Promise<void>;
  addCartItem: (values: CreateCartItemValues) => Promise<void>;
  removeCartItem: (id: number) => Promise<void>;
}

export const useCartStore = create<CartState>((set, get) => ({
  offerRefreshAt: null,
  items: [],
  promotions: [],
  loading: true,
  itemLoading: false,
  error: false,
  loadError: false,
  totalAmount: 0,
  minimumOrderCents: 0,

  removeCartItem: async (id: number) => {
    try {
      set(state => ({ itemLoading: true, error: false, items: state.items.map(item => item.id === id ? { ...item, disabled: true } : item) }));
      const data = await Api.cart.removeCartItem(id);
      set(getCartDetails(data));
    } catch (error) {
      set({ error: true });
      console.error(error);
    } finally {
      set(state => ({ itemLoading: false, items: state.items.map(item => ({ ...item, disabled: false })) }));
    }
  },
  fetchCartItems: async () => {
    try {
      set({ loading: true, error: false, loadError: false });
      const data = await Api.cart.getCart();
      set({ ...getCartDetails(data), loadError: false });
    } catch (error) {
      console.error(error);
      set({ error: true, loadError: true });
    } finally {
      set({ loading: false });
    }
  },
  updateItemQuantity: async (id: number, quantity: number) => {
    try {
      set(state => ({ itemLoading: true, error: false, items: state.items.map(item => item.id === id ? { ...item, disabled: true } : item) }));
      const data = await Api.cart.updateItemQuantity(id, quantity);
      set(getCartDetails(data));
    } catch (error) {
      console.error(error);
      toast.error(document.documentElement.lang === "ru" ? "Не удалось изменить количество. Проверьте остаток." : "Menge konnte nicht geändert werden. Bitte Bestand prüfen.");
      set({ error: true });
    } finally {
      set(state => ({ itemLoading: false, items: state.items.map(item => ({ ...item, disabled: false })) }));
    }
  },
  addCartItem: async (values: CreateCartItemValues) => {
    try {
      set({ loading: true, error: false });
      const data = await Api.cart.addCartItem(values);
      set(getCartDetails(data));
    } catch (error) {
      console.error(error);
      set({ error: true });
      throw error;
    } finally {
      set({ loading: false });
    }
  },

}))
