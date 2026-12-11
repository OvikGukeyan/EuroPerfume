import "server-only";
import { createHash } from "node:crypto";
import { prisma } from "@/prisma/prisma-client";
import { businessAddress } from "../constants/business";
import { smallInvoiceReference, type SmallInvoice } from "../lib/small-invoice";
import { smallInvoicePdf } from "./small-invoice-pdf";

type Document = { reference: string; pdf: Uint8Array; sha256: string };
const hash = (value: string | Uint8Array) => createHash("sha256").update(value).digest("hex");
export function smallInvoiceResponse(document: Document) {
  if (hash(document.pdf) !== document.sha256) throw Error("PDF_INTEGRITY");
  return new Response(new Uint8Array(document.pdf), { headers: {
    "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff", "Content-Type": "application/pdf",
    "Content-Disposition": `attachment; filename="${document.reference}.pdf"`,
  } });
}

export async function archiveSmallInvoice(id: string, actor: number, invoice: SmallInvoice, issuedAt: Date) {
  const { issueDate, ...terms } = invoice;
  const requestHash = hash(JSON.stringify(terms));
  return prisma.$transaction(async tx => {
    await tx.$queryRaw`SELECT 1 AS locked FROM pg_advisory_xact_lock(hashtextextended(${"small-invoice:" + id}, 0))`;
    const [existing] = await tx.$queryRaw<(Document & { actor_id: number; request_hash: string })[]>`
      SELECT reference, pdf, sha256, actor_id, request_hash FROM europerfume_internal.small_invoice WHERE id = ${id}::uuid
    `;
    if (existing) {
      if (existing.actor_id !== actor || existing.request_hash !== requestHash) throw Error("REQUEST_ALREADY_EXISTS");
      return existing;
    }
    const reference = smallInvoiceReference(id, issueDate);
    const pdf = await smallInvoicePdf(invoice, reference);
    const sha256 = hash(pdf);
    const snapshot = JSON.stringify({ version: 1, sellerAddress: businessAddress, reference, ...invoice });
    await tx.$executeRaw`
      INSERT INTO europerfume_internal.small_invoice
        (id, reference, issued_at, supply_date, payment_date, gross_cents, snapshot, pdf, sha256, request_hash, actor_id)
      VALUES (${id}::uuid, ${reference}, ${issuedAt.toISOString()}::timestamptz, ${invoice.supplyDate}::date, ${invoice.paymentDate}::date,
        ${invoice.grossCents}, ${snapshot}::jsonb, ${pdf}, ${sha256}, ${requestHash}, ${actor})
    `;
    return { reference, pdf, sha256 };
  }, { timeout: 10000 });
}

export async function readSmallInvoice(id: string) {
  const [document] = await prisma.$queryRaw<Document[]>`
    SELECT reference, pdf, sha256 FROM europerfume_internal.small_invoice WHERE id = ${id}::uuid
  `;
  return document;
}
