"use client";
import { useState } from "react";
import { assistantCartSelection } from "@/src/shared/lib/assistant-cart";
import type { Card, Format, Language } from "@/src/shared/lib/store-assistant";
import { useCartStore } from "@/src/shared/store/cart";

export function AssistantCartFormats({ card, language, live, openCart }: {
  card: Card;
  language: Language;
  live: boolean;
  openCart: () => void;
}) {
  const ru = language === "ru";
  const cartLoading = useCartStore(state => state.loading);
  const items = useCartStore(state => state.items);
  const [pending, setPending] = useState<number | null>(null);
  const [notice, setNotice] = useState("");
  const price = new Intl.NumberFormat(ru ? "ru-RU" : "de-DE", { style: "currency", currency: "EUR" });
  const targets = card.formats.map(assistantCartSelection);
  const requestNote = live && card.formats.some((f, index) => targets[index] && f.physicalStock !== true);
  const inCart = (format: Format, index: number) => items.some(item =>
    item.productId === targets[index]?.productId &&
    (format.kind === "decant" ? item.packMl === format.ml && !item.aromaBox : item.packMl == null)
  );

  async function add(format: Format, index: number) {
    const target = targets[index];
    const cart = useCartStore.getState();
    if (!live || !target || cart.loading || pending !== null) return;
    setPending(index);
    setNotice("");
    try {
      await cart.addCartItem(target);
      setNotice(ru ? `Добавлено: ${format.ml} мл.` : `Hinzugefügt: ${format.ml} ml.`);
    } catch {
      setNotice(ru ? "Не удалось добавить этот вариант. Проверьте карточку товара или повторите." :
        "Diese Variante konnte nicht hinzugefügt werden. Bitte Produktseite prüfen oder erneut versuchen.");
    } finally { setPending(null); }
  }

  return <>
    <ul className={live ? "ep-format-list ep-format-buy" : "ep-format-list"}>
      {card.formats.map((format,index) => {
        const name = format.kind === "decant" ? (ru ? "Отливант" : "Abfüllung") : (ru ? "Флакон" : "Flakon");
        const size = `${format.ml} ${ru ? "мл" : "ml"}`;
        const added = live && inCart(format,index);
        const label = added ? (ru ? "Добавить ещё" : "Noch eins hinzufügen") :
          (ru ? "Добавить в корзину" : "In den Warenkorb");
        return <li key={`${format.kind}-${format.ml}-${format.purchaseProductId ?? index}`}>
          <span>{name} · {size} · <strong>{price.format(format.cents / 100)}</strong>
            {!live && format.physicalStock !== undefined && <small> · {format.physicalStock
              ? (ru ? "в наличии" : "auf Lager")
              : (ru ? "остаток не подтверждён" : "Bestand nicht bestätigt")}</small>}
          </span>
          {live && targets[index] && <button type="button" className="ep-format-add"
            disabled={cartLoading || pending !== null}
            aria-label={`${label}: ${card.name}, ${name}, ${size}`}
            onClick={()=>void add(format,index)}>
            {pending === index ? (ru ? "Добавляю…" : "Wird hinzugefügt…") : label}
          </button>}
        </li>;
      })}
    </ul>
    {requestNote && <p className="ep-format-note">{ru
      ? "Наличие уточним после оформления заявки."
      : "Den Bestand bestätigen wir nach Eingang Ihrer Anfrage."}</p>}
    {live && <div className="ep-format-cart-status" role="status">{notice}</div>}
    {live && card.formats.some(inCart) && <button type="button" className="ep-text-button ep-format-open-cart" onClick={openCart}>
      {ru ? "Открыть корзину" : "Warenkorb öffnen"}
    </button>}
  </>;
}
