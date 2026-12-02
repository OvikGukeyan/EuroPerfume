# The Persian Gold threshold gift

Release inactive first. Activate only after the owner confirms six physical 5 ml decants (30 ml) reserved separately. This does not turn on retail availability or set sales stock. Each qualifying submitted order can claim one gift, including guests and repeat customers. Goods must be at least €100 after coupons and loyalty, excluding shipping. No retroactive application or automatic reuse of cancelled slots.

The checkout transaction conditionally advances the campaign counter, saves the free OrderPromotion snapshot and links one claim. Order failure rolls back the claim. The first six committed claims exhaust the campaign; the dynamic home omits the slide for subsequent requests, and already-open visible home tabs recheck within ten seconds. An open checkout that loses the last gift asks the customer to confirm proceeding without it rather than submitting silently.

Activation (only after the tested code is live and physical gifts are reserved):
```sql
UPDATE public."PallasGiftCampaign" SET enabled = true, "startsAt" = now()
WHERE id = 'persian-gold-gift-2026' AND "productId" = 285
  AND slots = 6 AND NOT enabled AND "lastSlot" = 0
RETURNING id, slots, "lastSlot", enabled;
```
Read back RU/DE homepage and campaign status; never place a live test order. To stop early, set enabled false on the new campaign only, preserving claims and snapshots. Argos stays disabled and its history is separate.
