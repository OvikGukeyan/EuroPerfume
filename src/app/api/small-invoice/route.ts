import { prepareSmallInvoice, smallInvoiceId } from "@/src/shared/lib/small-invoice";
import { requireInvoiceAdmin } from "@/src/shared/server-lib/invoice-corrections";
import { archiveSmallInvoice, smallInvoiceResponse } from "@/src/shared/server-lib/small-invoice-archive";

export const runtime = "nodejs";
const headers = { "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" };
const error = (code: string, status: number) => Response.json({ code }, { status, headers });

export async function POST(request: Request) {
  if (request.headers.get("origin") !== new URL(request.url).origin) return error("FORBIDDEN", 403);
  if (!request.headers.get("content-type")?.toLowerCase().startsWith("application/json")) return error("INVALID", 415);
  let actor: number;
  try { actor = await requireInvoiceAdmin(); } catch { return error("FORBIDDEN", 403); }
  const requestId = request.headers.get("x-invoice-request-id");
  if (!requestId || !smallInvoiceId.test(requestId)) return error("INVALID", 400);
  const reader = request.body?.getReader();
  if (!reader) return error("INVALID", 400);
  const decoder = new TextDecoder();
  let bytes = 0, json = "";
  try {
    for (;;) {
      const part = await reader.read();
      if (part.done) break;
      bytes += part.value.byteLength;
      if (bytes > 8192) { await reader.cancel(); return error("INVALID", 413); }
      json += decoder.decode(part.value, { stream: true });
    }
    json += decoder.decode();
    json = JSON.parse(json);
  } catch { return error("INVALID", 400); }
  const now = new Date();
  const prepared = prepareSmallInvoice(json, now);
  if (!prepared.ok) return error(prepared.error, 422);
  try {
    const id = requestId.toLowerCase();
    const archived = await archiveSmallInvoice(id, actor, prepared.invoice, now);
    if (request.headers.get("accept") === "application/json") {
      return Response.json({ id, reference: archived.reference }, { headers });
    }
    return smallInvoiceResponse(archived);
  } catch (e) {
    if (e instanceof Error && e.message === "REQUEST_ALREADY_EXISTS") return error("REQUEST_ALREADY_EXISTS", 409);
    return error("PDF_ERROR", 500);
  }
}
