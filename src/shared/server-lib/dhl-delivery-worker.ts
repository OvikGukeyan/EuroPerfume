import "server-only";
import { prisma } from "@/prisma/prisma-client";
import { sendDhlDeliveryMail } from "./dhl-delivery-mailer";
import { type DhlDeliveryStatus, isDhlDeliveryStatus } from "@/src/shared/lib/dhl-delivery-status";
import { deliveryEmailStage, hasShipmentEmail, nextCarrierStatus } from "@/src/shared/lib/dhl-delivery-email";
import { fetchDhlCarrierStatus } from "./dhl-carrier-status";

type Candidate = {
  id: number; orderId: number; shipmentNo: string;
  carrier_status: DhlDeliveryStatus | null;
};

export async function automaticDeliveryEnabled(createdAt: Date) {
  if (!process.env.CRON_SECRET || !process.env.DHL_TRACKING_API_KEY || !process.env.RESEND_API_KEY || process.env.VERCEL_ENV !== "production") return false;
  const [config] = await prisma.$queryRaw<{ enabled_from: Date | null; last_slot: Date | null; paused_until: Date | null }[]>`
    SELECT enabled_from, last_slot, paused_until FROM europerfume_internal.dhl_delivery_control WHERE singleton`;
  // Preserve the label email if the scheduler has not been exercised recently.
  const now = Date.now();
  return Boolean(config?.enabled_from && config.enabled_from <= createdAt &&
    config.last_slot && now - config.last_slot.getTime() < 3 * 3600000 &&
    (!config.paused_until || config.paused_until.getTime() <= now));
}

export async function storedDhlCarrierStatus(shipmentId: number, createdAt: Date) {
  const [record] = await prisma.$queryRaw<{ carrier_status: string | null; observed_at: Date | null; enabled_from: Date | null }[]>`
    SELECT c.carrier_status, c.observed_at, settings.enabled_from
    FROM europerfume_internal.dhl_delivery_control settings
    LEFT JOIN europerfume_internal.dhl_delivery_check c ON c.shipment_id=${shipmentId}
    WHERE settings.singleton`;
  if (!record?.enabled_from || createdAt < record.enabled_from) return { managed: false, value: null };
  return {
    managed: true,
    value: record.observed_at && isDhlDeliveryStatus(record.carrier_status)
      ? { status: record.carrier_status, checkedAt: record.observed_at.toISOString() } : null,
  };
}

export async function rehearseDhlDelivery() {
  const rows = await prisma.$queryRaw<{ shipmentNo: string }[]>`
    SELECT s."shipmentNo" FROM public."Shipment" s JOIN public."Order" o ON o.id=s."orderId"
    WHERE s.carrier='DHL' AND s.status NOT IN ('CANCELED','CANCELLED')
      AND o."trackingCode"=s."shipmentNo" AND o.status <> 'CENCELLED'
      AND s."createdAt" >= (now() AT TIME ZONE 'UTC') - interval '14 days'
    ORDER BY s.id DESC LIMIT 2`;
  const codes: string[] = [];
  for (const row of rows) {
    const result = await fetchDhlCarrierStatus(row.shipmentNo);
    codes.push(result.status ?? (result.blocked ? "blocked" : "no_status"));
    if (result.blocked) break;
  }
  return { mode: "rehearsal", codes, emails: 0 };
}

export async function runDhlDelivery() {
  const [slot] = await prisma.$queryRaw<{ enabled_from: Date | null }[]>`
    UPDATE europerfume_internal.dhl_delivery_control
      SET last_slot=date_trunc('hour',now())
      WHERE singleton AND (last_slot IS NULL OR last_slot < date_trunc('hour',now()))
        AND (paused_until IS NULL OR paused_until <= now())
      RETURNING enabled_from`;
  if (!slot) return { mode: "already_checked_or_paused" };
  if (!slot.enabled_from) return { mode: "disabled" };

  // Hard ceiling: 6 tracking lookups/hour (144/day), one scheduled slot even on retries.
  // Never look up the same tracked shipment more than once in four hours.
  const rows = await prisma.$queryRaw<Candidate[]>`
    SELECT s.id,s."orderId",s."shipmentNo",c.carrier_status
    FROM public."Shipment" s JOIN public."Order" o ON o.id=s."orderId"
    LEFT JOIN europerfume_internal.dhl_delivery_check c ON c.shipment_id=s.id
    WHERE s.carrier='DHL' AND s.status IN ('CREATED','HANDED_OVER','IN_TRANSIT')
      AND o."trackingCode"=s."shipmentNo" AND o.status <> 'CENCELLED'
      AND s."createdAt" >= (${slot.enabled_from}::timestamptz AT TIME ZONE 'UTC')
      AND s."createdAt" > (now() AT TIME ZONE 'UTC') - interval '29 days'
      AND c.carrier_status IS DISTINCT FROM 'delivered'
      AND (c.checked_at IS NULL OR c.checked_at <= now() - interval '4 hours')
    ORDER BY c.checked_at ASC NULLS FIRST, s.id ASC LIMIT 6`;

  const runStarted=Date.now();
  let checked=0, matched=0, emails=0, unresolved=0;
  for (const shipment of rows) {
    if (Date.now() - runStarted > 38000) break;
    await prisma.$executeRaw`
      INSERT INTO europerfume_internal.dhl_delivery_check (shipment_id, checked_at)
      VALUES (${shipment.id},now()) ON CONFLICT (shipment_id) DO UPDATE SET checked_at=now()`;
    const result = await fetchDhlCarrierStatus(shipment.shipmentNo);
    checked++;
    if (result.blocked) {
      await prisma.$executeRaw`UPDATE europerfume_internal.dhl_delivery_control SET paused_until=now()+interval '1 hour' WHERE singleton`;
      return { mode: "carrier_paused", checked, matched, emails, unresolved };
    }
    if (!result.status) continue;
    matched++;
    const observed = nextCarrierStatus(shipment.carrier_status, result.status);
    const stage = deliveryEmailStage(result.status);

    const claimed = await prisma.$transaction(async tx => {
      // Recheck the current label, cancellation and address after the carrier call.
      const [current] = await tx.$queryRaw<{ email: string }[]>`
        SELECT o.email FROM public."Order" o JOIN public."Shipment" s ON s."orderId"=o.id
        WHERE s.id=${shipment.id} AND o."trackingCode"=s."shipmentNo" AND o.status <> 'CENCELLED'
          AND s.status IN ('CREATED','HANDED_OVER','IN_TRANSIT')
        FOR UPDATE OF s,o`;
      if (!current) return null;
      await tx.$executeRaw`
        UPDATE europerfume_internal.dhl_delivery_check
        SET carrier_status=${observed}, observed_at=now() WHERE shipment_id=${shipment.id}`;
      if (!stage || !hasShipmentEmail(current.email)) return null;
      const inserted = await tx.$executeRaw`
        INSERT INTO europerfume_internal.dhl_delivery_email (shipment_id,stage)
        VALUES (${shipment.id},${stage}) ON CONFLICT (shipment_id,stage) DO NOTHING`;
      return inserted === 1 ? { email: current.email.trim(), stage } : null;
    });
    if (!claimed) continue;
    try {
      // Claim before contacting the provider. An uncertain attempt is held for
      // reconciliation and is never blindly retried, even across deployments.
      const providerId = await sendDhlDeliveryMail({ ...claimed, shipmentId: shipment.id,
        orderId: shipment.orderId, trackingNumber: shipment.shipmentNo });
      if (!providerId) { unresolved++; continue; }
      await prisma.$executeRaw`UPDATE europerfume_internal.dhl_delivery_email SET sent_at=now(),provider_id=${providerId}
        WHERE shipment_id=${shipment.id} AND stage=${claimed.stage}`;
      emails++;
    } catch { unresolved++; }
  }
  await prisma.$executeRaw`DELETE FROM europerfume_internal.dhl_delivery_check WHERE checked_at <= now()-interval '30 days'`;
  if (unresolved) console.warn("[dhl-delivery] Email attempts require reconciliation", { unresolved });
  return { mode: "checked", checked, matched, emails, unresolved };
}
