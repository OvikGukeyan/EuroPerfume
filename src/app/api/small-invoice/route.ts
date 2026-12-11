import { prepareSmallInvoice } from "@/src/shared/lib/small-invoice";
import { requireInvoiceAdmin } from "@/src/shared/server-lib/invoice-corrections";
import { smallInvoicePdf } from "@/src/shared/server-lib/small-invoice-pdf";

export const runtime = "nodejs";
const headers = { "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" };
const error = (code: string, status: number) => Response.json({ code }, { status, headers });

export async function POST(request: Request) {
  if (request.headers.get("origin") !== new URL(request.url).origin) return error("FORBIDDEN", 403);
  if (!request.headers.get("content-type")?.toLowerCase().startsWith("application/json")) return error("INVALID", 415);
  try { await requireInvoiceAdmin(); } catch { return error("FORBIDDEN", 403); }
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
  const prepared = prepareSmallInvoice(json);
  if (!prepared.ok) return error(prepared.error, 422);
  try {
    const pdf = await smallInvoicePdf(prepared.invoice);
    return new Response(new Uint8Array(pdf), { headers: {
      ...headers, "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="Kleinbetragsrechnung-${prepared.invoice.issueDate}.pdf"`,
    } });
  } catch { return error("PDF_ERROR", 500); }
}
