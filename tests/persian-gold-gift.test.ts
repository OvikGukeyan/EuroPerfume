import { strict as assert } from "node:assert";
import { test } from "node:test";
import { PERSIAN_GOLD_GIFT, qualifiesForPersianGold } from "../src/shared/lib/persian-gold-gift";
test("qualifies at 100 euros of goods after all reductions, not before", () => {
  assert.equal(qualifiesForPersianGold(9999), false);
  assert.equal(qualifiesForPersianGold(10000), true);
  assert.equal(qualifiesForPersianGold(10999, 900, 100), false);
  assert.equal(qualifiesForPersianGold(11000, 900, 100), true);
});
test("one 5 ml item per qualifying order and six gifts in the separate pool", () => {
  assert.equal(PERSIAN_GOLD_GIFT.slots, 6);
  assert.equal(PERSIAN_GOLD_GIFT.ml, 5);
  assert.equal(PERSIAN_GOLD_GIFT.slots * PERSIAN_GOLD_GIFT.ml, 30);
});
