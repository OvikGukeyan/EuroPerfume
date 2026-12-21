# Vercel customer email editorial presentation

This change updates template presentation only. The visual reference is Euro Perfume's approved editorial restock preview. The shared HTML and React shells use the supplied opaque brand masthead, charcoal #202124, neutral text, and accessible white live-text actions. Images may be disabled without losing the action label; offline browser dark theme is not physical iPhone Gmail proof.

## Covered renderers

| Family | Renderer / entry point |
| --- | --- |
| Cart reminder, back in stock | buildLifecycleMail, used by the existing Vercel lifecycle worker and synthetic owner proofs |
| Jardin voucher | buildJardinMail. Preserve the authenticated reward/copy URL, visible code, promotion terms and no extras without existing eligibility. The existing Jardin artwork stays Jardin-only. |
| Generic/legacy marketing, welcome and subscription | EditorialNewsletter, PallasPromoNewsletter, WelcomeEditorial, registration consent and the legacy reward, plus the direct subscriber newsletter HTML. All eligibility gates/window mechanics remain outside the change. |
| Registration and security | UserVerificationTemplate (both existing renewal/resend paths), PasswordResetTemplate and separate newsletter consent. No promotional art. |
| Orders/payment | OrderSuccessTemplate and existing PayOrderTemplate (no new invocation). PDFs, invoice download endpoints and their attachments untouched. |
| Shipping | TrackingNotificationTemplate used for prepared, carrier-accepted and delivered notifications; actual status wording and links unchanged. |
| Withdrawal acknowledgement | Keeps its canonical existing text receipt and adds an escaped styled HTML alternative to the existing one-time send. No change to stored receipt or to its sender, BCC, reply-to, subject, idempotency or legal behavior. |
| Feedback/invoices | No separate customer email renderer was found in active Vercel feedback paths. Feedback recording, invoice PDF output and downloadable attachments are unmodified. |

Chergui artwork is restricted to restock matching product ID 514, exact brand/name, and no bottle variant. Other notifications cannot pick that demo artwork. Customer lifecycle gates, scheduled jobs, transports, provider authorization and subscriptions, Vercel/Shopify coupon logic, production records, proof permits and send state are untouched. No Shopify renderer is touched.

## Local verification, no sends

Run `node --import tsx scripts/render-editorial-email-fixtures.tsx /tmp/ep-editorial-mail-fixtures` for example previews. This constructs synthetic strings and writes files only. Layout can be checked with 390 px and desktop browser viewports and images blocked. The content regression snapshot captures exact previously published subjects, plain-text bytes (SHA-256) and destination links for nine lifecycle/Jardin combinations, and retains the original examples' eligibility and unsubscribing distinctions. Additional existing tests cover the React mail content, DHL status, registration and offer paths. This change does not constitute a real inbox test.
