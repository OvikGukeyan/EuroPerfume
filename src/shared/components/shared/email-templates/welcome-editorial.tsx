import React from "react";
import { EditorialEmail, EmailButton, EmailHeadline, EmailLegal, EmailPick, EmailPicks, emailColors, emailStoreUrl } from "./editorial-email";

// Editorial only. Changing these cards does not change the discount or its eligible products.
export const welcomePicks: readonly EmailPick[] = [
  {id:356,title:"Petit Matin",alt:"Petit Matin von Maison Francis Kurkdjian",image:"https://thgjecpmxhqwfoknvjiu.supabase.co/storage/v1/object/public/images/0-petit.webp--2025-08-10T17:30:23.584Z"},
  {id:251,title:"Secret Parfum Box",alt:"EURO PERFUME Secret Parfum Box",image:`${emailStoreUrl}/assets/products/secret-parfum-box-8x2.webp`},
];

export function WelcomeEditorial({ code, expiry, unsubscribeUrl, locale = "de", picks = welcomePicks }: {
  code:string; expiry:Date; unsubscribeUrl:string; locale?:"de"|"ru"; picks?:readonly EmailPick[];
}) {
  const ru=locale==="ru";
  return <EditorialEmail lang={locale} hero={{src:`${emailStoreUrl}/newsletter/dec-2026/duftwelten.jpg`,alt:ru?"Мир ароматов EURO PERFUME":"Duftwelten von EURO PERFUME"}}
      footer={<>{ru?"Это письмо отправлено после подтверждения согласия на рассылку.":"Diese Nachricht erhältst du nach bestätigter Newsletter-Einwilligung."}<br /><EmailLegal locale={locale} unsubscribeUrl={unsubscribeUrl} /></>}>
      <EmailHeadline eyebrow={ru?"Добро пожаловать":"Willkommen"} title={ru?"Добро пожаловать в EURO PERFUME.":"Willkommen bei EURO PERFUME."}>
        {ru?"Ваш email подтверждён. Получите скидку 10 % на первую покупку.":"Deine E-Mail-Adresse ist bestätigt. Sichere dir 10 % Rabatt auf deine erste Bestellung."}
      </EmailHeadline>
      <div style={{maxWidth:340,margin:"0 auto 15px",padding:"12px 4px",textAlign:"center",borderTop:"1px solid "+emailColors.line,borderBottom:"1px solid "+emailColors.line}}>
        <div style={{fontSize:11,color:emailColors.gold,letterSpacing:"1.3px"}}>{ru?"ПРОМОКОД":"DEIN GUTSCHEINCODE"}</div>
        <div style={{fontSize:22,fontWeight:400,letterSpacing:"1.5px"}}>{code}</div>
      </div>
      <p style={{textAlign:"center",color:emailColors.muted,fontSize:13}}>
        {ru?"Одноразовый код. Не действует на товары со скидкой, «Товар дня», предложения с подарком и доставку.":"Einmalig einlösbar. Gilt nicht für reduzierte Artikel, Tagesangebote, Artikel mit Aktionsgeschenk oder Versandkosten."}
        <br />{ru?"Действует до: ":"Gültig bis: "}{expiry.toLocaleDateString(ru?"ru-RU":"de-DE",{timeZone:"Europe/Berlin"})}
      </p>
      <EmailButton href={`${emailStoreUrl}/${locale}/profile`}>{ru?"Открыть личный кабинет":"Zum Kundenkonto"}</EmailButton>
      <EmailPicks picks={picks} locale={locale} />
    </EditorialEmail>;
}
