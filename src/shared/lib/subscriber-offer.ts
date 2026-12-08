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
export const isSubscriberOfferCode = (code?: string) => /^EPDEC10-/i.test(code?.trim() ?? '');
export const subscriberOfferOpen = (now: number) =>
  now >= Date.parse(SUBSCRIBER_OFFER.startsAt) && now < Date.parse(SUBSCRIBER_OFFER.endsAt);
/** The caller supplies only product lines, never shipping. A false or missing eligibility flag fails closed. */
export type SubscriberOfferLine = { grossCents: number; excluded: boolean; newsletterPerfume?: boolean };
export function subscriberEligible(line: SubscriberOfferLine) {
  return !line.excluded && line.newsletterPerfume === true;
}
export function subscriberOfferPercent(eligibleCents: number, now: number) {
  return subscriberOfferOpen(now) && eligibleCents >= SUBSCRIBER_OFFER.minCents ? SUBSCRIBER_OFFER.percentage : 0;
}
