import { smallInvoiceId } from "@/src/shared/lib/small-invoice";
import { requireInvoiceAdmin } from "@/src/shared/server-lib/invoice-corrections";
import { readSmallInvoice, smallInvoiceResponse } from "@/src/shared/server-lib/small-invoice-archive";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const failure = (status: number) => new Response(null, { status, headers: { "Cache-Control": "private, no-store" } });

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  try { await requireInvoiceAdmin(); } catch { return failure(403); }
  const { id } = await params;
  if (!smallInvoiceId.test(id)) return failure(404);
  try {
    const pdf = await readSmallInvoice(id);
    return pdf ? smallInvoiceResponse(pdf) : failure(404);
  } catch { return failure(500); }
}
