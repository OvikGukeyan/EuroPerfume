import React from "react";

export const emailStoreUrl = "https://euro-perfume-inky.vercel.app";
export const emailLogo = `${emailStoreUrl}/assets/logo.png`;
export const emailColors = {
  outer: "#121314", panel: "#202123", tile: "#2b2b2d", footer: "#191a1c",
  text: "#f5f2eb", muted: "#dfdbd3", gold: "#d4ad74", line: "#61543f", button: "#fbf9f5", ink: "#201f1e",
} as const;
const font = "Arial, Helvetica, sans-serif";

export function EditorialEmail({children, hero, footer, lang = "de"}: {
  children: React.ReactNode; hero?: {src: string; alt: string}; footer?: React.ReactNode; lang?: string;
}) {
  const c = emailColors;
  return <div lang={lang} data-ep-mail="editorial-noir" style={{margin:0, fontFamily:font, backgroundColor:c.outer, color:c.text}}>
    <table role="presentation" width="100%" cellPadding="0" cellSpacing="0" style={{width:"100%",backgroundColor:c.outer}}>
      <tbody><tr><td align="center" style={{padding:"12px 8px"}}>
        <table role="presentation" width="100%" cellPadding="0" cellSpacing="0" style={{width:"100%",maxWidth:600,margin:"0 auto",backgroundColor:c.panel,color:c.text,fontFamily:font}}>
          <tbody>
            <tr><td align="center" style={{padding:"17px 14px",backgroundColor:"#ffffff"}}>
              <img src={emailLogo} width="205" alt="EURO PERFUME" style={{display:"block",width:205,maxWidth:"100%",height:"auto",border:0,color:c.ink}} />
            </td></tr>
            {hero && <tr><td style={{backgroundColor:c.panel}}>
              <img src={hero.src} alt={hero.alt} width="600" style={{width:"100%",maxWidth:600,height:"auto",display:"block",border:0}} />
            </td></tr>}
            <tr><td style={{padding:"25px 20px",fontFamily:font,color:c.text,fontSize:15,lineHeight:1.55,overflowWrap:"anywhere"}}>{children}</td></tr>
            {footer && <tr><td style={{padding:"15px 20px",backgroundColor:c.footer,borderTop:"1px solid "+c.line,fontFamily:font,fontSize:12,lineHeight:1.5,color:c.muted,textAlign:"center"}}>{footer}</td></tr>}
          </tbody>
        </table>
      </td></tr></tbody>
    </table>
  </div>;
}

export function EmailHeadline({eyebrow, title, children}: {eyebrow?: string; title: string; children?: React.ReactNode}) {
  return <div style={{textAlign:"center",margin:"0 0 20px"}}>
    {eyebrow && <p style={{margin:"0 0 10px",color:emailColors.gold,fontSize:11,fontWeight:400,letterSpacing:"1.8px",textTransform:"uppercase"}}>{eyebrow}</p>}
    <h1 style={{margin:0,fontSize:29,lineHeight:1.17,fontFamily:font,fontWeight:400,color:emailColors.text}}>{title}</h1>
    {children && <p style={{maxWidth:400,margin:"12px auto 0",fontSize:15,lineHeight:1.55,color:emailColors.muted}}>{children}</p>}
  </div>;
}

export function EmailButton({href, children, outline = false}: {href: string; children: React.ReactNode; outline?: boolean}) {
  const c=emailColors;
  return <table role="presentation" cellPadding="0" cellSpacing="0" align="center" style={{margin:"12px auto"}}>
    <tbody><tr><td align="center" style={{backgroundColor:outline?c.panel:c.button,border:"1px solid "+(outline?c.gold:c.button),borderRadius:26}}>
      <a href={href} style={{display:"inline-block",padding:"13px 22px",lineHeight:"20px",borderRadius:26,color:outline?c.text:c.ink,fontFamily:font,fontSize:14,fontWeight:400,textDecoration:"none"}}>{children}</a>
    </td></tr></tbody>
  </table>;
}

export function EmailLegal({unsubscribeUrl, locale = "de"}: {unsubscribeUrl?: string; locale?: "de" | "ru"}) {
  const base=`${emailStoreUrl}/${locale}`;
  const style={color:emailColors.gold};
  return <><a href={`${base}/impressum`} style={style}>Impressum</a>{" · "}
    <a href={`${base}/data-protection`} style={style}>{locale==="ru"?"Конфиденциальность":"Datenschutz"}</a>
    {unsubscribeUrl&&<>{" · "}<a href={unsubscribeUrl} style={style}>{locale==="ru"?"Отписаться от рассылки":"Newsletter abbestellen"}</a></>}
  </>;
}

export type EmailPick = {id:number; title:string; image:string; alt:string};
export function EmailPicks({picks, locale = "de"}: {picks:readonly EmailPick[]; locale?: "de"|"ru"}) {
  if(!picks.length)return null;
  const half=picks.slice(0,2);
  return <table role="presentation" width="100%" cellPadding="0" cellSpacing="0" style={{tableLayout:"fixed",margin:"20px 0 0"}}>
    <tbody><tr>{half.map(p=><td key={p.id} width={half.length===2?"50%":"100%"} valign="top" align="center" style={{padding:"0 4px"}}>
      <table role="presentation" width="100%" cellPadding="0" cellSpacing="0" style={{backgroundColor:emailColors.tile,borderRadius:12}}>
        <tbody><tr><td align="center" style={{padding:"10px 6px"}}>
          <a href={`${emailStoreUrl}/${locale}/product/${p.id}`} style={{display:"block",color:emailColors.text,textDecoration:"none",fontSize:13,lineHeight:1.4}}>
            <img src={p.image} alt={p.alt} width="136" style={{display:"block",width:"100%",maxWidth:136,height:"auto",border:0,margin:"0 auto 8px"}} />
            {p.title}
          </a>
        </td></tr></tbody>
      </table>
    </td>)}</tr></tbody>
  </table>;
}
