import { isDecantPack } from "./decant-pack";
import type { Format } from "./store-assistant";

export type AssistantCartSelection = { productId: number; volume: number };

export function assistantCartSelection(format: Format): AssistantCartSelection | null {
  const productId = format.purchaseProductId;
  if (typeof productId !== "number" || !Number.isSafeInteger(productId) || productId <= 0 || !Number.isSafeInteger(format.cents) || format.cents <= 0) return null;
  if (format.kind === "decant") return isDecantPack(format.ml) ? { productId, volume: format.ml } : null;
  // A quoted bottle must have its own exact storefront SKU.
  // Leave the actual availability and quantity checks to the existing cart API.
  return format.physicalStock === true && Number.isSafeInteger(format.ml) && format.ml > 0
    ? { productId, volume: 1 } : null;
}

export function assistantLauncherLabel(locale: string) {
  return locale.split("-")[0] === "ru" ? "Чат" : "Chat";
}
