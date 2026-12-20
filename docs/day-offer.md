# Timed product of the day
Admin: /ru/day-offer (also /de/day-offer), ADMIN only.
One exact product ID/format, fixed 10% of its complete selling price including atomizer.
Each product stores one start/end pair in timestamptz. Other product IDs can be scheduled for subsequent, nonoverlapping intervals. Existing regular prices remain unchanged.
Date inputs use Europe/Berlin, reject nonexistent/ambiguous DST times. End is exclusive.
Activation requires a merchant check of the lowest 30-day price; historical prices before this feature cannot be inferred.
Start/end evaluation is per request, not a cron. Client clocks refresh at known boundaries. Server is authoritative at submission, with a quoted-total conflict response.
Sale price is never multiplied by another day discount; better existing sales win. Day offers do not combine with order promo codes.
Full bottles are separate products, not automatically discounted with their decant parent.
A submitted enquiry freezes prices and day-offer metadata in pricingSnapshot. Manual Rechnung uses that snapshot; admin revisions preserve existing line pricing.
Physical inventory is checked by the merchant after the enquiry; displayed availability governs offer selection.
The Vercel storefront composes the active product, its existing pricing and CTA, and localized HTML over a scene. Optional episode artwork is deployed as two optimized scene files under `public/assets/day-offers/` plus one entry in `src/shared/lib/week-artwork-manifest.json`. The entry key is exactly `productId|dayOfferStartsAt.toISOString()|dayOfferEndsAt.toISOString()`. Supply `desktop`, `mobile` (app-relative paths under `/assets/day-offers/`), `copyRu` and `copyDe` (each at most 100 characters). Both scenes should be free of embedded text and product images. Missing, invalid and stale entries use the existing default artwork without changing the product, schedule, pricing or CTA. The admin schedule editor does not write the manifest.
No product has been activated merely by installing this feature.
Tests: node --experimental-strip-types scripts/test-day-offer.mjs
