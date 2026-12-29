import "server-only";
import { prisma } from "@/prisma/prisma-client";
import { hasShipmentEmail } from "@/src/shared/lib/dhl-delivery-email";
import { sendDhlDeliveryMail } from "./dhl-delivery-mailer";

// Called only for a newly persisted DHL label. Never scan or backfill old labels.
export async function notifyDhlPreparedShipment(input: {
  shipmentId: number; orderId: number; trackingNumber: string;
  items: readonly { name: string; quantity: number }[];
}) {
  const email = await prisma.$transaction(async tx => {
    // Use the email on the order itself, regardless of customer account status.
    // Check the exact current label and cancellation before claiming the email.
    const [order] = await tx.$queryRaw<{ email: string }[]>`
      SELECT o.email FROM public."Order" o JOIN public."Shipment" s ON s."orderId"=o.id
      WHERE s.id=${input.shipmentId} AND o.id=${input.orderId}
        AND s.carrier='DHL' AND s."shipmentNo"=${input.trackingNumber}
        AND o."trackingCode"=s."shipmentNo" AND o.status <> 'CENCELLED'
        AND s.status='CREATED'
      FOR UPDATE OF s,o`;
    if (!order || !hasShipmentEmail(order.email)) return null;
    const inserted = await tx.$executeRaw`
      INSERT INTO europerfume_internal.dhl_delivery_email (shipment_id,stage)
      VALUES (${input.shipmentId},'prepared') ON CONFLICT (shipment_id,stage) DO NOTHING`;
    return inserted === 1 ? order.email.trim() : null;
  });
  if (!email) return;

  // A durable claim prevents duplicate sends beyond the provider idempotency window.
  // An uncertain send is recorded for reconciliation, not blindly retried.
  const providerId = await sendDhlDeliveryMail({ ...input, email, stage: "prepared" });
  if (!providerId) throw new Error("DHL_PREPARED_MAIL_UNCONFIRMED");
  await prisma.$executeRaw`UPDATE europerfume_internal.dhl_delivery_email
    SET sent_at=now(),provider_id=${providerId}
    WHERE shipment_id=${input.shipmentId} AND stage='prepared'`;
}
