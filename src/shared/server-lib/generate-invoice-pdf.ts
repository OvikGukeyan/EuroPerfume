import { catalogRoundingActive, isExactTenPercent } from "../lib/day-offer";
import { formatPackQuantity } from "@/src/shared/lib/decant-pack";
import type { Order } from "@prisma/client";
import type { PricingSnapshot, invoiceTax } from "../lib/tax";
import { business } from "../constants/business";
import PDFDocument from "pdfkit";
import path from "path";
import fs from "fs";

const dateFormat = new Intl.DateTimeFormat("de-DE", {
  timeZone: "Europe/Berlin", day: "2-digit", month: "2-digit", year: "numeric",
});
const currency = new Intl.NumberFormat("de-DE", { style: "currency", currency: "EUR" });
function euros(cents: number) {
  return currency.format(cents / 100);
}
function displayDate(isoDate: string) {
  return isoDate.replace(/^(\d{4})-(\d{2})-(\d{2})$/, "$3.$2.$1");
}
export async function generateInvoicePdf(
  order: Pick<Order, "id" | "createdAt" | "fullName" | "address" | "houseNumber" | "zip" | "city" | "country">,
  invoiceNumber: string,
  pricing: PricingSnapshot,
  tax: ReturnType<typeof invoiceTax>,
  issuedAt = new Date(),
  giftLines: {title:string;ml:number}[] = []
): Promise<Buffer> {
  const doc = new PDFDocument({
    size: "A4",
    margin: 50,
    autoFirstPage: true,
  });

  doc.registerFont("EuroRegular", path.join(process.cwd(), "public/fonts/DejaVuSans.ttf"));
  doc.registerFont("EuroBold", path.join(process.cwd(), "public/fonts/DejaVuSans-Bold.ttf"));
  doc.font("EuroRegular");

  const chunks: Buffer[] = [];
  doc.on("data", (c) => chunks.push(c));
  const done = new Promise<Buffer>((resolve, reject) => {
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);
  });

  const logoPath = path.join(process.cwd(), "public/assets", "logo.png");

  if (fs.existsSync(logoPath)) {
    doc.image(logoPath, 50, 40, { width: 120, align: "center" });
  }

  doc.fontSize(10).text(
    `Euro Perfume
Vitalii Saiian
Schillerstrasse 40
49811 Lingen
Deutschland`,
    50,
    120
  );

  doc.fontSize(10).text(
    `Rechnungsadresse:
${order.fullName}
${order.address} ${order.houseNumber}
${order.zip} ${order.city}
${order.country}`,
    350,
    120
  );

  // Rechnung + даты
  doc.fontSize(16).text("Rechnung", 50, 220);
  doc.fontSize(10).text(
    `Rechnungsnummer: ${invoiceNumber}
Bestellnummer: ${order.id}
Bestelldatum: ${dateFormat.format(order.createdAt)}
Rechnungsdatum: ${dateFormat.format(issuedAt)}
Leistungsdatum: ${displayDate(tax.supplyDate)}`,
    50,
    245
  );

  // Render saved amounts only. Storefront language and current prices do not affect the invoice.
  const tableLeft = 50;
  const tableRight = doc.page.width - 50;
  const articleX = 84;
  const quantityX = 385;
  const priceX = 463;
  const articleWidth = quantityX - articleX - 18;
  const quantityWidth = priceX - quantityX - 15;
  const priceWidth = tableRight - priceX;
  const footerY = 704;
  const contentBottom = footerY - 17;
  const titleOptions = { width: articleWidth, lineGap: 1 };
  let y = 313;

  function rule(x: number, at: number, color: string) {
    doc.lineWidth(0.5).strokeColor(color).moveTo(x, at).lineTo(tableRight, at).stroke();
  }

  function tableHeader() {
    doc.font("EuroBold").fontSize(9).fillColor("#343434");
    doc.text("Pos.", tableLeft, y, { width: 30 });
    doc.text("Artikel", articleX, y, titleOptions);
    doc.text("Stk. / ml", quantityX, y, { width: quantityWidth, align: "right" });
    doc.text(tax.mode === "vat" ? "Bruttopreis" : "Gesamtpreis", priceX, y, { width: priceWidth, align: "right" });
    rule(tableLeft, y + 15, "#9b9b9b");
    y += 22;
  }

  function nextPage(withTable: boolean) {
    doc.addPage();
    y = 53;
    doc.font("EuroRegular").fontSize(9).fillColor("#494949")
      .text(`Rechnung ${invoiceNumber} · Fortsetzung`, tableLeft, y, { width: tableRight - tableLeft });
    y += 23;
    if (withTable) tableHeader();
  }

  const rows = [
    ...pricing.lines.map(line => ({
      title: line.title,
      detail: line.dayOfferPercent
        ? `Tagesangebot${catalogRoundingActive(Date.parse(pricing.capturedAt)) && !isExactTenPercent((line.regularGrossCents ?? 0)/100,line.grossCents/100) ? "" : ` (−${line.dayOfferPercent} %)`}: ${line.regularGrossCents == null ? "" : `${euros(line.regularGrossCents)} → `}${euros(line.grossCents)}`
        : "",
      quantity: formatPackQuantity(line.quantity, line.onTap, line.packMl),
      price: euros(line.grossCents),
    })),
    ...giftLines.map(gift => ({
      title: gift.title,
      detail: "Gratisgeschenk",
      quantity: `${gift.ml} ml`,
      price: euros(0),
    })),
  ];

  const summary: { label: string; value?: string; bold?: boolean }[] = [
    { label: "Warenwert:", value: euros(pricing.subtotalGrossCents) },
    { label: "Porto und Verpackung:", value: euros(pricing.shippingGrossCents) },
  ];
  if (pricing.discountGrossCents > 0) {
    summary.push({
      label: pricing.manualDiscountPercent ? `Manueller Rabatt (${pricing.manualDiscountPercent} %):` : "Gutschein:",
      value: "−" + euros(pricing.discountGrossCents),
    });
  }
  if ((pricing.loyaltyDiscountCents ?? 0) > 0) {
    summary.push({ label: "EURO PERFUME CLUB Punkte:", value: "−" + euros(pricing.loyaltyDiscountCents ?? 0) });
  }
  if (tax.mode === "vat") {
    summary.push(
      { label: "Nettobetrag:", value: euros(tax.netCents) },
      { label: `Umsatzsteuer ${(tax.rateBasisPoints ?? 0) / 100} %:`, value: euros(tax.vatCents) },
    );
  } else {
    summary.push({ label: "Steuerbefreit gemäß §19 Abs. 1 UStG. Umsatzsteuer wird nicht ausgewiesen." });
  }
  summary.push({
    label: tax.mode === "vat" ? "Gesamtbetrag (brutto):" : "Gesamtbetrag:",
    value: euros(tax.grossCents),
    bold: true,
  });

  const summaryX = 306;
  const summaryLabelWidth = priceX - summaryX - 10;
  const summaryHeight = summary.map(row => {
    doc.font(row.bold ? "EuroBold" : "EuroRegular").fontSize(row.value === undefined ? 8.5 : 9.5);
    const labelHeight = doc.heightOfString(row.label, {
      width: row.value === undefined ? tableRight - summaryX : summaryLabelWidth,
    });
    const valueHeight = row.value === undefined ? 0 : doc.heightOfString(row.value, { width: priceWidth });
    return Math.max(labelHeight, valueHeight) + 4;
  });
  const summarySpace = 19 + summaryHeight.reduce((sum, height) => sum + height, 0);

  tableHeader();
  for (const [index, row] of rows.entries()) {
    doc.font("EuroRegular").fontSize(9.5);
    const titleHeight = doc.heightOfString(row.title, titleOptions);
    const numbersHeight = Math.max(
      doc.heightOfString(row.quantity, { width: quantityWidth }),
      doc.heightOfString(row.price, { width: priceWidth }),
    );
    doc.fontSize(8.5);
    const detailHeight = row.detail ? 2 + doc.heightOfString(row.detail, titleOptions) : 0;
    const rowHeight = Math.max(19, Math.max(titleHeight + detailHeight, numbersHeight) + 6);
    // Keep the entire item together and, when possible, the last item with the totals.
    const lastRowSpace = index === rows.length - 1 ? summarySpace : 0;
    if (y + rowHeight + lastRowSpace > contentBottom) nextPage(true);
    doc.font("EuroRegular").fontSize(9.5).fillColor("#202020");
    doc.text(String(index + 1), tableLeft, y, { width: 30 });
    doc.text(row.title, articleX, y, titleOptions);
    doc.text(row.quantity, quantityX, y, { width: quantityWidth, align: "right" });
    doc.text(row.price, priceX, y, { width: priceWidth, align: "right" });
    if (row.detail) {
      doc.fontSize(8.5).fillColor("#535353").text(row.detail, articleX, y + titleHeight + 2, titleOptions);
    }
    y += rowHeight;
    rule(tableLeft, y - 3, "#e0e0e0");
  }

  if (y + summarySpace > contentBottom) nextPage(false);
  rule(summaryX, y + 5, "#a0a0a0");
  y += 13;
  for (const [index, row] of summary.entries()) {
    doc.font(row.bold ? "EuroBold" : "EuroRegular").fontSize(row.value === undefined ? 8.5 : 9.5).fillColor("#202020");
    doc.text(row.label, summaryX, y, { width: row.value === undefined ? tableRight - summaryX : summaryLabelWidth });
    if (row.value !== undefined) doc.text(row.value, priceX, y, { width: priceWidth, align: "right" });
    y += summaryHeight[index];
  }
  doc.font("EuroRegular").fillColor("#303030");

  // ====== FOOTER ======
  doc.fontSize(8).text(
    `EuroPerfume
Vitalii Saiian
Schillerstrasse 40 | 49811 Lingen | Deutschland
E-Mail: europerfumeshop@gmail.com
USt-IdNr.: ${business.vatId}

Bank: Qonto (Qonto Europe S.A.) 
IBAN: DE96 1001 0123 2124 7366 74
BIC: QNTODEB2XXX`,
    50,
    footerY,
    { width: 495, align: "left" }
  );

  doc.end();
  return done;
}
