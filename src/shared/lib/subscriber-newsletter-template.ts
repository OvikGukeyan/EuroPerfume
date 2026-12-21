import { editorialCta, renderEditorialMail } from "./editorial-email";

export const SUBSCRIBER_CAMPAIGN_ID="e189e2b9-45af-4944-afe8-aa4af7469026";
export const SUBSCRIBER_SUBJECT="Nur für Newsletter-Abonnenten: 10 % ab 80 €";
export const SUBSCRIBER_ORIGIN="https://euro-perfume-inky.vercel.app";
const bodyTemplate=`<span style="display:none;max-height:0;overflow:hidden">Dein persönlicher Code für nicht reduzierte Düfte.</span>

<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tbody><tr><td style="text-align:center;padding:20px 10px 24px"><div style="font-size:12px;text-transform:uppercase;letter-spacing:2px">Exklusiv im Newsletter</div><h1 style="font-size:30px;font-weight:400;margin:10px 0">Düfte entdecken</h1><p>10 % ab 80 € · ohne Sale</p></td></tr><tr><td><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="table-layout:fixed;text-align:center;margin-bottom:24px"><tbody><tr><td style="width:33%;vertical-align:top;padding:4px"><a style="display:block;color:#fff;text-decoration:none;font-size:12px;line-height:1.35;overflow-wrap:anywhere" href="https://euro-perfume-inky.vercel.app/de/product/710"><img width="154" style="display:block;width:100%;max-width:154px;height:auto;margin:0 auto 8px;background:#fff" src="https://euro-perfume-inky.vercel.app/newsletter/dec-2026/atkinsons-shine-despite-everything.webp" alt="Atkinsons Shine Despite Everything"><span style="display:block;font-size:11px;margin-bottom:4px">−10 %</span><b style="display:block">Atkinsons</b><span class="name">Shine Despite Everything</span></a></td><td style="width:33%;vertical-align:top;padding:4px"><a style="display:block;color:#fff;text-decoration:none;font-size:12px;line-height:1.35;overflow-wrap:anywhere" href="https://euro-perfume-inky.vercel.app/de/product/709"><img width="154" style="display:block;width:100%;max-width:154px;height:auto;margin:0 auto 8px;background:#fff" src="https://euro-perfume-inky.vercel.app/newsletter/dec-2026/dries-van-noten-fleur-du-mal-alpha.webp" alt="Dries Van Noten Fleur du Mal"><span style="display:block;font-size:11px;margin-bottom:4px">−10 %</span><b style="display:block">Dries Van Noten</b><span class="name">Fleur du Mal</span></a></td><td style="width:33%;vertical-align:top;padding:4px"><a style="display:block;color:#fff;text-decoration:none;font-size:12px;line-height:1.35;overflow-wrap:anywhere" href="https://euro-perfume-inky.vercel.app/de/product/588"><img width="154" style="display:block;width:100%;max-width:154px;height:auto;margin:0 auto 8px;background:#fff" src="https://euro-perfume-inky.vercel.app/newsletter/dec-2026/hedonistic.webp" alt="Clive Christian Jump Up and Kiss Me Hedonistic"><span style="display:block;font-size:11px;margin-bottom:4px">−10 %</span><b style="display:block">Clive Christian</b><span class="name">Jump Up and Kiss Me Hedonistic</span></a></td></tr></tbody></table></td></tr></tbody></table>
${editorialCta({href: SUBSCRIBER_ORIGIN + '/de',label:'Zum Shop'})}
<section style="font-size:15px;line-height:1.55;margin-top:24px"><p>Hallo,</p><p>als Dankeschön für dein Newsletter-Abo bekommst du 10 % auf nicht reduzierte Düfte ab 80 € Warenwert.</p><p>Melde dich mit der E-Mail-Adresse an, mit der du den Newsletter abonniert hast, und gib deinen persönlichen Code an der Kasse ein:</p>
<div style="border:1px solid #67686b;padding:12px;text-align:center;font-weight:700;letter-spacing:1px;overflow-wrap:anywhere">__PERSONAL_CODE__</div>

<p style="font-size:13px;line-height:1.5;color:#dedede">Gültig vom 09.12.2026 bis zum 11.12.2026, 23:59 Uhr (MEZ). Einmal pro Abonnent einlösbar, nicht übertragbar. Nur nicht reduzierte Düfte zählen zum Mindestwarenwert von 80 €. Versandkosten zählen nicht. Ausgenommen sind Sale-Artikel und andere Aktionsprodukte. Nicht kombinierbar mit anderen Gutscheincodes oder Bonuspunkten.</p>
<p>Viel Freude beim Entdecken!<br>Dein EURO PERFUME Team</p></section>
`;
const footerTemplate=`<footer style="font-size:13px;line-height:1.6">Du erhältst diese E-Mail, weil du den EURO PERFUME Newsletter abonniert hast.<div class="subfoot"><a style="color:inherit" href="__UNSUB_URL__">Newsletter abbestellen</a> · <a style="color:inherit" href="https://euro-perfume-inky.vercel.app/de/data-protection">Datenschutz</a> · <a style="color:inherit" href="https://euro-perfume-inky.vercel.app/de/impressum">Impressum</a></div></footer>
`;
export function renderSubscriberNewsletter(code:string,token:string){
 if(!/^EPDEC10-[A-F0-9]{20}$/.test(code)||!(/^[A-Za-z0-9_-]+$/).test(token))throw new Error("INVALID_TEMPLATE_INPUT");
 return renderEditorialMail({
  lang:"de", subject:SUBSCRIBER_SUBJECT, homeUrl:SUBSCRIBER_ORIGIN+"/de",
  bodyHtml:bodyTemplate.replace("__PERSONAL_CODE__",code),
  footerHtml:footerTemplate.replace("__UNSUB_URL__",SUBSCRIBER_ORIGIN+"/de/newsletter/leave?token="+encodeURIComponent(token)),
 });
}
