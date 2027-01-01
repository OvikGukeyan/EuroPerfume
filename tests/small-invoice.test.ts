import test from "node:test";
import assert from "node:assert/strict";
import { prepareSmallInvoice, smallInvoiceReference } from "../src/shared/lib/small-invoice";
import { smallInvoicePdf } from "../src/shared/server-lib/small-invoice-pdf";

const pay = { paymentDate: "2026-12-10", supplyDate: "2026-12-11", received: "250,00", lines: [{description:"Testparfum – 50 ml", quantity:1, total:"250.00"}] };
const december = new Date("2026-12-11T09:05:00Z");
const january = new Date("2027-01-03T10:00:00Z");
test("250 euro inclusive and separate actual issue, pickup and payment dates", () => {
  const a = prepareSmallInvoice(pay, december);
  assert.equal(a.ok, true);
  if (!a.ok) return;
  assert.equal(a.invoice.grossCents, 25000);
  assert.equal(a.invoice.exempt, true);
  assert.equal(a.invoice.issueDate, "2026-12-11");
  assert.equal(a.invoice.paymentDate, "2026-12-10");
});
test("rejects 250.01, wrong receipt totals, invalid dates and buyer data", () => {
  assert.deepEqual(prepareSmallInvoice({...pay, received: "250.01"}, december), {ok:false,error:"LIMIT"});
  assert.deepEqual(prepareSmallInvoice({...pay, lines:[{...pay.lines[0], total:"250.01"}]}, december), {ok:false,error:"LIMIT"});
  for (const patch of [{received:"249.99"}, {supplyDate:"2026-02-31"}, {paymentDate:"2026-12-12"}, {recipient:"none"}]) {
    assert.deepEqual(prepareSmallInvoice({...pay, ...patch}, december), {ok:false,error:"INVALID"});
  }
});
test("holds advance across VAT cutover and handles regular January pickup", () => {
  assert.deepEqual(prepareSmallInvoice({...pay, supplyDate:"2027-01-02"}, january), {ok:false,error:"TAX_TRANSITION"});
  const a = prepareSmallInvoice({...pay, paymentDate:"2027-01-01", supplyDate:"2027-01-02"}, january);
  assert.equal(a.ok, true);
  if (a.ok) { assert.equal(a.invoice.exempt, false); assert.equal(a.invoice.rateBasisPoints, 1900); }
});
test("generates one printable PDF for the supported maximum number of rows", async () => {
  const a = prepareSmallInvoice({...pay, received:"80", lines: Array.from({length:8}, (_, i) => ({
    quantity: 1, total: "10", description: `Testposition ${i+1} ${"äßéW ".repeat(15)} 100 ml`,
  }))}, december);
  assert.equal(a.ok, true);
  if (!a.ok) return;
  const ref = smallInvoiceReference("c4648a1b-05dd-48d0-bd99-f51425ab72f0", a.invoice.issueDate);
  assert.equal(ref, "KB-2026-C4648A1B05DD48D0BD99F51425AB72F0");
  assert.throws(() => smallInvoiceReference("not-a-request-id", a.invoice.issueDate));
  const pdf = await smallInvoicePdf(a.invoice, ref);
  assert.equal(pdf.subarray(0,5).toString(), "%PDF-");
  assert.match(pdf.toString("latin1"), /\/Count 1\b/);
});

test("suggests the whole bottle and per-atomizer total, without treating a transfer as a price", async () => {
  const {suggestedSmallInvoiceTotal: quote} = await import("../src/shared/lib/small-invoice-price");
  assert.equal(quote({price:190,onTap:false,packMl:null},"1","2026-12-11"),"190.00");
  assert.equal(quote({price:41.90,onTap:false,packMl:null},"2","2026-12-11"),"83.80");
  assert.equal(quote({price:0.80,onTap:true,packMl:5},"2","2026-12-11"),"10.00");
  assert.equal(quote({price:0.80,onTap:true,packMl:null},"1","2026-12-11"),"");
  assert.equal(quote({price:0.80,onTap:true,packMl:99},"1","2026-12-11"),"");
  assert.equal(quote({price:190,onTap:false,packMl:null},"1","2027-01-01",Date.parse("2027-01-01T12:00:00Z")),"226.10");
  const {CATALOG_REBASE_START_MS:cut}=await import("../src/shared/lib/day-offer");
  assert.equal(quote({id:1,price:190,onTap:false,packMl:null},"1","2027-01-01",cut),"203.00");
  assert.equal(quote({id:251,price:65,onTap:false,packMl:null},"1","2027-01-01",cut),"77.00");
});
