export const editorialMailColors = {
  outer:"#161719", panel:"#202124", heading:"#f7f7f7", text:"#dedede", muted:"#bcbcbc",
  accent:"#bcbcbc", rule:"#434446", white:"#ffffff", ink:"#151515",
} as const;
export const editorialMastheadPath="/assets/ep-lifecycle-editorial-masthead.png";
export const editorialEmailFont="Helvetica, Arial, sans-serif";
export const escapeEditorialMail=(value:string)=>value.replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[c]!);
const escape=escapeEditorialMail;
const font=editorialEmailFont;
const c=editorialMailColors;
export const editorialWhiteFace = `background-color:${c.white};background-image:linear-gradient(${c.white},${c.white});color:${c.ink}`;
export type EditorialHero = {src:string;alt:string;width?:number;height?:number};
// Keep the default action live and readable, even when email images are blocked.
export function editorialCta({href,label}:{href:string;label:string}){
 const safeLabel=escape(label);
 return `<table role="presentation" align="center" cellspacing="0" cellpadding="0" border="0" style="margin:0 auto"><tr><td align="center" bgcolor="${c.white}" style="${editorialWhiteFace};border:1px solid ${c.white};border-radius:999px"><a class="ep-mail-cta" href="${escape(href)}" aria-label="${safeLabel}" style="display:block;${editorialWhiteFace};border-radius:999px;font:400 15px/20px ${font};padding:13px 29px;text-decoration:none;text-align:center;color:${c.ink}!important;-webkit-text-fill-color:${c.ink}"><span style="color:${c.ink}!important;-webkit-text-fill-color:${c.ink}">${safeLabel}</span></a></td></tr></table>`;
}
export function editorialHeading({title,kicker}:{title:string;kicker?:string}){
 return `${kicker?`<p style="margin:0 0 15px;color:${c.accent};font-size:11px;line-height:1.55;letter-spacing:2.5px;text-transform:uppercase">${escape(kicker)}</p>`:""}<h1 class="ep-mail-title" style="margin:0 0 15px;color:${c.heading};font-size:35px;font-weight:400;line-height:1.15;letter-spacing:-.4px">${escape(title)}</h1>`;
}
/** bodyHtml/footerHtml are trusted markup from the existing template (escape dynamic values at interpolation). */
export function renderEditorialMail({lang,subject,homeUrl,bodyHtml,footerHtml,hero,bodyAlign="center"}:{
 lang:string;subject:string;homeUrl:string;bodyHtml:string;footerHtml?:string;hero?:EditorialHero;bodyAlign?:"center"|"left";
}){
 const masthead=escape(new URL(editorialMastheadPath,homeUrl).href);
 const dimensions=hero?.height?` height="${hero.height}"`:"";
 return `<!doctype html><html lang="${escape(lang)}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="color-scheme" content="light dark"><meta name="supported-color-schemes" content="light dark"><title>${escape(subject)}</title><style>@media(max-width:480px){.ep-mail-pad{padding-left:24px!important;padding-right:24px!important}.ep-mail-copy{padding-top:31px!important;padding-bottom:33px!important}.ep-mail-title{font-size:29px!important}}a:focus-visible{outline:2px solid #eee;outline-offset:3px}</style></head>
<body bgcolor="${c.outer}" style="margin:0;padding:16px 0;background-color:${c.outer};font-family:${font}"><table role="presentation" width="100%" border="0" cellspacing="0" cellpadding="0"><tr><td align="center"><table data-ep-mail="editorial" role="presentation" width="600" border="0" cellspacing="0" cellpadding="0" bgcolor="${c.panel}" style="width:100%;max-width:600px;background-color:${c.panel};color:${c.heading}">
<tr><td bgcolor="${c.white}" align="center" style="${editorialWhiteFace}"><a href="${escape(homeUrl)}" style="display:block;${editorialWhiteFace};text-decoration:none"><img src="${masthead}" width="600" height="88" alt="EURO PERFUME" style="display:block;width:100%;max-width:600px;height:auto;min-height:44px;border:0;color:${c.ink}"></a></td></tr>
${hero?`<tr><td align="center" bgcolor="${c.panel}"><img src="${escape(hero.src)}" width="${hero.width??600}"${dimensions} alt="${escape(hero.alt)}" style="display:block;width:100%;max-width:600px;height:auto;border:0;color:${c.heading}"></td></tr>`:""}
<tr><td class="ep-mail-pad ep-mail-copy" align="${bodyAlign}" style="padding:39px 44px 42px;font-family:${font};font-size:15px;line-height:1.6;color:${c.text};overflow-wrap:anywhere">${bodyHtml}</td></tr>
${footerHtml?`<tr><td class="ep-mail-pad" style="padding:0 40px"><div style="border-top:1px solid ${c.rule};font-size:0;line-height:0">&nbsp;</div></td></tr><tr><td class="ep-mail-pad" align="center" style="padding:25px 40px 32px;color:${c.muted};font:12px/1.6 ${font}">${footerHtml}</td></tr>`:""}
</table></td></tr></table></body></html>`;
}
