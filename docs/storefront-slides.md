# EURO PERFUME storefront slides

Use the shared `StorefrontSlide` shell for every homepage slide (promotions, weekly
fragrance, static artwork and future formats). It owns the geometry, crop/radius
and stable height across selection. On mobile its 3.6:4 starting proportion is
relative to item width, and all cards stretch to the tallest translated content.
On desktop the existing viewport-aware hero height is the shared frame height.

New card content must fill that shell rather than declaring a separate mobile
aspect ratio, minimum height or viewport-based card height. Keep lettering,
bottle and button clear of edges. For image artwork provide responsive crops with
safe areas; never stretch the product or put essential copy in the cropped area.

Before releasing, measure all slide frames and the pagination position both
at rest and while advancing, on a narrow phone and desktop in RU and DE.
Check that main copy, product and action are visible. `npm run
test:mobile-weekly-parity` guards use of the shared frame.
