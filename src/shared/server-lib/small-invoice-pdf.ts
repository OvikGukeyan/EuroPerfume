import PDFDocument from "pdfkit";
import path from "node:path";
import { existsSync } from "node:fs";
import { businessAddress } from "../constants/business";
import type { SmallInvoice } from "../lib/small-invoice";

const money = new Intl.NumberFormat("de-DE", { style: "currency", currency: "EUR" });
const amount = (cents: number) => money.format(cents / 100);
const date = (iso: string) => iso.split("-").reverse().join(".");

export function smallInvoicePdf(invoice: SmallInvoice, reference?: string): Promise<Buffer> {
  const doc = new PDFDocument({ size: "A4", margin: 48, info: { Title: "Kleinbetragsrechnung", Author: "EURO PERFUME" } });
  const chunks: Buffer[] = [];
  doc.on("data", chunk => chunks.push(chunk));
  const result = new Promise<Buffer>((resolve, reject) => {
    doc.once("error", reject);
    doc.once("end", () => resolve(Buffer.concat(chunks)));
  });
  const asset = (name: string) => path.join(process.cwd(), "public", name);
  doc.registerFont("regular", asset("fonts/DejaVuSans.ttf"));
  doc.registerFont("bold", asset("fonts/DejaVuSans-Bold.ttf"));
  const logo = asset("assets/logo.png");
  if (existsSync(logo)) doc.image(logo, 48, 44, { fit: [153, 44] });
  doc.font("regular").fontSize(9).fillColor("#333333").text(businessAddress, 48, 101);
  doc.font("bold").fontSize(19).fillColor("#171717").text("Kleinbetragsrechnung", 48, 177);
  doc.font("regular").fontSize(10).text(
    `Rechnungsdatum: ${date(invoice.issueDate)}\nSelbstabholung am: ${date(invoice.supplyDate)}\nPer Überweisung bezahlt am: ${date(invoice.paymentDate)}${reference ? "\nBelegreferenz: " + reference : ""}`,
    48, 210, { lineGap: 4 },
  );
  let y = reference ? 288 : 273;
  doc.font("bold");
  doc.text("Artikel", 48, y);
  doc.text("Menge", 390, y, { width: 52, align: "right" });
  doc.text("Gesamtpreis", 448, y, { width: 99, align: "right" });
  y += 20;
  doc.strokeColor("#dddddd").moveTo(48, y).lineTo(547, y).stroke();
  y += 10;
  doc.font("regular");
  for (const row of invoice.rows) {
    const height = Math.max(19, doc.heightOfString(row.description, { width: 320 }) + 8);
    doc.text(row.description, 48, y, { width: 320 });
    doc.text(String(row.quantity), 390, y, { width: 52, align: "right" });
    doc.text(amount(row.grossCents), 448, y, { width: 99, align: "right" });
    y += height;
  }
  doc.strokeColor("#dddddd").moveTo(48, y).lineTo(547, y).stroke();
  y += 13;
  doc.font("bold").text("Gesamtbetrag", 48, y);
  doc.text(amount(invoice.grossCents), 448, y, { width: 99, align: "right" });
  doc.font("regular").text("Offener Betrag: 0,00 €", 48, y + 22);
  doc.text(invoice.exempt ? "Steuerbefreiung für Kleinunternehmer gemäß § 19 UStG." :
    `Gesamtbetrag einschließlich ${(invoice.rateBasisPoints / 100).toLocaleString("de-DE")} % Umsatzsteuer.`, 48, y + 43);
  doc.end();
  return result;
}
