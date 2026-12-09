import { UserRole } from "@prisma/client";
import { NextResponse } from "next/server";
import { prisma } from "@/prisma/prisma-client";
import { getUserSession } from "@/src/shared/server-lib/get-user-session";

export const dynamic = "force-dynamic";
export const maxDuration = 15;

const response = (value: object, status = 200) =>
  NextResponse.json(value, { status, headers: { "Cache-Control": "private, no-store" } });

// Read-only connection check. Never expose a customer, tracking number, carrier response, or key.
export async function GET() {
  const admin = await getUserSession();
  if (admin?.role !== UserRole.ADMIN) return response({ result: "forbidden" }, 403);
  const apiKey = process.env.DHL_TRACKING_API_KEY || process.env.DHL_API_KEY;
  if (!apiKey) return response({ result: "no_key" });
  const shipments = await prisma.shipment.findMany({
    where: {
      carrier: "DHL",
      status: { in: ["CREATED", "HANDED_OVER", "IN_TRANSIT"] },
      createdAt: { gte: new Date(Date.now() - 10 * 86400000), lt: new Date(Date.now() - 86400000) },
    },
    orderBy: { createdAt: "desc" },
    take: 1,
    select: { shipmentNo: true },
  });
  const shipment = shipments[0];
  if (!shipment || !/^[A-Za-z0-9]{10,39}$/.test(shipment.shipmentNo)) return response({ result: "no_sample" });
  const url = new URL("https://api-eu.dhl.com/track/shipments");
  url.searchParams.set("trackingNumber", shipment.shipmentNo);
  url.searchParams.set("language", "de");
  try {
    const upstream = await fetch(url, {
      method: "GET",
      headers: { "DHL-API-Key": apiKey, Accept: "application/json" },
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(7000),
    });
    if (!upstream.ok) return response({ result: "carrier_http", status: upstream.status });
    const data: unknown = await upstream.json();
    if (!data || typeof data !== "object" || !("shipments" in data) || !Array.isArray(data.shipments)) {
      return response({ result: "unrecognized_data" });
    }
    const match = data.shipments.find((entry) => entry?.id === shipment.shipmentNo);
    const code = match?.status?.statusCode;
    if (typeof code !== "string") return response({ result: "no_matching_status" });
    const permitted = new Set(["pre-transit", "transit", "delivered", "failure", "unknown"]);
    return response({ result: "matched_status", code: permitted.has(code) ? code : "other" });
  } catch {
    return response({ result: "connection_failed" });
  }
}
