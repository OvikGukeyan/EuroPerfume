import {hashSync} from "bcrypt";
import {consumePasswordReset, issuePasswordReset, isResetToken, isUsablePasswordReset, newResetToken, validResetPassword} from "./password-reset-store";
type Database=Parameters<typeof issuePasswordReset>[0];
type Deliver=(recipient:string,token:string)=>Promise<unknown>;

// Both account existence and delivery failures produce a neutral public response.
// A delivery failure is separately reported to the existing operational monitor.
export async function requestPasswordReset(db:Database,email:unknown,deliver:Deliver) {
  if(typeof email!=="string") return;
  const address=email.trim();
  if(address.length>254||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address))return;
  const token=newResetToken();
  const recipient=await issuePasswordReset(db,address,token);
  if(recipient)await deliver(recipient,token);
}

export async function completePasswordReset(db:Database,token:unknown,password:unknown) {
  if(!isResetToken(token)||!validResetPassword(password)||!await isUsablePasswordReset(db,token))return false;
  return consumePasswordReset(db,token,hashSync(password,12));
}
