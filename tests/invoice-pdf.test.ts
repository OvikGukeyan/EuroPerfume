import assert from "node:assert/strict";
import { writeFile } from "node:fs/promises";
import path from "node:path";
import { test } from "node:test";
import { generateInvoicePdf } from "../src/shared/server-lib/generate-invoice-pdf";
import { invoiceTax, type PricingSnapshot } from "../src/shared/lib/tax";

const order = {
  id: 1, createdAt: new Date("2026-12-11T12:00:00Z"),
  fullName: "Max Muster", address: "Musterstraße", houseNumber: "1",
  zip: "12345", city: "Musterstadt", country: "DEU",
};
const issuedAt = new Date("2026-12-13T12:00:00Z");
const baseTitles = [
  "Atkinsons | Shine Despite Everything",
  "Nobile 1942 | Shamal",
  "Clive Christian | Jump Up And Kiss Me Hedonistic",
  "Ex Nihilo | Demon Dancer",
  "Vilhelm Parfumerie | Dear Polly",
  "Boadicea the Victorious | Blue Sapphire Supercharged",
  "Chloé | Atelier des Fleurs Cedrus Intense",
  "The House of Oud | Wind Heat",
  "Pana Dora | Imperial Wood",
  "BORNTOSTANDOUT | Dirty Rice",
];
function pricingFor(titles: string[], discount = 0, points = 0): PricingSnapshot {
  const lines: PricingSnapshot["lines"] = titles.map((title, index) => ({
    title, productId: index + 1, variationId: null, quantity: index < 2 ? 3 : 2,
    packMl: index < 2 ? 3 : 2, onTap: true, grossCents: index === 1 ? 846 : 1060,
    ...(index === 1 ? { dayOfferPercent: 10, regularGrossCents: 940 } : {}),
  }));
  const subtotalGrossCents = lines.reduce((sum, line) => sum + line.grossCents, 0);
  return {
    version: 1, country: "DEU", capturedAt: order.createdAt.toISOString(),
    policy: { mode: "exempt", rateBasisPoints: 0 }, lines, subtotalGrossCents,
    shippingGrossCents: 495, discountGrossCents: discount, loyaltyDiscountCents: points,
    totalGrossCents: subtotalGrossCents + 495 - discount - points,
    ...(discount ? { manualDiscountPercent: 10 } : {}),
  };
}

async function verifyFixture(name: string, pdf: Buffer, minPages: number, maxPages: number) {
  const raw = pdf.toString("latin1");
  assert.ok(raw.startsWith("%PDF-"));
  const count = raw.match(/\/Type \/Page\b/g)?.length ?? 0;
  assert.ok(count >= minPages && count <= maxPages, `Unexpected page count: ${count}`);
  const fixtureDir = process.env.INVOICE_FIXTURE_DIR;
  if (fixtureDir) await writeFile(path.join(fixtureDir, name + ".pdf"), pdf);
}

test("a typical German invoice fits on one page with the full long titles and day offer", async () => {
  const pricing = pricingFor(baseTitles);
  const pdf = await generateInvoicePdf(order, "TEST-DE-001", pricing, invoiceTax(pricing, order.createdAt), issuedAt);
  await verifyFixture("invoice-de", pdf, 1, 1);
});

test("many wrapped titles, a wrapped gift and VAT summary paginate without a blank page", async () => {
  const pricing = pricingFor(Array.from({ length: 28 }, (_, i) =>
    `${baseTitles[i % baseTitles.length]} Special Edition – eine zusätzliche lange Artikelbeschreibung Nummer ${i + 1}`), 850, 200);
  const supply = new Date("2027-01-03T12:00:00Z");
  const pdf = await generateInvoicePdf(order, "TEST-DE-002", pricing, invoiceTax(pricing, supply), supply, [
    { title: "Boadicea the Victorious | Blue Sapphire Supercharged – Besondere Edition als Duftprobe", ml: 2 },
  ]);
  await verifyFixture("invoice-de-pages", pdf, 2, 3);
});
