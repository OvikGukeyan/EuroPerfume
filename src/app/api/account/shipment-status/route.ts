import { unstable_cache } from "next/cache";
import { prisma } from "@/prisma/prisma-client";
import { getUserSession } from "@/src/shared/server-lib/get-user-session";
import { isDhlTrackingNumber } from "@/src/shared/lib/dhl-delivery-status";
import { fetchDhlCarrierStatus } from "@/src/shared/server-lib/dhl-carrier-status";
import { storedDhlCarrierStatus } from "@/src/shared/server-lib/dhl-delivery-worker";

export const dynamic = "force-dynamic";
export const maxDuration = 15;

const response = (value: object, status = 200) =>
  Response.json(value, { status, headers: { "Cache-Control": "private, no-store" } });

const getStatus = unstable_cache(async (tracking: string) => {
  const { status } = await fetchDhlCarrierStatus(tracking);
  return status ? { status, checkedAt: new Date().toISOString() } : null;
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
      select: { id: true, carrier: true, shipmentNo: true, status: true, createdAt: true },
    } },
  });
  if (!order) return response({ result: "not_found" }, 404);
  const shipment = order.shipments[0];
  if (!shipment || !["DHL", "GHL"].includes(shipment.carrier) || !isDhlTrackingNumber(shipment.shipmentNo)) return response({ result: "no_status" });
  if (shipment.status === "DELIVERED") return response({ result: "stored" });
  if (!process.env.DHL_TRACKING_API_KEY || Date.now() - shipment.createdAt.getTime() > 30 * 86400000) return response({ result: "no_status" });
  const scheduled = await storedDhlCarrierStatus(shipment.id, shipment.createdAt).catch(() => null);
  const result = scheduled?.managed ? scheduled.value : await getStatus(shipment.shipmentNo);
  return result ? response({ result: "carrier", ...result }) : response({ result: "no_status" });
}
