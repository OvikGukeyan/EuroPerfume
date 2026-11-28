import { formatPackQuantity } from "./decant-pack";
import type { PricingSnapshot } from "./tax";

type OrderAlert = {
  orderId: number;
  pricing: Pick<PricingSnapshot, "lines" | "totalGrossCents">;
  campaignNote?: string;
  boxLabel?: string;
};

export function sendOrderTelegramAlert(
  send: (message: string) => Promise<void>,
  { orderId, pricing, campaignNote, boxLabel }: OrderAlert,
) {
  const items = pricing.lines.map(
    line => `${line.title} · ${formatPackQuantity(line.quantity, line.onTap, line.packMl)}`,
  );
  return send([
    campaignNote,
    boxLabel,
    `Order #${orderId} : Total amount: ${(pricing.totalGrossCents / 100).toFixed(2)}, Items: ${items.join(", ")}`,
  ].filter(Boolean).join("\n\n"));
}
