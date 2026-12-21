import {editorialCta,editorialHeading,renderEditorialMail} from "./editorial-email";
export type JardinMailProduct = { id: number; brand: string; name: string; image: string };
export type JardinMailOptions = {
  code: string;
  percentage: 5 | 10 | 15;
  origin: string;
  products?: JardinMailProduct[];
  unsubscribeUrl?: string;
  test?: boolean;
  testCopyUrl?: string;
};

const esc = (s: string) => s.replace(/[&<>"']/g, c => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
})[c]!);
const productImage = (image: string) => {
  try {
    const url = new URL(image);
    return url.protocol === "https:" && url.hostname === "thgjecpmxhqwfoknvjiu.supabase.co" && !url.port && !url.username && !url.password
      && url.pathname.startsWith("/storage/v1/object/public/images/") ? url.href : null;
  } catch { return null; }
};

export function buildJardinMail({code, percentage, origin, products=[], unsubscribeUrl, test=false, testCopyUrl}: JardinMailOptions) {
  const de = new URL("/de", origin).href;
  const garden = new URL("/jardin/email-butterfly-garden.jpg", origin).href;
  const voucher = new URL("/de/jardin-gutschein", origin).href;
  const copy = test ? testCopyUrl ?? de : voucher;
  const selected = (test || unsubscribeUrl ? products : [])
    .filter(p=>Number.isSafeInteger(p.id) && p.id>0 && productImage(p.image)).slice(0,4);
  const subject = `${test ? "EURO PERFUME – Test: " : "EURO PERFUME – "}Dein ${percentage} %-Gutschein`;
  const terms = "Einmalig in deinem Kundenkonto einlösbar. Ohne Ablaufdatum. Nur für regulär bepreiste Artikel, nicht für Versand, reduzierte Artikel oder Angebote mit Zugabe. Nicht mit anderen Gutscheinen oder Punkten kombinierbar.";
  const notice = test ? "Testmail · Der Beispielcode ist nicht einlösbar." : "";
  const tile = (p: JardinMailProduct) => `<td class="tile" width="50%" valign="top" style="width:50%;padding:0 6px 20px;text-align:center">
    <a href="${de}/product/${p.id}" style="color:#f7f7f7;text-decoration:none;display:block">
    <img src="${esc(productImage(p.image)!)}" alt="${esc(p.name.trim())}" width="248" style="display:block;width:100%;max-width:248px;height:auto;aspect-ratio:1/1;object-fit:contain;background:#fff;border:0;margin:0 auto 12px;color:#202124">
    <span style="display:block;font:10px/1.4 Arial,Helvetica,sans-serif;letter-spacing:1px;text-transform:uppercase;color:#dedede">${esc(p.brand.trim())}</span>
    <span style="display:block;padding-top:4px;font:17px/1.2 Arial,Helvetica,sans-serif;color:#f7f7f7">${esc(p.name.trim())}</span></a></td>`;
  const rows = Array.from({length:Math.ceil(selected.length/2)}, (_, i)=>
    `<tr>${tile(selected[i*2])}${selected[i*2+1] ? tile(selected[i*2+1]) : '<td width="50%"></td>'}</tr>`).join("");
  const picks=rows?`<p style="margin:28px 0 7px;font-size:11px;letter-spacing:2px;color:#bcbcbc">EURO PERFUME EDIT</p><h2 style="margin:0 0 18px;font:400 27px/1.2 Helvetica,Arial,sans-serif;color:#f7f7f7">Beliebte Düfte</h2><table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="width:100%;table-layout:fixed;margin:0 auto">${rows}</table>`:"";
  const bodyHtml=`${editorialHeading({title:`Dein Gutschein: ${percentage} % Rabatt`,kicker:"JARDIN DES PARFUMS"})}
    <p style="margin:0 auto 20px;max-width:390px;color:#dedede">Du hast einen Schmetterling gefangen. Hier ist dein persönlicher Gutscheincode.</p>
    <p style="margin:0 0 4px;color:#bcbcbc;font-size:11px;letter-spacing:1.5px">DEIN GUTSCHEINCODE</p>
    <p style="margin:0 0 10px;color:#f7f7f7;font-size:18px;line-height:1.4;overflow-wrap:anywhere;word-break:break-all">${esc(code)}</p>
    <p style="margin:0 0 16px"><a href="${esc(copy)}" style="color:#f7f7f7;text-decoration:underline">Code im Shop öffnen</a></p>
    ${editorialCta({href:de,label:"Jetzt shoppen"})}
    <p style="max-width:420px;margin:16px auto 0;font-size:12px;line-height:1.55;color:#bcbcbc">${terms}</p>${notice?`<p style="margin:8px 0 0;font-size:12px;color:#bcbcbc">${notice}</p>`:""}${picks}`;
  const footerHtml=`<a style="color:#e0e0e0" href="${de}/impressum">Impressum</a> &nbsp;·&nbsp; <a style="color:#e0e0e0" href="${de}/data-protection">Datenschutz</a>${unsubscribeUrl&&selected.length?` &nbsp;·&nbsp; <a style="color:#e0e0e0" href="${esc(unsubscribeUrl)}">Newsletter abbestellen</a>`:""}`;
  const html=renderEditorialMail({lang:"de",subject,homeUrl:de,bodyHtml,footerHtml,hero:{src:garden,alt:"",height:262}});
  const text = [`Jardin des Parfums · ${percentage} % Rabatt`, `Dein Code: ${code}`, `Code im Shop öffnen: ${copy}`, `Jetzt shoppen: ${de}`, terms, notice,
    ...(selected.length ? ["Beliebte Düfte:", ...selected.map(p=>`${p.brand.trim()} · ${p.name.trim()} — ${de}/product/${p.id}`)] : []),
    `Impressum: ${de}/impressum`, `Datenschutz: ${de}/data-protection`,
    ...(unsubscribeUrl && selected.length ? [`Newsletter abbestellen: ${unsubscribeUrl}`] : []),
  ].filter(Boolean).join("\n");
  return {subject, html, text};
}
