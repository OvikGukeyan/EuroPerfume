import React from "react";
import { EditorialEmail, EmailHeadline, EmailLegal, emailColors } from "./editorial-email";

/** Plain-text content remains editable in the existing campaign editor. */
export function EditorialNewsletter({subject, body, unsubscribeUrl}: {subject:string; body:string; unsubscribeUrl:string}) {
  return <EditorialEmail footer={<>
    Du erhältst diese E-Mail, weil du deine Anmeldung zum Newsletter bestätigt hast.<br />
    <EmailLegal unsubscribeUrl={unsubscribeUrl} />
  </>}>
    <EmailHeadline eyebrow="EURO PERFUME" title={subject} />
    <p style={{margin:0,whiteSpace:"pre-line",color:emailColors.muted,fontSize:15,lineHeight:1.55}}>{body}</p>
  </EditorialEmail>;
}
