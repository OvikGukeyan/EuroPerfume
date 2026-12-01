import { Api } from "../services/api-client";
import { create } from "zustand";
import { OrderDTO } from "../services/dto/orders.dto";
import { OrderStatus } from '@prisma/client';
import axios from "axios";
import toast from "react-hot-toast";

export interface OrdersState {
  loading: boolean;
  error: boolean;
  orders: OrderDTO[];

  fetchOrders: () => Promise<void>;
  removeOrder: (id: number) => Promise<void>;
  changeOrderStatus: (id: number, status: OrderStatus, ru: boolean) => Promise<boolean>;
}

export const useOrdersStore = create<OrdersState>((set, get) => ({
  orders: [],
  loading: true,
  error: false,

  fetchOrders: async () => {
    try {
      set({ loading: true, error: false });
      const data = await Api.orders.fetchOrders();
      set({ orders: data });
    } catch (error) {
      console.error(error);
      set({ error: true });
    } finally {
      set({ loading: false });
    }
  },
  removeOrder: async (id: number) => {
    try {
      set({ loading: true, error: false });
      const data = await Api.orders.removeOrder(id);
      set({orders: get().orders.filter(item => item.id !== data.id)});
    } catch (error) {
      set({ error: true });
      console.error(error);
    } finally {
      set({ loading: false });

    }
  },

  changeOrderStatus: async (itemId: number, status: OrderStatus, ru: boolean) => {
    try {
      set({ loading: true, error: false });
      const data = await Api.orders.updateOrderStatus(itemId, status);
      set({orders: get().orders.map(item => item.id === itemId ? { ...item, status: data.status } : item)});
      // Keep the dashboard badge synchronized without waiting for the next 30-second poll.
      if(typeof window!=="undefined")window.dispatchEvent(new Event("europerfume:order-status-changed"));
      return true;
    } catch (error) {
      set({ error: true });
      const code=axios.isAxiosError(error)?String(error.response?.data?.message??""):"";
      const messages:Record<string,[string,string]>={
        INVOICE_EXISTS_USE_STORNO:["По заказу уже выпущен счёт. Используй оформление сторно.","Eine Rechnung wurde bereits ausgestellt. Bitte die Stornorechnung verwenden."],
        PAYMENT_EXISTS_REFUND_PROCEDURE:["Оплата уже зарегистрирована. Используй процедуру возврата.","Die Zahlung ist bereits erfasst. Bitte den Rückerstattungsprozess verwenden."],
        SHIPPING_ALREADY_CONFIRMED:["Передача перевозчику уже подтверждена. Статус отправления не изменён.","Die Übergabe wurde bereits bestätigt. Der Versandstatus bleibt unverändert."],
        RESTORE_POINTS_UNAVAILABLE:["Не хватает баллов, чтобы восстановить исходный заказ. Сумма и скидка не изменены.","Für die Wiederherstellung fehlen Punkte. Betrag und Rabatt wurden nicht geändert."],
        RESTORE_COUPON_REUSED:["Покупатель уже использовал возвращённый купон. Исходный заказ не изменён.","Der freigegebene Gutschein wurde bereits eingelöst. Die Bestellung blieb unverändert."],
        RESTORE_COUPON_LIMIT:["Лимит использований купона исчерпан. Заказ не изменён.","Das Gutscheinlimit ist erreicht. Die Bestellung blieb unverändert."],
      };
      toast.error(messages[code]?.[ru?0:1]??(ru?"Не удалось изменить статус. Заказ не изменён.":"Der Status konnte nicht geändert werden. Die Bestellung blieb unverändert."));
      console.error(error);
      return false;
    } finally {
      set({ loading: false });
    }
  }
}));
