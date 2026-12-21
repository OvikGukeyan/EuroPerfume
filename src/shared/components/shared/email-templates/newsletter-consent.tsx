import React from "react";
import { EditorialEmail, EmailButton, EmailHeadline, emailColors } from "./editorial-email";

type ConsentProps = {
  locale: "de" | "ru";
  marketingCopy: string;
  confirmUrl: string;
  unsubscribeUrl: string;
  privacyUrl: string;
  impressumUrl: string;
};

export function NewsletterConsentTemplate({
  locale, marketingCopy, confirmUrl, unsubscribeUrl, privacyUrl, impressumUrl,
}: ConsentProps) {
  const ru=locale==="ru";
  const linkStyle={color:emailColors.text};
  return <EditorialEmail lang={locale} footer={<>
    <a href={unsubscribeUrl} style={linkStyle}>{ru?"Отменить подписку":"Anmeldung widerrufen"}</a>{" · "}
    <a href={privacyUrl} style={linkStyle}>{ru?"Конфиденциальность":"Datenschutz"}</a>{" · "}
    <a href={impressumUrl} style={linkStyle}>Impressum</a>
  </>}>
    <EmailHeadline title={ru?"Подтвердите подписку":"Bitte bestätige deine Anmeldung"} />
    <p>{marketingCopy}</p>
    <EmailButton href={confirmUrl}>{ru?"Открыть подтверждение подписки":"Newsletter-Anmeldung bestätigen"}</EmailButton>
    <p>{ru?"Ссылка действует 48 часов. Подписка активируется только после подтверждения на открывшейся странице. Если вы не запрашивали подписку, проигнорируйте письмо.":"Der Link ist 48 Stunden gültig. Die Anmeldung wird erst nach deiner Bestätigung auf der geöffneten Seite aktiviert. Wenn du diese Anmeldung nicht angefordert hast, ignoriere diese E-Mail."}</p>
  </EditorialEmail>;
}

type RewardProps = {
  code: string;
  expires: string;
  accountUrl: string;
  unsubscribeUrl: string;
  impressumUrl: string;
  privacyUrl: string;
};

export function LegacyNewsletterRewardTemplate({
  code, expires, accountUrl, unsubscribeUrl, impressumUrl, privacyUrl,
}: RewardProps) {
  const linkStyle={color:emailColors.text};
  return <EditorialEmail footer={<>
    <a href={unsubscribeUrl} style={linkStyle}>Newsletter abbestellen</a>{" · "}
    <a href={impressumUrl} style={linkStyle}>Impressum</a>{" · "}
    <a href={privacyUrl} style={linkStyle}>Datenschutz</a>
  </>}>
    <EmailHeadline title="Dein persönlicher 15 %-Gutschein" />
    <p>Vielen Dank für deine bestätigte Newsletter-Anmeldung. Hier ist dein einmalig einlösbarer Gutschein:</p>
    <p style={{fontSize:25,fontWeight:700,letterSpacing:2,textAlign:"center",overflowWrap:"anywhere"}}>{code}</p>
    <p>15 % Rabatt auf eine Bestellung, gültig bis {expires}. Ausgenommen sind Sale, Tagesangebote, Artikel aus Geschenkaktionen und Versandkosten. Nicht mit WELCOME10 oder anderen Gutscheinen kombinierbar.</p>
    <p>Dein Gutschein bleibt bis zum Ablauf gültig, auch wenn du den Newsletter abbestellst.</p>
    <EmailButton href={accountUrl}>Zum Kundenkonto</EmailButton>
  </EditorialEmail>;
}
