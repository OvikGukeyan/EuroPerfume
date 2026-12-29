import "server-only";
import { render } from "@react-email/render";
import { TrackingNotificationTemplate } from "@/src/shared/components/shared/email-templates/tracking-notification-template";
import type { DeliveryEmailStage } from "@/src/shared/lib/dhl-delivery-email";

export async function sendDhlDeliveryMail(input: {
  shipmentId: number; orderId: number; trackingNumber: string; email: string; stage: DeliveryEmailStage | "prepared";
  items?: readonly { name: string; quantity: number }[];
}) {
  const subject = input.stage === "prepared"
    ? "EURO PERFUME — Ihre Versandinformationen"
    : input.stage === "delivered" ? "EURO PERFUME — Sendung zugestellt" : "EURO PERFUME — Ihre Bestellung ist unterwegs";
  const html = await render(TrackingNotificationTemplate(input));
  const body = JSON.stringify({
    from: "Euro Perfume <info@euro-perfume.com>", to: [input.email], subject, html,
    reply_to: "europerfumeshop@gmail.com",
  });
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) return null;
  // Same payload and key both times, well within Resend's idempotency window.
  // Never replay an old uncertain send; the database claim survives restarts.
  for (let attempt=0; attempt<2; attempt++) {
    try {
      const result = await fetch("https://api.resend.com/emails", {
        method: "POST", cache: "no-store", redirect: "error", signal: AbortSignal.timeout(3500),
        headers: {
          Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json",
          "Idempotency-Key": `ep-dhl-${input.shipmentId}-${input.stage}`,
        },
        body,
      });
      if (result.ok) {
        const { id } = await result.json();
        if (typeof id === "string" && id) return id;
      } else if (result.status !== 429 && result.status !== 409 && result.status < 500) return null;
    } catch { /* Retry only the same claim/key. */ }
    if (attempt === 0) await new Promise(resolve => setTimeout(resolve, 600));
  }
  return null;
}
