import React from "react";
import {PALLAS_NEWSLETTER_BASE as base} from "@/src/shared/lib/pallas-promo-newsletter";
import {EditorialEmail, EmailButton, EmailHeadline, emailColors} from "./editorial-email";

// Same published product image as the approved mock-up, no inline data URIs in outbound mail.
const bottle = "https://thgjecpmxhqwfoknvjiu.supabase.co/storage/v1/object/public/images/0-ARGOSPALLASATHENEPERFUMEBOTTLEFRONTVIEW100ML_720x-510x510.webp--2025-07-25T21:10:52.729Z";
const divider = {border:0,borderTop:"1px solid "+emailColors.line,margin:"24px 0"};
const terms = {fontSize:15,color:emailColors.muted};

export function PallasPromoNewsletter({unsubscribeUrl}:{unsubscribeUrl:string}) {
  const links={color:emailColors.text};
  return <EditorialEmail lang="ru" footer={<>
    Вы получили это письмо, потому что подтвердили подписку. / Diese E-Mail erhältst du nach bestätigter Newsletter-Anmeldung.<br/>
    <a style={links} href={unsubscribeUrl}>Отписаться / Newsletter abbestellen</a>
    {" · "}<a style={links} href={base+"/de/data-protection"}>Datenschutz</a>
    {" · "}<a style={links} href={base+"/de/impressum"}>Impressum</a>
  </>}>
        <EmailHeadline title="Argos Pallas Athene" />
    {/* Email clients cannot resolve a Next.js-optimized image component. */}
    {/* eslint-disable-next-line @next/next/no-img-element */}
    <img alt="Argos Pallas Athene" src={bottle} width={220} style={{display:"block",maxWidth:"100%",height:"auto",margin:"0 auto"}}/>
    <p style={{textAlign:"center",color:emailColors.muted,fontSize:14}}>Подарок: отливант 5 мл · Gratiszugabe: 5 ml Duftabfüllung</p>
    <hr style={divider}/>
    <h2 style={{fontSize:25}}>5 мл в подарок к заказу от 100 €</h2>
    <p style={{fontSize:17,lineHeight:1.52}}>Первые 10 покупателей получат отливант Argos Pallas Athene 5 мл. Подарок появится в корзине при выполнении условий и закрепится при оформлении заказа, пока подарки есть. Один подарок на покупателя.</p>
    <p style={terms}>100 € за товары после скидок и баллов, без доставки.</p>
    <EmailButton href={base+"/ru"}>Перейти в магазин →</EmailButton>
    <hr style={divider}/>
    <div lang="de">
      <h2 style={{fontSize:25}}>5 ml gratis ab 100 € Warenwert</h2>
      <p style={{fontSize:17,lineHeight:1.52}}>Die ersten 10 Kundinnen und Kunden erhalten eine 5-ml-Duftabfüllung von Argos Pallas Athene. Sobald die Bedingungen erfüllt sind, erscheint die Zugabe im Warenkorb. Sie wird erst beim Abschluss der Bestellung reserviert, solange der Vorrat reicht. Ein Geschenk pro Person.</p>
      <p style={terms}>100 € Warenwert nach Rabatten und Punkten, ohne Versand.</p>
      <EmailButton href={base+"/de"}>Zum Shop →</EmailButton>
    </div>
  </EditorialEmail>;
}
