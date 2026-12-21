import {formatMoney} from "@/src/shared/lib/money";
import * as React from "react";
import { EditorialEmail, EmailButton, EmailHeadline } from "./editorial-email";
interface Props {orderId:number;totalAmount:number;paymentUrl:string}
export const PayOrderTemplate:React.FC<Props>=({orderId,totalAmount,paymentUrl})=>(
 <EditorialEmail>
  <EmailHeadline title={`Zahlung zu Bestellung #${orderId}`} />
  <p>Für deine Bestellung ist ein Betrag von <strong>{formatMoney(totalAmount)} €</strong> offen.</p>
  <EmailButton href={paymentUrl}>Zur sicheren Zahlung</EmailButton>
  <p>Falls du Fragen zur Bestellung hast, antworte einfach auf diese E-Mail.</p>
 </EditorialEmail>
);
