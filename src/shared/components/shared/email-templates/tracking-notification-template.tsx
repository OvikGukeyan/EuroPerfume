import * as React from "react";
import { EditorialEmail, EmailButton, EmailHeadline, EmailLegal, emailColors, emailLogo } from "./editorial-email";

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

export const shippingLogoUrl = emailLogo;

export function ShippingStageBar({stage}: {stage: Stage}) {
  const active = stage === "delivered" ? 2 : stage === "in_transit" ? 1 : 0;
  return (
            <table role="presentation" width="100%" cellPadding="0" cellSpacing="0" style={{ tableLayout: "fixed", backgroundColor: emailColors.tile, borderRadius: 10 }}>
              <tbody><tr>{stages.map(({ title, background, foreground }, index) => {
                const complete = index <= active;
                return (
                  <td key={title} align="center" style={{ padding: "12px 3px", width: "33.33%", fontSize: 12, color: complete ? emailColors.text : emailColors.muted }}>
                    <span style={{ display: "inline-block", width: 28, height: 28, lineHeight: "28px", borderRadius: 28, fontSize: 15, fontWeight: 400, color: complete ? foreground : emailColors.muted, backgroundColor: complete ? background : emailColors.panel }}>
                      {complete ? "✓" : index + 1}
                    </span>
                    <br /><span style={{ display: "inline-block", marginTop: 6, fontWeight: 400 }}>{title}</span>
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
    <EditorialEmail footer={<EmailLegal />}>
      <ShippingStageBar stage={stage} />
      <div style={{marginTop:23}}>
        <EmailHeadline eyebrow={`Bestellung #EP-${String(orderId).padStart(6, "0")}`} title={message.title}>{message.body}</EmailHeadline>
      </div>
      <p style={{textAlign:"center",fontSize:11,letterSpacing:1.6,color:emailColors.gold,margin:"0 0 6px"}}>DHL-SENDUNGSNUMMER</p>
      <p style={{textAlign:"center",fontSize:17,fontWeight:400,overflowWrap:"anywhere",margin:"0 0 16px"}}>{trackingNumber}</p>
      <EmailButton href={trackingUrl} outline>{message.action}</EmailButton>
      {stage !== "delivered" && (
        <p style={{fontSize:14,color:emailColors.muted,margin:"14px 0 0"}}>
          <a href={trackingUrl} title="DHL-Sendungsverfolgung" style={{color:emailColors.gold}}>Zustelloptionen bei DHL prüfen</a>. Änderungen sind nur möglich, wenn DHL sie anbietet.
        </p>
      )}
      {items.length > 0 && (
        <div style={{borderTop:"1px solid "+emailColors.line,marginTop:22,paddingTop:12}}>
          <p style={{fontSize:12,color:emailColors.gold}}>ARTIKEL IHRER BESTELLUNG</p>
          <ul style={{margin:0,paddingLeft:21}}>
            {items.map((item,index)=><li key={index}>{item.name} × {item.quantity}</li>)}
          </ul>
        </div>
      )}
      <p style={{fontSize:13,lineHeight:1.5,color:emailColors.muted,margin:"24px 0 0"}}>
        Fragen zur Lieferung? Schreiben Sie an <a style={{color:emailColors.gold}} href="mailto:europerfumeshop@gmail.com">europerfumeshop@gmail.com</a>.
      </p>
    </EditorialEmail>
  );
};
