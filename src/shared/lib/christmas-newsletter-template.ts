import { editorialCta, escapeEditorialMail, renderEditorialMail } from "./editorial-email";

export const CHRISTMAS_CAMPAIGN_ID = "c50ac5a5-397a-4dde-9f2c-35e5bfc724aa";
export const CHRISTMAS_CAMPAIGN_NAME = "EURO PERFUME · Weihnachten 2026 · 11 %";
export const CHRISTMAS_APPROVED_AT = "2026-12-26T12:51:16Z";
export const CHRISTMAS_MAX_RECIPIENTS = 19;
export const CHRISTMAS_ORIGIN = "https://euro-perfume-inky.vercel.app";
export const CHRISTMAS_SUBJECT = "Frohe Weihnachten! 11 % nur für dich";
export const CHRISTMAS_TERMS = "Einmal pro Abonnent einlösbar, nicht übertragbar. Kein zusätzlicher Mindestwarenwert für den Gutschein; es gilt der reguläre Mindestbestellwert von 20 €. Gilt nur für teilnahmeberechtigte, nicht reduzierte Duftabfüllungen; nicht für volle Flakons, Sets oder andere Aktionsprodukte. Nicht mit Gutscheinen, Geschenkaktionen oder Bonuspunkten kombinierbar.";

// Real first names only: do not infer from usernames, emails or pseudonymous IDs.
export function christmasFirstName(fullName?: string | null): string | null {
  const clean = fullName?.trim();
  if (!clean || clean.length > 120 || /[@<>\d]/u.test(clean)) return null;
  const first = clean.split(/\s+/u)[0];
  if (!/^[\p{L}\p{M}][\p{L}\p{M}'’\-]{1,39}$/u.test(first)) return null;
  if (/^(admin|user|kunde|kundin|customer|guest|test|unknown|no|newsletter|anonym|гость|клиент)$/iu.test(first)) return null;
  return first;
}
export function christmasSubject(fullName?: string | null): string {
  const first = christmasFirstName(fullName);
  return first ? `Frohe Weihnachten, ${first}! 11 % nur für dich` : CHRISTMAS_SUBJECT;
}

export function renderChristmasNewsletter(code: string, token: string, fullName?: string | null) {
  if (!/^EPXMAS11-[A-F0-9]{20}$/.test(code) || !/^[A-Za-z0-9_-]+$/.test(token)) throw new Error("INVALID_TEMPLATE_INPUT");
  const first = christmasFirstName(fullName);
  const greeting = first ? `Frohe Weihnachten, ${escapeEditorialMail(first)}!` : "Frohe Weihnachten!";
  const homeUrl = CHRISTMAS_ORIGIN + "/de";
  const terms = escapeEditorialMail(CHRISTMAS_TERMS);
  const footerHtml = `<div style="font-size:11px;line-height:1.55;color:#c5c5c5;padding-bottom:24px">${terms}</div>
  <div style="background-color:#fff;background-image:linear-gradient(#fff,#fff);padding:17px 7px;color:#151515;font-size:12px">
  <a style="color:#151515!important;text-decoration:none" href="${homeUrl}">Parfum</a> &nbsp;·&nbsp;
  <a style="color:#151515!important;text-decoration:none" href="${homeUrl}/impressum">Impressum</a> &nbsp;·&nbsp;
  <a style="color:#151515!important;text-decoration:none" href="${homeUrl}/data-protection">Datenschutz</a></div>
  <p style="margin:22px 0 0;color:#ddd">Du erhältst diese E-Mail, weil du den EURO PERFUME Newsletter abonniert hast.</p>
  <a style="color:#fff;text-decoration:underline" href="${homeUrl}/newsletter/leave?token=${encodeURIComponent(token)}">Newsletter abbestellen</a>
  <p style="margin:12px 0 0;color:#bcbcbc">© EURO PERFUME</p>`;
  const bodyHtml = `<span style="display:none;max-height:0;overflow:hidden">Dein persönliches Weihnachtsgeschenk: 11 % auf teilnahmeberechtigte Düfte bis 31.12.2026.</span>
  <p style="margin:0 0 11px;color:#d2d2d2;font-size:11px;line-height:1.5;letter-spacing:1.5px">EXKLUSIV FÜR UNSERE NEWSLETTER-ABONNENTEN</p>
  <h1 class="ep-mail-title" style="margin:0 0 8px;color:#f7f7f7;font-size:31px;font-weight:400;line-height:1.17">Ein Duft für die schönsten Momente.</h1>
  <div style="font-size:68px;line-height:1.1;letter-spacing:-2px;font-weight:400;color:#fff;margin:3px 0">11 %</div>
  <p style="font-size:15px;margin:0 0 24px;color:#f7f7f7">Dein persönliches Weihnachtsgeschenk</p>
  <div style="border-top:1px solid #494a4d;margin-bottom:24px"></div>
  <p style="font-size:18px;color:#fff;font-weight:500;margin:0 0 12px">${greeting}</p>
  <p style="margin:0 0 15px;color:#dedede">Danke, dass du Teil der EURO PERFUME Community bist. Gönn dir zwischen Weihnachten und Neujahr einen Duft, der dich glücklich macht. Als Dankeschön für dein Newsletter-Abo schenken wir dir 11 % auf nicht reduzierte Duftabfüllungen.</p>
  <p style="font-size:13px;margin:0 0 18px;color:#dedede">Melde dich mit deiner Newsletter-E-Mail-Adresse an und gib den Code im Warenkorb ein.</p>
  <div style="padding:16px 8px;border:1px solid #78797e;background-color:#292b2e"><div style="font-size:10px;letter-spacing:1.5px;color:#d3d3d3">DEIN PERSÖNLICHER CODE</div><div style="font-size:16px;letter-spacing:.3px;color:#fff;font-weight:500;margin:8px 0;overflow-wrap:anywhere;word-break:break-word">${code}</div></div>
  <div style="margin:22px 0 13px">${editorialCta({href:homeUrl,label:"Düfte entdecken"})}</div>
  <p style="font-size:13px;margin:0 0 24px;color:#e8e8e8">Bis 31.12.2026 · 23:59 Uhr (MEZ)</p>
  <p style="margin:0 0 6px;font-size:14px;color:#fff">Wir wünschen dir frohe Weihnachten und einen wundervollen Start ins neue Jahr.</p>
  <p style="margin:0;color:#ddd;font-size:14px">Dein EURO PERFUME Team</p>`;
  return renderEditorialMail({lang:"de",subject:christmasSubject(fullName),homeUrl,bodyHtml,footerHtml,
    hero:{src:CHRISTMAS_ORIGIN+"/newsletter/christmas-2026/hero.jpg",alt:"Ein weihnachtlicher Moment mit Duftabfüllungen",width:600,height:400}});
}
