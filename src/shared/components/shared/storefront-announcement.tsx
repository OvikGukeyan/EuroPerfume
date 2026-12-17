"use client";

import { useState, type ReactNode } from "react";
import { Pause, Play } from "lucide-react";
import { SHOP_SETTINGS } from "@/src/config/shop";

export function StorefrontAnnouncement({ isGerman, children }: { isGerman: boolean; children: ReactNode }) {
  const [paused, setPaused] = useState(false);
  const amount = SHOP_SETTINGS.FREE_DELIVERY_AMOUNT;
  const messages = isGerman
    ? ["100% originale Düfte", `Kostenlose Lieferung innerhalb Deutschlands ab ${amount} €`]
    : ["100% оригинальные ароматы", `Бесплатная доставка по Германии от ${amount} €`];

  return (
    <div className="storefront-announcement">
      <p className="sr-only">{messages.join(". ")}</p>
      <div className="storefront-announcement-window" aria-hidden="true">
        <div className="storefront-announcement-track" data-paused={paused}>
          {[0, 1].map(group => (
            <div className="storefront-announcement-group" key={group}>
              {messages.map(message => <span key={message}>{message}</span>)}
              {messages.map(message => <span className="storefront-announcement-repeat" key={`repeat-${message}`}>{message}</span>)}
            </div>
          ))}
        </div>
      </div>
      <button type="button" className="storefront-announcement-toggle" onClick={() => setPaused(!paused)}
        aria-label={paused ? (isGerman ? "Laufschrift starten" : "Запустить бегущую строку") : (isGerman ? "Laufschrift pausieren" : "Приостановить бегущую строку")}>
        {paused ? <Play size={12} aria-hidden="true" /> : <Pause size={12} aria-hidden="true" />}
      </button>
      {children}
    </div>
  );
}
