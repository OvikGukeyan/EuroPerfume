import { strict as assert } from "node:assert";
import { test } from "node:test";
import { loyaltyRedemptionCopy } from "../src/shared/lib/loyalty-copy";
import { POINT_REDEMPTION_MAX_PERCENT, pointRedemptionQuote } from "../src/shared/lib/loyalty-arithmetic";

test("both storefront languages describe the unchanged points limit and exclusions", () => {
  for (const ru of [true, false]) {
    const {rate, limit, exclusions} = loyaltyRedemptionCopy(ru);
    assert.match(rate, /100 .+ = 1 €/);
    assert.ok(limit.includes(`${POINT_REDEMPTION_MAX_PERCENT}%`));
    assert.match(limit, ru ? /после применения промокода/ : /nach Abzug des Gutscheinrabatts/);
    assert.match(exclusions, ru ? /акционные.+подарки.+доставку/ : /Aktionsware.+Geschenke.+Versand/);
  }
  assert.deepEqual(pointRedemptionQuote({balancePoints:3000, eligibleAfterCouponCents:10000}), {spendPoints:2000, discountCents:2000});
});
