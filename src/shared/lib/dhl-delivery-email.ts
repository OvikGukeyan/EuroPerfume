import type { DhlDeliveryStatus } from "./dhl-delivery-status";

export type DeliveryEmailStage = "in_transit" | "delivered";

export function deliveryEmailStage(status: DhlDeliveryStatus): DeliveryEmailStage | null {
  if (status === "transit") return "in_transit";
  if (status === "delivered") return "delivered";
  return null;
}

export const hasShipmentEmail = (email: string) =>
  /^[^\s@,;]+@[^\s@,;]+\.[^\s@,;]+$/.test(email.trim()) && email.length <= 254;

export function nextCarrierStatus(previous: DhlDeliveryStatus | null, observed: DhlDeliveryStatus): DhlDeliveryStatus {
  if (previous === "delivered" || (observed === "pre-transit" && previous !== null)) return previous;
  return observed;
}
