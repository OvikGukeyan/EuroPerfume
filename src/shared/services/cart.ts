import { axiosInstance } from "./instance";
import { CartDTO, CreateCartItemValues } from "./dto/cart.dto";

export const getCart = async (): Promise<CartDTO> => {
  return (await axiosInstance.get<CartDTO>('/cart', { timeout: 15_000 })).data;
};

export const updateItemQuantity = async (itemId: number, quantity: number): Promise<CartDTO> => {
  return (await axiosInstance.patch('/cart/' + itemId, { quantity })).data;
}

export const removeCartItem = async (itemId: number): Promise<CartDTO> => {
  return (await axiosInstance.delete('/cart/' + itemId)).data;
}

export const addCartItem = async (values: CreateCartItemValues): Promise<CartDTO> => {
  return (await axiosInstance.post('/cart', values)).data;
}