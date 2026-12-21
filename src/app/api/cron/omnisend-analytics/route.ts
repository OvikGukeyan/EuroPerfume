import { timingSafeEqual } from "node:crypto";
import { prisma } from "@/prisma/prisma-client";
import { collectOmnisendReport, completedHours } from "@/src/shared/lib/omnisend-analytics";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 30;

const respond = (status: string, code = 200) =>
  Response.json({ status }, { status: code, headers: { "Cache-Control": "private, no-store" } });

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  const supplied = Buffer.from(request.headers.get("authorization") ?? "");
  const expected = Buffer.from(`Bearer ${secret ?? ""}`);
  if (process.env.VERCEL_ENV !== "production" || !secret || supplied.length !== expected.length ||
    !timingSafeEqual(supplied, expected)) return respond("not_found", 404);

  const key = process.env.OMNISEND_ANALYTICS_API_KEY?.trim();
  if (!key) return respond("not_configured");
  try {
    // At most one outbound request per UTC half-hour, including concurrent invocations,
    // manual replay, provider timeout and accepted requests with a lost response.
    const [claimed] = await prisma.$queryRaw<{ slot: Date }[]>`
      INSERT INTO europerfume_internal.omnisend_report_snapshot (slot)
      VALUES (date_bin(interval '30 minutes', now(), TIMESTAMPTZ '2000-01-01 00:00:00+00'))
      ON CONFLICT (slot) DO NOTHING RETURNING slot`;
    if (!claimed) return respond("already_checked");

    const window = completedHours(claimed.slot);
    const report = await collectOmnisendReport(key, window);
    const details = report.status === "ok" ? JSON.stringify(report.rows) : null;
    await prisma.$transaction([
      prisma.$executeRaw`UPDATE europerfume_internal.omnisend_report_snapshot
        SET status = ${report.status}, hour_from = ${new Date(window.from)}, hour_to = ${new Date(window.to)},
            completed_at = now(), counts = ${details}::jsonb WHERE slot = ${claimed.slot}`,
      prisma.$executeRaw`DELETE FROM europerfume_internal.omnisend_report_snapshot
        WHERE slot < now() - interval '31 days'`,
    ]);
    if (report.status !== "ok") console.warn("[omnisend-analytics]", report.status);
    return respond(report.status, report.status === "ok" ? 200 : 503);
  } catch {
    // Never print provider bodies, DB errors, headers, keys or event payloads.
    console.error("[omnisend-analytics] persistence_failure");
    return respond("persistence_failure", 503);
  }
}
