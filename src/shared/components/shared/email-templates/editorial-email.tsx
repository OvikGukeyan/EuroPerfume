import React from "react";
import {editorialEmailFont,editorialMailColors,editorialMastheadPath} from "@/src/shared/lib/editorial-email";

export const emailStoreUrl = "https://euro-perfume-inky.vercel.app";
export const emailLogo = `${emailStoreUrl}${editorialMastheadPath}`;
const c = editorialMailColors;
export const emailColors = {
  outer:c.outer,panel:c.panel,tile:c.panel,footer:c.panel,text:c.heading,muted:c.text,
  gold:c.accent,line:c.rule,button:c.white,ink:c.ink,
} as const;
const font=editorialEmailFont;
const whiteFace={backgroundColor:c.white,backgroundImage:`linear-gradient(${c.white},${c.white})`,color:c.ink};
export function EditorialEmail({children, hero, footer, lang = "de",homeUrl}: {
  children: React.ReactNode; hero?: {src: string; alt: string}; footer?: React.ReactNode; lang?: string;homeUrl?:string;
}) {
  const logo=<img src={emailLogo} width="600" height="88" alt="EURO PERFUME" style={{...whiteFace,display:"block",width:"100%",maxWidth:600,height:"auto",minHeight:44,border:0}} />;
  return <div lang={lang} data-ep-mail="editorial" style={{margin:0, fontFamily:font, backgroundColor:c.outer, color:c.heading}}>
    <table role="presentation" width="100%" cellPadding="0" cellSpacing="0" style={{width:"100%",backgroundColor:c.outer}}>
      <tbody><tr><td align="center" style={{padding:"16px 0"}}>
        <table role="presentation" width="600" cellPadding="0" cellSpacing="0" style={{width:"100%",maxWidth:600,margin:"0 auto",backgroundColor:c.panel,color:c.heading,fontFamily:font}}>
          <tbody>
            <tr><td align="center" style={whiteFace}>
              {homeUrl?<a href={homeUrl} style={{...whiteFace,display:"block",textDecoration:"none"}}>{logo}</a>:logo}
            </td></tr>
            {hero && <tr><td style={{backgroundColor:c.panel}}>
              <img src={hero.src} alt={hero.alt} width="600" style={{width:"100%",maxWidth:600,height:"auto",display:"block",border:0}} />
            </td></tr>}
            <tr><td style={{padding:"36px 24px 39px",fontFamily:font,color:c.text,fontSize:15,lineHeight:1.6,overflowWrap:"anywhere"}}>{children}</td></tr>
            {footer && <tr><td style={{padding:"25px 24px 30px",backgroundColor:c.panel,borderTop:"1px solid "+c.rule,fontFamily:font,fontSize:12,lineHeight:1.6,color:c.muted,textAlign:"center"}}>{footer}</td></tr>}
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
  const label=typeof children==="string"?children:undefined;
  const face=outline?{backgroundColor:c.panel,color:c.heading}:whiteFace;
  return <table role="presentation" cellPadding="0" cellSpacing="0" align="center" style={{margin:"12px auto"}}>
    <tbody><tr><td align="center" style={{...face,border:"1px solid "+(outline?c.rule:c.white),borderRadius:999}}>
      <a href={href} aria-label={label} style={{...face,display:"block",padding:"13px 22px",lineHeight:"20px",borderRadius:999,fontFamily:font,fontSize:15,fontWeight:400,textDecoration:"none",WebkitTextFillColor:face.color}}>
        {children}
      </a>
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
      <table role="presentation" width="100%" cellPadding="0" cellSpacing="0" style={{backgroundColor:emailColors.tile}}>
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
