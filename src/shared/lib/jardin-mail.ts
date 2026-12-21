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
  const garden = new URL("/jardin/canopy.webp", origin).href;
  const logo = new URL("/assets/logo.png", origin).href;
  const copy = test ? testCopyUrl ?? de : `${de}/jardin-gutschein`;
  const selected = (test || unsubscribeUrl ? products : [])
    .filter(p=>Number.isSafeInteger(p.id) && p.id>0 && productImage(p.image)).slice(0,4);
  const subject = `${test ? "EURO PERFUME – Test: " : "EURO PERFUME – "}Dein ${percentage} %-Gutschein`;
  const terms = "Einmalig in deinem Kundenkonto einlösbar. Ohne Ablaufdatum. Nur für regulär bepreiste Artikel, nicht für Versand, reduzierte Artikel oder Angebote mit Zugabe. Nicht mit anderen Gutscheinen oder Punkten kombinierbar.";
  const notice = test ? "Testmail · Der Beispielcode ist nicht einlösbar." : "";
  const tile = (p: JardinMailProduct) => `<td class="tile" width="50%" valign="top" style="width:50%;padding:0 6px 20px;text-align:center">
    <a href="${de}/product/${p.id}" style="color:#f7f2e7;text-decoration:none;display:block">
    <img src="${esc(productImage(p.image)!)}" alt="${esc(p.name.trim())}" width="248" style="display:block;width:100%;max-width:248px;height:auto;aspect-ratio:1/1;object-fit:contain;background:#fff;border:0;margin:0 auto 12px;color:#272925">
    <span style="display:block;font:10px/1.4 Arial,Helvetica,sans-serif;letter-spacing:1px;text-transform:uppercase;color:#dfdbd3">${esc(p.brand.trim())}</span>
    <span style="display:block;padding-top:4px;font:17px/1.2 Arial,Helvetica,sans-serif;color:#f7f2e7">${esc(p.name.trim())}</span></a></td>`;
  const rows = Array.from({length:Math.ceil(selected.length/2)}, (_, i)=>
    `<tr>${tile(selected[i*2])}${selected[i*2+1] ? tile(selected[i*2+1]) : '<td width="50%"></td>'}</tr>`).join("");
  const picks = rows ? `<tr><td class="picks" style="padding:24px 24px 8px;text-align:center;background:#202123" bgcolor="#202123"><p style="font:10px/1.4 Arial,Helvetica,sans-serif;letter-spacing:2px;color:#d4ad74;margin:0 0 7px">EURO PERFUME EDIT</p><h2 style="margin:0 0 18px;font:400 29px/1.12 Arial,Helvetica,sans-serif;color:#f7f2e7">Beliebte Düfte</h2><table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="width:100%;table-layout:fixed;margin:0 auto">${rows}</table></td></tr>` : "";
  const html = `<!doctype html><html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="color-scheme" content="light"><title>${esc(subject)}</title><style>@media(max-width:480px){.hero{padding:26px 15px!important}.picks{padding-left:12px!important;padding-right:12px!important}.tile{padding-left:4px!important;padding-right:4px!important}.amount{font-size:48px!important}}a:focus-visible{outline:2px solid #b49b69;outline-offset:3px}</style></head>
<body style="margin:0;padding:0;background:#121314;font-family:Arial,Helvetica,sans-serif"><table role="presentation" bgcolor="#121314" cellspacing="0" cellpadding="0" width="100%"><tr><td align="center" style="padding:12px 8px"><table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="width:100%;max-width:600px;background:#202123;border:1px solid #61543f">
<tr><td style="padding:17px 14px;text-align:center;background:#ffffff" bgcolor="#ffffff"><a href="${de}" style="color:#252722;text-decoration:none;display:inline-block"><img src="${esc(logo)}" alt="EURO PERFUME" width="204" style="border:0;display:block;width:204px;max-width:100%;height:auto;margin:auto;color:#252722;letter-spacing:3px"></a></td></tr>
<tr><td bgcolor="#202123"><img src="${esc(garden)}" alt="Jardin des Parfums" width="600" style="display:block;width:100%;max-width:600px;height:auto;border:0"></td></tr>
<tr><td class="hero" style="padding:33px 30px 34px;text-align:center;background:#202123;color:#f9f4e7" bgcolor="#202123">
<p style="margin:0 0 7px;font:11px/1.4 Arial,Helvetica,sans-serif;letter-spacing:3px;color:#d4ad74">JARDIN DES PARFUMS</p>
<h1 class="amount" style="margin:0;font:400 56px/1.05 Arial,Helvetica,sans-serif;color:#f9f4e7">${percentage}<span style="font-size:.64em"> %</span></h1>
<p style="margin:7px 0 18px;font:19px/1.25 Arial,Helvetica,sans-serif;color:#f9f4e7">Dein persönlicher Duftvorteil</p>
<table role="presentation" cellspacing="0" cellpadding="0" align="center" style="margin:0 auto"><tr><td align="center" bgcolor="#f9f4e7" style="background-color:#f9f4e7;padding:10px 14px;color:#202123;border:1px solid #d4ad74;font-family:Arial,Helvetica,sans-serif;font-size:14px;line-height:20px;font-weight:bold;letter-spacing:.3px;overflow-wrap:anywhere;word-break:break-all">${esc(code)}</td></tr></table>
<p style="margin:10px 0 0"><a href="${esc(copy)}" style="color:#f9f4e7;font:14px/1.4 Arial,Helvetica,sans-serif;text-decoration:underline">Code kopieren</a></p>
</td></tr>
<tr><td style="padding:19px 21px 17px;text-align:center;background:#202123;color:#f7f2e7" bgcolor="#202123"><p style="margin:0 auto 14px;max-width:390px;font:15px/1.5 Arial,Helvetica,sans-serif">Du hast einen Schmetterling gefangen. Gib deinen Code im Warenkorb ein, wenn du deinen nächsten Duft gefunden hast.</p>
<table role="presentation" align="center" cellspacing="0" cellpadding="0" style="margin:0 auto"><tr><td bgcolor="#fbf9f5" style="background:#fbf9f5;text-align:center;border-radius:26px"><a href="${de}" style="font:400 14px/20px Arial,Helvetica,sans-serif;color:#202123;text-decoration:none;display:inline-block;padding:13px 26px;border-radius:26px">Jetzt shoppen</a></td></tr></table>
<p style="max-width:420px;margin:12px auto 0;font:12px/1.45 Arial,Helvetica,sans-serif;color:#dfdbd3">${terms}</p>${notice ? `<p style="margin:8px 0 0;font:12px/1.4 Arial,Helvetica,sans-serif;color:#dfdbd3">${notice}</p>` : ""}</td></tr>
${picks}
<tr><td style="padding:17px 18px 22px;text-align:center;border-top:1px solid #61543f;color:#dfdbd3;font:12px/1.5 Arial,Helvetica,sans-serif;background:#191a1c" bgcolor="#191a1c"><p style="margin:0 0 7px;letter-spacing:2px;font-weight:bold;color:#f7f2e7">EURO PERFUME</p><a style="color:#dfdbd3" href="${de}/impressum">Impressum</a> &nbsp;·&nbsp; <a style="color:#dfdbd3" href="${de}/data-protection">Datenschutz</a>${unsubscribeUrl && selected.length ? ` &nbsp;·&nbsp; <a style="color:#dfdbd3" href="${esc(unsubscribeUrl)}">Newsletter abbestellen</a>` : ""}</td></tr></table></td></tr></table></body></html>`;
  const text = [`Jardin des Parfums · ${percentage} % Rabatt`, `Dein Code: ${code}`, `Code kopieren: ${copy}`, `Jetzt shoppen: ${de}`, terms, notice,
    ...(selected.length ? ["Beliebte Düfte:", ...selected.map(p=>`${p.brand.trim()} · ${p.name.trim()} — ${de}/product/${p.id}`)] : []),
    `Impressum: ${de}/impressum`, `Datenschutz: ${de}/data-protection`,
    ...(unsubscribeUrl && selected.length ? [`Newsletter abbestellen: ${unsubscribeUrl}`] : []),
  ].filter(Boolean).join("\n");
  return {subject, html, text};
}
