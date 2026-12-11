import { Link } from "@/src/i18n/navigation";
import { berlinDate } from "@/src/shared/lib/tax";
import { requireInvoiceAdmin } from "@/src/shared/server-lib/invoice-corrections";
import SmallInvoiceForm from "./small-invoice-form";

export const dynamic = "force-dynamic";

export default async function SmallInvoicePage({ params }: { params: Promise<{ locale: string }> }) {
  await requireInvoiceAdmin();
  const ru = (await params).locale === "ru";
  return <section className="mx-auto max-w-3xl space-y-5 p-4 sm:p-8">
    <Link href="/invoices" className="text-sm underline">{ru ? "← К счетам" : "← Zum Rechnungsarchiv"}</Link>
    <h1 className="text-2xl font-semibold">Kleinbetragsrechnung</h1>
    <p className="text-sm text-neutral-600">{ru
      ? "Для полностью оплаченного банковским переводом самовывоза в Германии до 250 € включительно. Имя и адрес покупателя не нужны."
      : "Für vollständig per Überweisung bezahlte Selbstabholungen in Deutschland bis einschließlich 250 €. Name und Adresse des Käufers sind nicht erforderlich."}</p>
    <SmallInvoiceForm ru={ru} today={berlinDate(new Date())} />
  </section>;
}
