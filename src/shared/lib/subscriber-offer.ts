import { isSecretBox } from './secret-box';

export const newsletterPerfume = (categoryId: number | undefined, productId: number, boxed = false) =>
  categoryId === 1 && !boxed && !isSecretBox(productId);
export const SUBSCRIBER_OFFER = {
  startsAt: '2026-12-09T00:00:00+01:00',
  endsAt: '2026-12-12T00:00:00+01:00',
  minCents: 8000,
  percentage: 10,
} as const;
// The approved email can go out tonight; checkout eligibility keeps its own start.
export const subscriberOfferSendOpen = (now: number) =>
  now >= Date.parse('2026-12-08T18:00:00+01:00') && now < Date.parse(SUBSCRIBER_OFFER.endsAt);
// The December 9–11 offer remains immutable. Christmas is a separate campaign.
export const CHRISTMAS_OFFER = {
  startsAt: '2026-12-26T13:51:16+01:00',
  endsAt: '2027-01-01T00:00:00+01:00',
  minCents: 0,
  percentage: 11,
} as const;
export const NEWYEAR_OFFER = {
  startsAt: '2027-01-01T16:10:47+01:00',
  endsAt: '2027-01-04T00:00:00+01:00',
  minCents: 0,
  percentage: 15,
} as const;
export const isNewyearOfferCode = (code?: string) => /^EPNEW15-/i.test(code?.trim() ?? '');
export const newyearOfferOpen = (now: number) =>
  now >= Date.parse(NEWYEAR_OFFER.startsAt) && now < Date.parse(NEWYEAR_OFFER.endsAt);
export const isChristmasOfferCode = (code?: string) => /^EPXMAS11-/i.test(code?.trim() ?? '');
export const isSubscriberOfferCode = (code?: string) => /^EPDEC10-/i.test(code?.trim() ?? '') || isChristmasOfferCode(code) || isNewyearOfferCode(code);
export const subscriberOfferConfig = (code?: string) => isNewyearOfferCode(code) ? NEWYEAR_OFFER : isChristmasOfferCode(code) ? CHRISTMAS_OFFER : SUBSCRIBER_OFFER;
export const christmasOfferOpen = (now: number) =>
  now >= Date.parse(CHRISTMAS_OFFER.startsAt) && now < Date.parse(CHRISTMAS_OFFER.endsAt);
// Older orders intentionally retain their original eligibility rules.
// New holiday coupons require explicit evidence of a true decant.
export const newsletterLineEligible = (categoryId: number | undefined, productId: number, boxed: boolean,
  code: string | undefined, decant: boolean) =>
  newsletterPerfume(categoryId, productId, boxed) && (!(isChristmasOfferCode(code) || isNewyearOfferCode(code)) || decant === true);
export function subscriberPolicyAccountMatches(policy: {kind:string;globalLimit:number|null;perUserLimit:number},userId:number|null){
  return userId!==null && policy.kind===`SUBSCRIBER:${userId}` && policy.globalLimit===1 && policy.perUserLimit===1;
}

export const subscriberOfferOpen = (now: number) =>
  now >= Date.parse(SUBSCRIBER_OFFER.startsAt) && now < Date.parse(SUBSCRIBER_OFFER.endsAt);
/** The caller supplies only product lines, never shipping. A false or missing eligibility flag fails closed. */
export type SubscriberOfferLine = { grossCents: number; excluded: boolean; newsletterPerfume?: boolean };
export function subscriberEligible(line: SubscriberOfferLine) {
  return !line.excluded && line.newsletterPerfume === true;
}
export function subscriberOfferPercent(eligibleCents: number, now: number, code?: string) {
  const offer = subscriberOfferConfig(code);
  const open = isNewyearOfferCode(code) ? newyearOfferOpen(now) : isChristmasOfferCode(code) ? christmasOfferOpen(now) : subscriberOfferOpen(now);
  return open && eligibleCents > 0 && eligibleCents >= offer.minCents ? offer.percentage : 0;
}
