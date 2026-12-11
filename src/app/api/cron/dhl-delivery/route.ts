import { timingSafeEqual } from "node:crypto";
import { rehearseDhlDelivery, runDhlDelivery } from "@/src/shared/server-lib/dhl-delivery-worker";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  const supplied = Buffer.from(request.headers.get("authorization") ?? "");
  const expected = Buffer.from(`Bearer ${secret ?? ""}`);
  const respond = (body: object, status = 200) =>
    Response.json(body, { status, headers: { "Cache-Control": "private, no-store" } });
  if (!secret || process.env.VERCEL_ENV !== "production" || supplied.length !== expected.length ||
    !timingSafeEqual(supplied, expected)) return respond({ result: "not_found" }, 404);
  if (!process.env.DHL_TRACKING_API_KEY || !process.env.RESEND_API_KEY) return respond({ result: "not_configured" }, 503);
  try {
    if (new URL(request.url).searchParams.get("mode") === "rehearsal") return respond(await rehearseDhlDelivery());
    return respond(await runDhlDelivery());
  } catch {
    console.error("[dhl-delivery] Scheduled run failed");
    return respond({ result: "run_failed" }, 500);
  }
}
