"use client";

import { useRef, useState, type FormEvent } from "react";
import CatalogDescription from "./catalog-description";
import { Link } from "@/src/i18n/navigation";
import { smallInvoiceId } from "@/src/shared/lib/small-invoice";
import { suggestedSmallInvoiceTotal, type SmallInvoiceQuote } from "@/src/shared/lib/small-invoice-price";
import { euroInputToCents } from "@/src/shared/lib/manual-invoice";

type Row = { id: number; description: string; quantity: string; manualTotal: string | null; quote: SmallInvoiceQuote | null };
const empty = (id: number): Row => ({ id, description: "", quantity: "1", manualTotal: null, quote: null });
const field = "min-w-0 w-full rounded-md border border-neutral-300 px-3 py-2 text-base";
const label = "block space-y-1 text-sm font-medium";

export default function SmallInvoiceForm({ ru, today }: { ru: boolean; today: string }) {
  const t = (a: string, b: string) => ru ? a : b;
  const [lines, setLines] = useState([empty(1)]);
  const [received, setReceived] = useState("");
  const [nextId, setNextId] = useState(2);
  const [busy, setBusy] = useState(false);
  const request = useRef<{ id: string; body: string } | null>(null);
  const pending = useRef(false);
  const [receipt, setReceipt] = useState<{ id: string; reference: string } | null>(null);
  const [error, setError] = useState("");
  const totalFor = (row: Row) => row.manualTotal ?? suggestedSmallInvoiceTotal(row.quote, row.quantity, today);
  const linesTotal = lines.reduce((sum, row) => sum + euroInputToCents(totalFor(row)), 0);
  const paidCents = euroInputToCents(received);
  const mismatch = Number.isFinite(linesTotal) && Number.isFinite(paidCents) && linesTotal !== paidCents;
  const change = (id: number, patch: Partial<Row>) => setLines(old => old.map(row => row.id === id ? { ...row, ...patch } : row));
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending.current || receipt) return;
    pending.current = true;
    const data = new FormData(event.currentTarget);
    setBusy(true); setError("");
    try {
      const body = JSON.stringify({
        paymentDate: data.get("paymentDate"), supplyDate: data.get("supplyDate"), received: data.get("received"),
        lines: lines.map(row => ({ description: row.description, quantity: row.quantity, total: totalFor(row) })),
      });
      if (request.current?.body !== body) request.current = { body, id: crypto.randomUUID() };
      const result = await fetch("/api/small-invoice", {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-Invoice-Request-Id": request.current.id, Accept: "application/json" },
        cache: "no-store",
        body,
      });
      if (!result.ok) {
        const { code } = await result.json().catch(() => ({ code: "PDF_ERROR" }));
        setError(code === "LIMIT" ? t("Сумма больше 250 €. Нужен обычный счёт.", "Der Betrag übersteigt 250 €. Bitte eine reguläre Rechnung verwenden.")
          : code === "TAX_TRANSITION" ? t("Предоплата и выдача попали в разные налоговые режимы. Проверь этот случай с бухгалтером.", "Vorauszahlung und Abholung fallen in unterschiedliche Steuerregime. Bitte mit der Buchhaltung klären.")
          : code === "INVALID" ? t("Проверь даты, позиции и суммы. Итог по позициям должен совпадать с переводом.", "Daten, Positionen und Beträge prüfen. Die Summe muss der Überweisung entsprechen.")
          : code === "REQUEST_ALREADY_EXISTS" ? t("Этот запрос уже сохранён. Проверь архив.", "Dieser Vorgang ist bereits gespeichert. Bitte das Archiv prüfen.")
          : code === "FORBIDDEN" ? t("Открой админку и войди снова.", "Bitte erneut als Administrator anmelden.")
          : t("Не удалось создать PDF. Попробуй ещё раз.", "Die PDF-Datei konnte nicht erstellt werden. Bitte erneut versuchen."));
        return;
      }
      const saved = await result.json();
      if (typeof saved?.id !== "string" || !smallInvoiceId.test(saved.id) || saved.id !== request.current.id ||
          typeof saved.reference !== "string" || !/^KB-20\d{2}-[A-F0-9]{32}$/.test(saved.reference)) {
        throw new Error("Missing archive confirmation");
      }
      setReceipt({ id: saved.id, reference: saved.reference });
    } catch { setError(t("Сохранение не подтверждено. Проверь архив или повтори без изменения данных.", "Speicherung nicht bestätigt. Bitte das Archiv prüfen oder unverändert erneut versuchen.")); }
    finally { pending.current = false; setBusy(false); }
  }
  if (receipt) return <section className="space-y-4 rounded-md border p-4" aria-live="polite">
    <h2 className="text-lg font-semibold">{t("Счёт создан", "Rechnung erstellt")}</h2>
    <p className="break-all text-sm text-neutral-700">{receipt.reference}</p>
    <div className="flex flex-wrap items-center gap-3">
      <a className="rounded-md bg-neutral-900 px-4 py-2.5 text-sm font-semibold text-white" href={`/api/small-invoice/${receipt.id}`}>{t("Скачать оригинал PDF", "Original-PDF herunterladen")}</a>
      <Link className="text-sm underline" href={{ pathname: "/invoices", query: { number: receipt.reference } }}>{t("Открыть в архиве", "Im Archiv öffnen")}</Link>
      <button type="button" className="text-sm underline" onClick={() => window.location.reload()}>{t("Создать другой счёт", "Weitere Rechnung erstellen")}</button>
    </div>
  </section>;
  return <form onSubmit={submit} className="space-y-5">
    <fieldset disabled={busy} className="space-y-5">
      <div className="grid gap-3 sm:grid-cols-3">
        <label className={label}><span>{t("Дата самовывоза", "Abholdatum")}</span><input className={field} type="date" name="supplyDate" max={today} required /></label>
        <label className={label}><span>{t("Дата поступления", "Zahlungseingang")}</span><input className={field} type="date" name="paymentDate" max={today} required /></label>
        <label className={label}><span>{t("Получено, €", "Überwiesen, €")}</span><input className={field} name="received" value={received} onChange={event => setReceived(event.currentTarget.value)} inputMode="decimal" pattern="[0-9]{1,3}([.,][0-9]{1,2})?" placeholder="59,90" required /></label>
      </div>
      <div className="space-y-3">
        {lines.map((row, i) => <div key={row.id} className="space-y-2 rounded-md border p-3">
          <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_6rem_8rem]">
            <CatalogDescription index={i} ru={ru} value={row.description} onChange={(description, quote) => change(row.id, { description, quote })} />
            <label className={label}><span>{t("Количество", "Menge")}</span><input className={field} type="number" min={1} max={999} value={row.quantity} onChange={e => change(row.id, { quantity: e.target.value })} required /></label>
            <label className={label}><span>{t("За позицию, €", "Positionssumme, €")}</span><input className={field} inputMode="decimal" pattern="[0-9]{1,3}([.,][0-9]{1,2})?" value={totalFor(row)} onChange={e => change(row.id, { manualTotal: e.target.value })} required /></label>
          </div>
          {lines.length > 1 && <button className="text-sm underline" type="button" onClick={() => setLines(old => old.filter(it => it.id !== row.id))}>{t("Убрать позицию", "Position entfernen")} {i + 1}</button>}
        </div>)}
        {lines.length < 8 && <button className="rounded-md border px-3 py-2 text-sm" type="button" onClick={() => { setLines(old => [...old, empty(nextId)]); setNextId(nextId + 1); }}>{t("＋ Добавить позицию", "＋ Position hinzufügen")}</button>}
      </div>
      {mismatch && <p role="status" className="text-sm text-amber-900">{t(
        "Итог по позициям не совпадает с переводом. Если цена продажи отличалась от каталоговой, поправь сумму в нужной строке.",
        "Die Positionssumme stimmt nicht mit der Überweisung überein. Bei einem abweichenden Verkaufspreis bitte die entsprechende Position anpassen.",
      )}</p>}
      <p className="text-sm text-neutral-600">{t(
        "Оригинал PDF сохраняется в архиве счетов. В учёте прикрепи его к уже полученному переводу, не создавая второй приход.",
        "Das Original wird im Rechnungsarchiv gespeichert. Hänge es in der Buchhaltung an die bereits erhaltene Überweisung an, ohne einen zweiten Zahlungseingang zu buchen.",
      )}</p>
      <button type="submit" className="rounded-md bg-neutral-900 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50">{busy ? t("Готовлю PDF…", "PDF wird erstellt…") : t("Создать счёт", "Rechnung erstellen")}</button>
    </fieldset>
    {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
  </form>;
}
