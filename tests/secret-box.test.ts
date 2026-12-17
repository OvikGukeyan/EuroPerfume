import { test } from "node:test";
import assert from "node:assert/strict";
import { SECRET_BOX_COVER_IMAGE, secretBoxMerchandisingCover } from "../src/shared/lib/secret-box-cover";
import { acceptsSecretBoxDirection, nameWithSecretBoxDirection, SECRET_BOX_PRODUCT_ID, secretBoxDirections, secretBoxDirectionFor, secretBoxDirectionLabel } from "../src/shared/lib/secret-box";
import { capturePricing, findPricingLine, readPricing, reviseOrderPricing } from "../src/shared/lib/tax";

test("the three localized choices are valid for the Secret Box only", () => {
  const box = SECRET_BOX_PRODUCT_ID;
  assert.deepEqual(secretBoxDirections.map(d => secretBoxDirectionLabel(d, "ru")), ["Мужской", "Женский", "Унисекс"]);
  assert.deepEqual(secretBoxDirections.map(d => secretBoxDirectionLabel(d, "de")), ["Herren", "Damen", "Unisex"]);
  for (const direction of secretBoxDirections) {
    assert.equal(acceptsSecretBoxDirection(box, direction), true);
    assert.equal(acceptsSecretBoxDirection(709, direction), false);
  }
  assert.equal(acceptsSecretBoxDirection(709, undefined), true);
  for (const invalid of [undefined, null, "", "Men", "random", 1, {}]) {
    assert.equal(acceptsSecretBoxDirection(box, invalid), false);
    assert.equal(secretBoxDirectionFor(box, invalid), null);
  }
  assert.equal(nameWithSecretBoxDirection("Other item", 709, "men"), "Other item");
});

test("saved checkout lines distinguish directions, keep the same unit price and support older carts", () => {
  const product = { name: "Secret Parfum Box · 8 × 2 ml", price: 65, discountPrice: null };
  const make = (secretBoxDirection: string | null, quantity: number) => ({
    productId: SECRET_BOX_PRODUCT_ID, variationId: null, quantity, secretBoxDirection, product
  });
  const items = [make("men", 1), make("women", 2), make("unisex", 1), make(null, 1)];
  const at = new Date("2026-12-08T12:00:00Z");
  const saved = readPricing(capturePricing(items, "DEU", 0, at));
  assert.ok(saved);
  assert.deepEqual(saved.lines.map(line => line.secretBoxDirection), ["men", "women", "unisex", undefined]);
  assert.deepEqual(saved.lines.map(line => line.grossCents), [6500, 13000, 6500, 6500]);
  assert.equal(findPricingLine(saved, items[1], false)?.title, product.name + " · Damen");
  assert.equal(findPricingLine(saved, items[3], false)?.title, product.name);
  const revised = reviseOrderPricing([make("women", 1), make("unisex", 2)], "DEU", 0, at, saved);
  assert.deepEqual(revised.lines.map(line => [line.secretBoxDirection, line.grossCents]), [["women", 6500], ["unisex", 13000]]);
});

test("the upright presentation image overrides only the Secret Box merchandising cover", () => {
  assert.equal(secretBoxMerchandisingCover(SECRET_BOX_PRODUCT_ID, "/original.jpg"), SECRET_BOX_COVER_IMAGE);
  assert.equal(secretBoxMerchandisingCover(709, "/other.jpg"), "/other.jpg");
  assert.equal(secretBoxMerchandisingCover(709), undefined);
});
