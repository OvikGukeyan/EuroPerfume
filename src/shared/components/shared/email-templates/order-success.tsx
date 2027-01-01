import { catalogRoundingActive, isExactTenPercent } from "@/src/shared/lib/day-offer";
import { formatPackQuantity } from "@/src/shared/lib/decant-pack";
import { calcCartItemTotalPrice } from "@/src/shared/lib";
import { CartItemDTO } from "@/src/shared/services/dto/cart.dto";
import { PricingSnapshot, splitGross } from "@/src/shared/lib/tax";

import * as React from "react";
import { ShippingStageBar } from "./tracking-notification-template";
import { EditorialEmail, EmailHeadline, EmailLegal, emailColors } from "./editorial-email";

interface Props {
  orderId: number;
  orderDate: string;
  total: number;
  items: CartItemDTO[];
  pricing?: PricingSnapshot;
  aromaBox?: string;
  campaignGifts?: string[];
}

export const OrderSuccessTemplate: React.FC<Props> = ({
  orderId,
  orderDate,
  total,
  items,
  pricing,
  aromaBox,
  campaignGifts = [],
}) => (
  <EditorialEmail footer={<EmailLegal />}>
    <ShippingStageBar stage="prepared" />
    <EmailHeadline eyebrow={`Bestellung #EP-${orderId.toString().padStart(6,"0")}`} title="Vielen Dank für deine Bestellung.">
      Hier findest du deine Bestellübersicht. Wir melden uns, sobald deine Bestellung für den Versand bereit ist.
    </EmailHeadline>

    <h2>Bestelldetails:</h2>
    <ul>
      <li>
        Bestellnummer:{" "}
        <strong>#EP-{orderId.toString().padStart(6, "0")}</strong>
      </li>
      <li>
        Datum: <strong>{orderDate}</strong>
      </li>
      {pricing && <>
        <li>Warenwert: <strong>{(pricing.subtotalGrossCents / 100).toFixed(2)} €</strong></li>
        {pricing.discountGrossCents > 0 && <li>Rabatt: <strong>−{(pricing.discountGrossCents / 100).toFixed(2)} €</strong></li>}
        {(pricing.loyaltyDiscountCents??0)>0&&<li>EURO PERFUME CLUB Punkte (bis zur Rechnung reserviert): <strong>−{((pricing.loyaltyDiscountCents??0)/100).toFixed(2)} €</strong></li>}
        <li>Versandkosten: <strong>{(pricing.shippingGrossCents / 100).toFixed(2)} €</strong></li>
      </>}
      <li>
        Gesamtbetrag inkl. Versand: <strong>€{total.toFixed(2)}</strong>
      </li>
    </ul>

    {pricing && <p>{pricing.policy.mode === "exempt" ? "Umsatzsteuer wird gemäß §19 UStG nicht ausgewiesen." : pricing.policy.mode === "vat" ? `Darin enthaltene MwSt. 19%: ${(splitGross(pricing.totalGrossCents, pricing.policy.rateBasisPoints ?? 1900).vatCents / 100).toFixed(2)} €.` : "Die anwendbare Umsatzsteuer wird bei der Bestätigung Ihrer Bestellung ausgewiesen."}</p>}
    <p>
      Wir melden uns bei dir, um die Details zu bestätigen. Du erhältst eine
      Nachricht, sobald das Paket an den
      Versanddienstleister übergeben wurde.
    </p>

    <p>
      <strong>Wie geht es weiter?</strong>
      <br />
      • Wir verpacken Ihre Bestellung sorgfältig
      <br />
      • Du erhältst eine E-Mail mit der Sendungsnummer
      <br />• Die Lieferung dauert je nach Region 2–7 Werktage
    </p>

    <p>
      Wenn du Fragen hast, antworte einfach auf diese E-Mail oder schreib uns an:
      <br />
      <a href="mailto:europerfumeshop@gmail.com" style={{color:emailColors.text}}>europerfumeshop@gmail.com</a>
    </p>

    <p>
      Du kannst uns auch über den beim Bestellvorgang angegebenen Messenger erreichen.
    </p>

    <hr style={{border:0,borderTop:"1px solid "+emailColors.line,margin:"24px 0"}} />

    {aromaBox && <section><h3>Aroma Box · 8 × 2 ml</h3><p style={{ whiteSpace: "pre-line" }}>{aromaBox}</p></section>}
    {campaignGifts.length > 0 && <section><h3>Aktion · Gratisgeschenke</h3><ul>{campaignGifts.map((gift,index)=><li key={index}>{gift}</li>)}</ul></section>}
    <h3>Bestellübersicht:</h3>
    <ul>
      {pricing ? pricing.lines.map((line, index) => <li key={index}>{line.title}{line.dayOfferPercent ? (catalogRoundingActive(Date.parse(pricing.capturedAt)) && !isExactTenPercent((line.regularGrossCents ?? 0)/100,line.grossCents/100) ? " · Tagesangebot" : " · Tagesangebot −10%") : ""} · {formatPackQuantity(line.quantity, line.onTap, line.packMl)} = <strong>{(line.grossCents / 100).toFixed(2)} €</strong></li>) : items.map((item) => (
        <li key={item.id}>
          {item.product.name} | {item.variation?.name} × {item.quantity} ={" "}
          <strong>
            {calcCartItemTotalPrice(
              item.product.price,
              item.quantity,
              Boolean(item.product.productGroup?.onTap),
              item.product.discountPrice || undefined, {id:item.productId}
            )}{" "}
            €
          </strong>
        </li>
      ))}
    </ul>

    <p style={{ marginTop: "2rem" }}>
      Mit Liebe zu Düften,
      <br />
      Dein EURO PERFUME Team
      <br />
      <a href="https://euro-perfume-inky.vercel.app/de" target="_blank" rel="noopener noreferrer" style={{color:emailColors.text}}>
        euro-perfume-inky.vercel.app
      </a>
    </p>
  </EditorialEmail>
);
