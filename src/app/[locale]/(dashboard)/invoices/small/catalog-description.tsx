"use client";

import Image from "next/image";
import { useEffect, useId, useState, type KeyboardEvent } from "react";
import type { ManualInvoiceCatalogItem } from "@/src/shared/lib/manual-invoice";
import { volumes } from "@/src/shared/constants/perfume";
import { isDecantPack } from "@/src/shared/lib/decant-pack";
import type { SmallInvoiceQuote } from "@/src/shared/lib/small-invoice-price";
import { searchInvoiceCatalog } from "../actions";

const field = "min-w-0 w-full rounded-md border border-neutral-300 px-3 py-2 text-base";
type SearchResult = { term: string; items: ManualInvoiceCatalogItem[]; failed?: boolean };

function selection(item: ManualInvoiceCatalogItem, variationId: string, packMl: number | null) {
  const variation = item.variations.find(v => String(v.id) === variationId)?.name;
  const details = [variation, packMl ? packMl + " ml" : ""].filter(Boolean).join(" · ");
  const suffix = details ? " · " + details : "";
  const description = item.title.slice(0, Math.max(0, 100 - suffix.length)).trimEnd() + suffix.slice(0, 100);
  const quote = item.variations.length && !variation ? null : { id:item.id, price: item.price, onTap: item.onTap, packMl };
  return { description, quote };
}

export default function CatalogDescription({ index, ru, value, onChange }: {
  index: number; ru: boolean; value: string; onChange: (value: string, quote: SmallInvoiceQuote | null) => void;
}) {
  const listId = useId();
  const t = (a: string, b: string) => ru ? a : b;
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const [search, setSearch] = useState<SearchResult | null>(null);
  const [picked, setPicked] = useState<ManualInvoiceCatalogItem | null>(null);
  const [variant, setVariant] = useState("");
  const [packMl, setPackMl] = useState<number | null>(null);
  const term = value.trim();
  const enabled = open && !picked && (term.length >= 2 || /^\d$/.test(term));
  const result = enabled && search?.term === term ? search : null;
  const items = result?.items ?? [];
  const expanded = !!items.length;
  useEffect(() => {
    if (!enabled) return;
    let current = true;
    const timer = window.setTimeout(async () => {
      try {
        const items = await searchInvoiceCatalog(term);
        if (current) setSearch({ term, items });
      } catch {
        if (current) setSearch({ term, items: [], failed: true });
      }
    }, 250);
    return () => { current = false; window.clearTimeout(timer); };
  }, [enabled, term]);

  function choose(item: ManualInvoiceCatalogItem) {
    const single = item.variations.length === 1 ? item.variations[0] : undefined;
    setPicked(item);
    setVariant(single ? String(single.id) : "");
    setOpen(false);
    setActive(-1);
    setSearch(null);
    setPackMl(null);
    const next = selection(item, single ? String(single.id) : "", null);
    onChange(next.description, next.quote);
  }

  function keys(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Escape" && open) { event.preventDefault(); setOpen(false); setActive(-1); }
    if (!expanded || event.nativeEvent.isComposing) return;
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      const direction = event.key === "ArrowDown" ? 1 : -1;
      const next = active < 0 ? (direction === 1 ? 0 : items.length - 1) : (active + direction + items.length) % items.length;
      setActive(next);
      document.getElementById(listId + "-" + next)?.scrollIntoView?.({ block: "nearest" });
    }
    if (event.key === "Enter") {
      event.preventDefault();
      if (items[active]) choose(items[active]);
    }
  }

  return <div className="relative min-w-0 space-y-1">
    <label className="block space-y-1 text-sm font-medium">
      <span>{t("Товар и объём", "Artikel und Füllmenge")} {index + 1}</span>
      <input className={field} value={value} role="combobox" aria-autocomplete="list" aria-expanded={expanded}
        aria-controls={expanded ? listId : undefined} aria-activedescendant={expanded && active >= 0 ? listId + "-" + active : undefined}
        onFocus={() => setOpen(true)} onBlur={() => { setOpen(false); setActive(-1); }}
        autoComplete="off" maxLength={100} required placeholder={t("Начни вводить название или бренд", "Name oder Marke eingeben")}
        onKeyDown={keys}
        onChange={event => {
          onChange(event.currentTarget.value, null);
          setPicked(null); setVariant(""); setPackMl(null); setOpen(true); setActive(-1); setSearch(null);
        }} />
    </label>
    {enabled && !expanded && <p role="status" className="text-xs text-neutral-600">
      {!result ? t("Ищу в каталоге…", "Suche im Katalog…") : result.failed ?
        t("Не удалось загрузить подсказки. Название можно ввести вручную.", "Vorschläge nicht verfügbar. Artikelname kann manuell eingegeben werden.") :
        t("Совпадений нет. Название можно ввести вручную.", "Keine Treffer. Artikelname kann manuell eingegeben werden.")}
    </p>}
    {expanded && <ul id={listId} role="listbox" aria-label={t("Товары из каталога", "Artikel aus dem Katalog")}
      className="absolute z-20 max-h-64 w-full overflow-auto divide-y rounded-md border bg-white shadow-sm">
      {items.map((item, i) => <li key={item.id} id={listId + "-" + i} role="option" aria-selected={i === active}
        className={"flex cursor-pointer items-center gap-2 p-2 text-sm hover:bg-neutral-100 " + (i === active ? "bg-neutral-100" : "")}
        onMouseDown={event => event.preventDefault()} onClick={() => choose(item)}>
        {item.imageUrl && <Image src={item.imageUrl} alt="" width={36} height={36} unoptimized
          className="h-9 w-9 shrink-0 rounded object-contain" onError={event => { event.currentTarget.hidden = true; }} />}
        <span className="min-w-0 break-words">{item.title} <small className="text-neutral-500">#{item.id}</small></span>
      </li>)}
    </ul>}
    {!!picked?.variations.length && <label className="block space-y-1 text-xs text-neutral-600">
      <span>{t("Вариант / объём", "Variante / Füllmenge")}</span>
      <select className={field} value={variant} required onChange={event => {
        const id = event.currentTarget.value;
        setVariant(id);
        const next = selection(picked, id, packMl);
        onChange(next.description, next.quote);
      }}>
        <option value="">{t("Выбрать", "Bitte wählen")}</option>
        {picked.variations.map(v => <option key={v.id} value={v.id}>{v.name}</option>)}
      </select>
    </label>}
    {picked?.onTap && <label className="block space-y-1 text-xs text-neutral-600">
      <span>{t("Объём одного отливанта", "Füllmenge je Abfüllung")}</span>
      <select className={field} value={packMl ?? ""} required onChange={event => {
        const size = Number(event.currentTarget.value);
        const ml = isDecantPack(size) ? size : null;
        setPackMl(ml);
        const next = selection(picked, variant, ml);
        onChange(next.description, next.quote);
      }}>
        <option value="">{t("Выбрать объём", "Füllmenge wählen")}</option>
        {volumes.map(ml => <option key={ml} value={ml}>{ml} ml</option>)}
      </select>
    </label>}
  </div>;
}
