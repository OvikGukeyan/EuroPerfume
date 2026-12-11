import * as React from "react";

type Stage = "prepared" | "in_transit" | "delivered";

interface Props {
  orderId: number;
  trackingNumber: string;
  // Callers must only set a later stage after a confirmed carrier event.
  stage?: Stage;
  items?: readonly { name: string; quantity: number }[];
}

const copy = {
  prepared: {
    title: "Ihre Versandinformationen",
    body: "Ihre Bestellung wurde für den Versand vorbereitet. DHL hat die Sendung möglicherweise noch nicht übernommen.",
    action: "Sendung bei DHL verfolgen",
  },
  in_transit: {
    title: "Ihre Bestellung ist unterwegs.",
    body: "DHL hat Ihre Sendung übernommen. Den aktuellen Status sehen Sie direkt bei DHL.",
    action: "Sendung bei DHL verfolgen",
  },
  delivered: {
    title: "DHL meldet: Ihre Sendung wurde zugestellt.",
    body: "DHL hat die Zustellung bestätigt. Sie haben das Paket nicht erhalten? Kontaktieren Sie uns bitte über die E-Mail-Adresse unten.",
    action: "Sendungsverlauf bei DHL ansehen",
  },
} as const;

const stages = [
  { title: "Bestätigt", background: "#FFF0BB", foreground: "#533F0B" },
  { title: "Versandt", background: "#FFE28A", foreground: "#533F0B" },
  { title: "Zugestellt", background: "#DCF3DE", foreground: "#1C6935" },
] as const;

export const shippingLogoUrl = "https://euro-perfume-inky.vercel.app/assets/logo.png";

export function ShippingStageBar({stage}: {stage: Stage}) {
  const active = stage === "delivered" ? 2 : stage === "in_transit" ? 1 : 0;
  return (
            <table role="presentation" width="100%" cellPadding="0" cellSpacing="0" style={{ tableLayout: "fixed", backgroundColor: "#fff9e8", borderRadius: 10 }}>
              <tbody><tr>{stages.map(({ title, background, foreground }, index) => {
                const complete = index <= active;
                return (
                  <td key={title} align="center" style={{ padding: "12px 3px", width: "33.33%", fontSize: 12, color: complete ? foreground : "#565a55" }}>
                    <span style={{ display: "inline-block", width: 28, height: 28, lineHeight: "28px", borderRadius: 28, fontSize: 15, fontWeight: 700, backgroundColor: complete ? background : "#eeece5" }}>
                      {complete ? "✓" : index + 1}
                    </span>
                    <br /><span style={{ display: "inline-block", marginTop: 6, fontWeight: complete ? 700 : 400 }}>{title}</span>
                  </td>
                );
              })}</tr></tbody>
            </table>
  );
}

export const TrackingNotificationTemplate = ({
  orderId, trackingNumber, stage = "prepared", items = [],
}: Props) => {
  const message = copy[stage];
  const trackingUrl = `https://www.dhl.de/de/privatkunden/dhl-sendungsverfolgung.html?piececode=${encodeURIComponent(trackingNumber)}`;
  return (
    <div style={{ backgroundColor: "#f5f5f4", padding: "20px 8px", fontFamily: "Arial, Helvetica, sans-serif", color: "#171919" }}>
      <table role="presentation" width="100%" cellPadding="0" cellSpacing="0" style={{ maxWidth: 620, backgroundColor: "#ffffff", margin: "0 auto", border: "1px solid #e5e5e1", borderRadius: 16 }}>
        <tbody>
          <tr><td style={{ padding: "28px 20px" }}>
            <img src={shippingLogoUrl} alt="EURO PERFUME" width="224" style={{ display: "block", maxWidth: "100%", height: "auto" }} />
            <p style={{ fontSize: 13, fontWeight: 700, color: "#545954", margin: "16px 0 20px" }}>
              Bestellung #EP-{String(orderId).padStart(6, "0")}
            </p>
            <ShippingStageBar stage={stage} />
            <h1 style={{ fontSize: 27, lineHeight: 1.2, margin: "24px 0 12px" }}>{message.title}</h1>
            <p style={{ fontSize: 16, lineHeight: 1.55, color: "#454c45", margin: "0 0 24px" }}>{message.body}</p>
            <p style={{ fontSize: 12, letterSpacing: 0.6, fontWeight: 700, color: "#545954", marginBottom: 6 }}>DHL-SENDUNGSNUMMER</p>
            <p style={{ fontSize: 20, fontWeight: 700, overflowWrap: "anywhere", margin: "0 0 16px" }}>{trackingNumber}</p>
            <table role="presentation" width="100%" cellPadding="0" cellSpacing="0">
              <tbody><tr><td align="center" style={{ backgroundColor: "#FFE28A", borderRadius: 8 }}>
                <a href={trackingUrl} target="_blank" rel="noopener noreferrer" title="DHL-Sendungsverfolgung" style={{ color: "#282212", display: "block", padding: "15px 8px", fontSize: 16, fontWeight: 700, textDecoration: "none" }}>{message.action}</a>
              </td></tr></tbody>
            </table>
            {stage !== "delivered" && (
              <p style={{ fontSize: 14, lineHeight: 1.45, color: "#454c45", margin: "14px 0 0" }}>
                <a href={trackingUrl} target="_blank" rel="noopener noreferrer" style={{ color: "#272820" }}>Zustelloptionen bei DHL prüfen</a>. Änderungen sind nur möglich, wenn DHL sie anbietet.
              </p>
            )}
            {items.length > 0 && (
              <div style={{ borderTop: "1px solid #e5e5e1", marginTop: 22, paddingTop: 12 }}>
                <p style={{ fontSize: 13, fontWeight: 700, color: "#545954" }}>ARTIKEL IHRER BESTELLUNG</p>
                <ul style={{ margin: 0, paddingLeft: 21, lineHeight: 1.55 }}>
                  {items.map((item, index) => <li key={index}>{item.name} × {item.quantity}</li>)}
                </ul>
              </div>
            )}
            <p style={{ fontSize: 13, lineHeight: 1.5, color: "#545954", margin: "24px 0 0" }}>
              Fragen zur Lieferung? Schreiben Sie an <a style={{ color: "#272820" }} href="mailto:europerfumeshop@gmail.com">europerfumeshop@gmail.com</a>.
            </p>
          </td></tr>
        </tbody>
      </table>
    </div>
  );
};
