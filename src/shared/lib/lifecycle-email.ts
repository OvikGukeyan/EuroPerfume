import {editorialCta,editorialHeading,renderEditorialMail} from "./editorial-email";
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
  const restock=valid[0];
  const restockName=[restock.brand.trim(),restock.name.trim()].filter(Boolean).join(" · ");
  const restockImage=safeImage(restock.image);
  // A registered product only gets the editorial photograph assigned to its
  // exact known product, never a generic picture from the preview fixture.
  const isEditorialChergui=kind==="restock"&&restock.id===514&&!restock.bottleId&&
    restock.brand.trim().toLowerCase()==="serge lutens"&&restock.name.trim().toLowerCase()==="chergui";
  const hero=isEditorialChergui
    ? {src:lifecycleOrigin+"/assets/ep-lifecycle-editorial-chergui.jpeg",alt:"Serge Lutens Chergui",width:600,height:538}
    : undefined;
  const rows=valid.map(p=>{
    const image=safeImage(p.image);
    return `<tr><td style="padding:13px 0;border-bottom:1px solid #434446"><a href="${escape(productUrl(p))}" style="color:#f7f7f7;text-decoration:underline">${image?`<img src="${escape(image)}" width="72" alt="" style="width:72px;height:auto;display:inline-block;vertical-align:middle;margin:0 12px 0 0;border:0">`:""}<span>${escape([p.brand.trim(),p.name.trim()].filter(Boolean).join(" · "))}</span></a></td></tr>`;
  }).join("");
  const heading=editorialHeading({title:s.title,kicker:kind==="restock"?(locale==="de"?"Wieder verfügbar":"Снова в наличии"):undefined});
  const intro=`<p style="margin:0 auto 24px;max-width:368px;color:#dedede;font-size:15px;line-height:1.6">${escape(s.body)}</p>`;
  const item=`<div style="max-width:390px;margin:0 auto 16px">${restockImage&&!hero?`<img src="${escape(restockImage)}" alt="" width="72" style="display:block;width:72px;height:auto;margin:0 auto 9px;border:0">`:""}<p style="margin:0;color:#f7f7f7;font-size:16px;line-height:1.4">${escape(restockName)}</p></div>`;
  const cartItems=`<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin-top:16px;text-align:left">${rows}</table>`;
  const bodyHtml=kind==="restock"?heading+item+intro+editorialCta({href:cta,label:s.action}):
    heading+intro+editorialCta({href:cta,label:s.action})+cartItems;
  // Retain every existing link including the restock social destinations.
  const socials=kind==="restock"?`<p style="margin:0 0 14px"><a style="color:#e0e0e0" href="https://www.facebook.com/share/17ZDJDchGX/">Facebook</a> · <a style="color:#e0e0e0" href="https://www.instagram.com/europerfumedeutschland/">Instagram</a> · <a style="color:#e0e0e0" href="https://www.tiktok.com/@europerfumede">TikTok</a></p>`:"";
  const footerHtml=`${socials}${escape(c.requested)}<br><a href="${local}/data-protection" style="color:#e0e0e0">${escape(c.privacy)}</a> · <a href="${local}/impressum" style="color:#e0e0e0">${escape(c.legal)}</a>`;
  const textItems = kind === "restock" ? [restockName,s.action + ": " + cta] : [s.action + ": " + cta, ...valid.map(p => p.name.trim()+" — "+productUrl(p))];
  const text = [s.title, s.body, ...textItems, c.requested, c.privacy+": "+local+"/data-protection", c.legal+": "+local+"/impressum"].join("\n\n");
  const html=renderEditorialMail({lang:locale,subject,homeUrl:local,bodyHtml,footerHtml,hero});
  return {subject,html,text};
}
