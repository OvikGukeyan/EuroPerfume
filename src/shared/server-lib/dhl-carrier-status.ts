import "server-only";
import { isDhlTrackingNumber, readDhlDeliveryStatus } from "@/src/shared/lib/dhl-delivery-status";

export async function fetchDhlCarrierStatus(trackingNumber: string) {
  const apiKey = process.env.DHL_TRACKING_API_KEY;
  if (!apiKey || !isDhlTrackingNumber(trackingNumber)) return { status: null, blocked: false };
  try {
    const url = new URL("https://api-eu.dhl.com/track/shipments");
    url.searchParams.set("trackingNumber", trackingNumber);
    url.searchParams.set("language", "de");
    const result = await fetch(url, {
      headers: { "DHL-API-Key": apiKey, Accept: "application/json" },
      redirect: "error", cache: "no-store", signal: AbortSignal.timeout(6000),
    });
    if (!result.ok) return { status: null, blocked: [401, 403, 429].includes(result.status) };
    return { status: readDhlDeliveryStatus(await result.json(), trackingNumber), blocked: false };
  } catch {
    return { status: null, blocked: false };
  }
}
