import { unstable_cache } from "next/cache";
import { prisma } from "@/prisma/prisma-client";
import { getUserSession } from "@/src/shared/server-lib/get-user-session";
import { isDhlTrackingNumber, readDhlDeliveryStatus } from "@/src/shared/lib/dhl-delivery-status";

export const dynamic = "force-dynamic";
export const maxDuration = 15;

const response = (value: object, status = 200) =>
  Response.json(value, { status, headers: { "Cache-Control": "private, no-store" } });

const getStatus = unstable_cache(async (tracking: string) => {
  const apiKey = process.env.DHL_TRACKING_API_KEY;
  if (!apiKey) return null;
  try {
    const url = new URL("https://api-eu.dhl.com/track/shipments");
    url.searchParams.set("trackingNumber", tracking);
    url.searchParams.set("language", "de");
    const upstream = await fetch(url, {
      headers: { "DHL-API-Key": apiKey, Accept: "application/json" },
      redirect: "error",
      cache: "no-store",
      signal: AbortSignal.timeout(6500),
    });
    if (!upstream.ok) return null;
    const status = readDhlDeliveryStatus(await upstream.json(), tracking);
    return status ? { status, checkedAt: new Date().toISOString() } : null;
  } catch {
    return null;
  }
}, ["account-dhl-status-v1"], { revalidate: 7200 });

// No public tracking proxy: resolve a recent tracking number from the verified owner's order.
export async function GET(request: Request) {
  const session = await getUserSession();
  if (!session) return response({ result: "not_found" }, 404);
  const userId = Number(session.id);
  const rawId = new URL(request.url).searchParams.get("orderId") ?? "";
  if (!Number.isSafeInteger(userId) || !/^\d{1,10}$/.test(rawId)) return response({ result: "not_found" }, 404);
  const orderId = Number(rawId);
  if (orderId < 1 || orderId > 2147483647) return response({ result: "not_found" }, 404);
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { verified: true } });
  if (!user?.verified) return response({ result: "not_found" }, 404);
  const order = await prisma.order.findFirst({
    where: { id: orderId, userId, createdAt: { gte: user.verified }, status: { not: "CENCELLED" } },
    select: { shipments: {
      where: { status: { notIn: ["CANCELED", "CANCELLED"] } },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: 1,
      select: { carrier: true, shipmentNo: true, status: true, createdAt: true },
    } },
  });
  if (!order) return response({ result: "not_found" }, 404);
  const shipment = order.shipments[0];
  if (!shipment || !["DHL", "GHL"].includes(shipment.carrier) || !isDhlTrackingNumber(shipment.shipmentNo)) return response({ result: "no_status" });
  if (shipment.status === "DELIVERED") return response({ result: "stored" });
  if (!process.env.DHL_TRACKING_API_KEY || Date.now() - shipment.createdAt.getTime() > 30 * 86400000) return response({ result: "no_status" });
  const result = await getStatus(shipment.shipmentNo);
  return result ? response({ result: "carrier", ...result }) : response({ result: "no_status" });
}
