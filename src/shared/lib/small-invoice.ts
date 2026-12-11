import { z } from "zod";
import { berlinDate, taxPolicyAt } from "./tax";

export type SmallInvoiceError = "INVALID" | "LIMIT" | "TAX_TRANSITION";
const dateField = z.string().regex(/^20\d{2}-\d{2}-\d{2}$/);
const inputSchema = z.object({
  paymentDate: dateField,
  supplyDate: dateField,
  received: z.string().regex(/^\d{1,3}(?:[.,]\d{1,2})?$/),
  lines: z.array(z.object({
    description: z.string().trim().min(2).max(100).regex(/^[^\x00-\x1f\x7f]+$/u),
    quantity: z.coerce.number().int().min(1).max(999),
    total: z.string().regex(/^\d{1,3}(?:[.,]\d{1,2})?$/),
  }).strict()).min(1).max(8),
}).strict();

function euroCents(value: string) {
  const [whole, fraction = ""] = value.split(/[.,]/);
  return Number(whole) * 100 + Number(fraction.padEnd(2, "0"));
}

function calendarDate(value: string) {
  const d = new Date(value + "T12:00:00Z");
  return Number.isFinite(d.getTime()) && d.toISOString().slice(0, 10) === value ? d : null;
}

export function prepareSmallInvoice(raw: unknown, now = new Date()) {
  const fail = (error: SmallInvoiceError) => ({ ok: false as const, error });
  const result = inputSchema.safeParse(raw);
  if (!result.success) return fail("INVALID");
  const { paymentDate, supplyDate, received, lines } = result.data;
  const issueDate = berlinDate(now);
  const payment = calendarDate(paymentDate), supply = calendarDate(supplyDate);
  if (!payment || !supply || paymentDate > issueDate || supplyDate > issueDate) return fail("INVALID");
  const rows = lines.map(({ description, quantity, total }) => ({ description, quantity, grossCents: euroCents(total) }));
  if (rows.some(row => row.grossCents <= 0)) return fail("INVALID");
  const grossCents = rows.reduce((sum, row) => sum + row.grossCents, 0);
  if (grossCents > 25000 || euroCents(received) > 25000) return fail("LIMIT");
  if (euroCents(received) !== grossCents) return fail("INVALID");
  const tax = taxPolicyAt(supply, "DEU");
  const prepaidBeforeSwitch = paymentDate < supplyDate && taxPolicyAt(payment, "DEU").mode !== tax.mode;
  if (prepaidBeforeSwitch || tax.mode === "review" || tax.rateBasisPoints === null) return fail("TAX_TRANSITION");
  return { ok: true as const, invoice: { issueDate, paymentDate, supplyDate, rows, grossCents, exempt: tax.mode === "exempt", rateBasisPoints: tax.rateBasisPoints } };
}

export type SmallInvoice = Extract<ReturnType<typeof prepareSmallInvoice>, { ok: true }>["invoice"];

export const smallInvoiceId = /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i;

export function smallInvoiceReference(id: string, issueDate: string) {
  if (!smallInvoiceId.test(id)) throw new Error("INVALID");
  return `KB-${issueDate.slice(0, 4)}-${id.replaceAll("-", "").toUpperCase()}`;
}
