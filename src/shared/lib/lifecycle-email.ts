export const lifecycleOrigin = "https://euro-perfume-inky.vercel.app";
export type LifecycleKind = "cart" | "restock";
export type LifecycleLocale = "de" | "ru";
export type LifecycleProduct = { id: number; bottleId?: number; brand: string; name: string; image?: string };

const copy = {
  de: {
    cart: {
      subject: "Deine Auswahl wartet auf dich", title: "Dein Warenkorb", body: "Hier ist die Erinnerung, die du angefordert hast. Öffne den Shop im selben Browser, um deinen Warenkorb wieder aufzurufen.", action: "Zum Warenkorb",
    },
    restock: {
      subject: "Dein Wunschprodukt ist wieder da", title: "Dein Duft ist zurück.", body: "Der Artikel, für den du eine Benachrichtigung angefordert hast, ist wieder verfügbar.", action: "Artikel ansehen",
    },
    privacy: "Datenschutz", legal: "Impressum", requested: "Du hast diese einmalige E-Mail selbst angefordert.",
  },
  ru: {
    cart: {
      subject: "Ваша подборка ждёт вас", title: "Ваша корзина", body: "Вы попросили напомнить о корзине. Чтобы открыть её, перейдите в магазин в том же браузере.", action: "Открыть корзину",
    },
    restock: {
      subject: "Товар снова в наличии", title: "Ваш аромат снова в наличии.", body: "Товар, о котором вы просили сообщить, снова в наличии.", action: "Посмотреть товар",
    },
    privacy: "Политика конфиденциальности", legal: "Выходные данные", requested: "Вы сами запросили это разовое письмо.",
  },
} satisfies Record<LifecycleLocale, unknown>;

export function physicalLifecycleStock(p: {
  available: boolean; bottleParentId: number | null; stockMl: number; stockPieces: number; productGroup: {onTap: boolean | null};
}): boolean {
  if (!p.available) return false;
  return p.bottleParentId === null && p.productGroup.onTap ? p.stockMl >= 2 : p.stockPieces > 0;
}

const escape = (text: string) => text.replace(/[&<>"']/g, ch => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
})[ch]!);

function safeImage(s: string | undefined) {
  if (!s) return undefined;
  try {
    const u = new URL(s, lifecycleOrigin);
    if(u.protocol !== "https:" || u.username || u.password || u.port) return undefined;
    if(u.origin === lifecycleOrigin && /^\/(?:assets|newsletter)\//.test(u.pathname)) return u.href;
    if(u.hostname === "thgjecpmxhqwfoknvjiu.supabase.co" && u.pathname.startsWith("/storage/v1/object/public/images/")) return u.href;
  } catch { /* Missing pictures never break delivery. */ }
}

export function buildLifecycleMail(kind: LifecycleKind, locale: LifecycleLocale, products: LifecycleProduct[]) {
  const local = lifecycleOrigin + "/" + locale;
  const valid = products.filter(p => Number.isSafeInteger(p.id) && p.id > 0 && p.name.trim()).slice(0, 4);
  if (!valid.length || (kind === "restock" && valid.length !== 1)) throw Error("INVALID_LIFECYCLE_PRODUCTS");
  const c = copy[locale];
  const s = c[kind];
  const productUrl = (p: LifecycleProduct) => local + "/product/" + p.id + (Number.isSafeInteger(p.bottleId) && p.bottleId! > 0 ? "?bottle=" + p.bottleId : "");
  const cta = kind === "cart" ? local + "/checkout" : productUrl(valid[0]);
  const subject = "EURO PERFUME — " + s.subject;
  const rows = valid.map(p => {
    const image = safeImage(p.image);
    return `<tr><td style="padding:14px 0;border-bottom:1px solid #e1ddd6"><a href="${productUrl(p)}" style="color:#24211e;text-decoration:underline">${image ? `<img src="${escape(image)}" width="72" alt="" style="width:72px;height:auto;display:inline-block;vertical-align:middle;margin:0 12px 0 0;border:0">` : ""}<span>${escape([p.brand.trim(),p.name.trim()].filter(Boolean).join(" · "))}</span></a></td></tr>`;
  }).join("");
  const logo = lifecycleOrigin + "/assets/ep-lifecycle-mail-header-taupe.png";
  const ctaImage = lifecycleOrigin + "/assets/ep-lifecycle-cta-" + locale + "-" + kind + "-taupe.png";
  const restock = valid[0];
  const restockImage = safeImage(restock.image);
  const restockName = escape([restock.brand.trim(),restock.name.trim()].filter(Boolean).join(" · "));
  const taupe = "#4d4036";
  const ivory = "#f4ede1";
  const sand = "#e8ddcb";
  const white = "#ffffff";
  const darkFace = `background-color:${taupe};background-image:linear-gradient(${taupe},${taupe});color:${white};-webkit-text-fill-color:${white}`;
  const product = kind === "restock"
    ? `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:400px;margin:0 auto 20px"><tr><td align="center" bgcolor="${sand}" style="background:${sand};border:1px solid #c5b39a;padding:14px">${restockImage ? `<img src="${escape(restockImage)}" width="72" alt="" style="display:block;width:72px;height:auto;margin:0 auto 9px;border:0">` : ""}<p style="font-size:16px;line-height:1.5;margin:0">${restockName}</p></td></tr></table>`
    : "";
  const productRows = kind === "cart" ? `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin-top:16px;text-align:left">${rows}</table>` : "";
  const action = escape(s.action);
  const html = `<!doctype html><html lang="${locale}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escape(subject)}</title></head><body style="margin:0;padding:0;background:#ded4c5"><table role="presentation" width="100%" cellspacing="0" cellpadding="0"><tr><td align="center" style="padding:8px"><table role="presentation" width="100%" cellspacing="0" cellpadding="0" bgcolor="${ivory}" style="max-width:600px;font-family:Manrope,Arial,sans-serif;background:${ivory};border:1px solid #c5b39a"><tr><td align="center" bgcolor="${taupe}" style="${darkFace};padding:0"><a href="${local}" style="display:block;${darkFace};text-decoration:none"><img src="${logo}" width="600" alt="EURO PERFUME" style="display:block;${darkFace};font-family:Arial,sans-serif;font-size:23px;letter-spacing:2px;line-height:1.6;border:0;width:100%;max-width:600px;height:auto"></a></td></tr><tr><td align="center" bgcolor="${ivory}" style="background:${ivory};padding:26px 18px;color:#292119"><h1 style="font-size:27px;font-weight:500;margin:0 0 12px">${s.title}</h1><p style="font-size:16px;line-height:1.55;margin:0 auto 18px;max-width:400px">${s.body}</p>${product}<table role="presentation" align="center" cellspacing="0" cellpadding="0"><tr><td bgcolor="${taupe}" style="${darkFace};border:1px solid #89705a;border-radius:4px"><a href="${cta}" aria-label="${action}" style="display:block;${darkFace};text-decoration:underline;font:16px Arial,sans-serif;line-height:50px;text-align:center"><img src="${ctaImage}" width="240" height="50" alt="${action}" style="display:block;width:240px;max-width:100%;height:auto;min-height:44px;${darkFace};font:16px/50px Arial,sans-serif;text-align:center;border:0"></a></td></tr></table>${productRows}</td></tr><tr><td align="center" bgcolor="${sand}" style="background:${sand};border-top:1px solid #c5b39a;padding:16px;color:#4d4036;font-size:12px;line-height:1.6">${c.requested}<br><a href="${local}/data-protection" style="color:#4d4036">${c.privacy}</a> · <a href="${local}/impressum" style="color:#4d4036">${c.legal}</a></td></tr></table></td></tr></table></body></html>`;
  const textItems = kind === "restock" ? [[restock.brand.trim(),restock.name.trim()].filter(Boolean).join(" · "),s.action + ": " + cta] : [s.action + ": " + cta, ...valid.map(p => p.name.trim()+" — "+productUrl(p))];
  const text = [s.title, s.body, ...textItems, c.requested, c.privacy+": "+local+"/data-protection", c.legal+": "+local+"/impressum"].join("\n\n");
  if(kind==="restock") return {subject,text,html:shopifyStyleRestockHtml({
    locale,local,subject,title:s.title,body:s.body,action:s.action,productName:restockName,productImage:restockImage,
    cta,requested:c.requested,privacy:c.privacy,legal:c.legal,
  })};
  return {subject, html, text};
}

function shopifyStyleRestockHtml(input:{
  locale:LifecycleLocale; local:string; subject:string; title:string; body:string; action:string;
  productName:string; productImage?:string; cta:string; requested:string; privacy:string; legal:string;
}) {
  const {locale,local,subject,title,body,action,productName,productImage,cta,requested,privacy,legal}=input;
  const logo=lifecycleOrigin+"/assets/ep-lifecycle-restock-header-shopify.png";
  const button=lifecycleOrigin+"/assets/ep-lifecycle-restock-cta-"+locale+"-shopify.png";
  // Gmail may recolor live surfaces. Logo and CTA keep foreground and background together in opaque assets.
  const logoFace="background-color:#514d46;background-image:linear-gradient(#514d46,#514d46);color:#ffffff";
  const ctaFace="background-color:#bfa98d;background-image:linear-gradient(#bfa98d,#bfa98d);color:#201f1e";
  const eyebrow=locale==="de"?"Wieder verfügbar":"Снова в наличии";
  const label=escape(action);
  return `<!doctype html><html lang="${locale}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escape(subject)}</title><style>@media(prefers-color-scheme:dark){body{background:#242424!important}.ep-restock-frame{background:#1b1b1b!important}.ep-restock-card{background:#202123!important}.ep-restock-product{background:#2b2b2d!important}.ep-restock-footer{background:#efefef!important}}</style></head><body style="margin:0;padding:0;background:#edeef0"><table role="presentation" width="100%" cellspacing="0" cellpadding="0"><tr><td align="center" style="padding:8px"><table class="ep-restock-frame" role="presentation" width="100%" cellspacing="0" cellpadding="0" bgcolor="#ffffff" style="max-width:600px;font-family:Arial,Helvetica,sans-serif;background:#ffffff"><tr><td align="center" bgcolor="#514d46" style="${logoFace}"><a href="${local}" style="display:block;${logoFace};text-decoration:none"><img src="${logo}" width="600" alt="EURO PERFUME" style="display:block;${logoFace};font:20px/1.6 Arial,sans-serif;letter-spacing:2px;border:0;width:100%;max-width:600px;height:auto"></a></td></tr><tr><td style="padding:0 24px 24px"><table role="presentation" width="100%" cellspacing="0" cellpadding="0"><tr><td class="ep-restock-card" align="center" bgcolor="#202123" style="background:#202123;color:#f5f2eb;padding:26px 18px 30px"><p style="font-size:11px;font-weight:600;letter-spacing:2px;line-height:1.5;text-transform:uppercase;margin:0 0 12px;color:#d4ad74">${eyebrow}</p><h1 style="font-size:28px;line-height:1.25;font-weight:400;margin:0 0 12px">${title}</h1><p style="font-size:16px;line-height:1.55;max-width:400px;margin:0 auto;color:#dfdbd3">${body}</p></td></tr></table></td></tr><tr><td class="ep-restock-product" align="center" bgcolor="#2b2b2d" style="background:#2b2b2d;color:#f5f2eb;padding:22px 24px 26px">${productImage?`<img src="${escape(productImage)}" width="72" alt="" style="display:block;width:72px;height:auto;margin:0 auto 10px;border:0">`:""}<p style="font-size:16px;line-height:1.5;margin:0 0 16px">${productName}</p><table role="presentation" width="100%" align="center" cellspacing="0" cellpadding="0" style="max-width:528px"><tr><td align="center" bgcolor="#bfa98d" style="${ctaFace};border:2px solid #f5f2eb;border-radius:999px"><a href="${cta}" aria-label="${label}" style="display:block;${ctaFace};border-radius:999px;text-decoration:underline;font:16px/50px Arial,sans-serif;text-align:center"><img src="${button}" width="240" height="50" alt="${label}" style="display:block;width:240px;max-width:100%;height:auto;min-height:44px;margin:0 auto;${ctaFace};font:16px/50px Arial,sans-serif;text-align:center;border:0"></a></td></tr></table></td></tr><tr><td align="center" bgcolor="#ffffff" style="background:#ffffff;color:#202020;padding:17px 10px;font-size:12px;line-height:1.75"><a href="https://www.facebook.com/share/17ZDJDchGX/" style="color:#202020;text-decoration:underline">Facebook</a> &nbsp;·&nbsp; <a href="https://www.instagram.com/europerfumedeutschland/" style="color:#202020;text-decoration:underline">Instagram</a> &nbsp;·&nbsp; <a href="https://www.tiktok.com/@europerfumede" style="color:#202020;text-decoration:underline">TikTok</a></td></tr><tr><td class="ep-restock-footer" align="center" bgcolor="#fafafa" style="background:#fafafa;color:#575757;padding:22px 12px;font-size:12px;line-height:1.7">${requested}<br><a href="${local}/data-protection" style="color:#575757">${privacy}</a> · <a href="${local}/impressum" style="color:#575757">${legal}</a></td></tr></table></td></tr></table></body></html>`;
}
