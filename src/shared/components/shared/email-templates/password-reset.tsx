import * as React from "react";
import { EditorialEmail, EmailButton, EmailHeadline, EmailLegal } from "./editorial-email";
interface Props {code:string}
export const PasswordResetTemplate:React.FC<Props>=({code})=>{
 const base="https://euro-perfume-inky.vercel.app";
 return <EditorialEmail footer={<EmailLegal />}>
  <EmailHeadline title="Passwort zurücksetzen" />
  <p>Du hast angefragt, dein Passwort zurückzusetzen. Falls du diese Anfrage nicht gestellt hast, kannst du diese Nachricht ignorieren.</p>
  <EmailButton href={`${base}/de/reset/${encodeURIComponent(code)}`}>Neues Passwort festlegen</EmailButton>
 </EditorialEmail>;
};
