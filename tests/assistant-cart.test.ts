import test from "node:test";
import assert from "node:assert/strict";
import { assistantCartSelection, assistantLauncherLabel } from "../src/shared/lib/assistant-cart";

test("an offered decant uses the chosen volume even when physical stock is unconfirmed", () => {
  for (const [ml,cents] of [[2,260],[3,340],[5,500],[10,900],[20,1800],[30,2700]]) {
    assert.deepEqual(assistantCartSelection({ kind:"decant", ml, cents, physicalStock:false, purchaseProductId:90 }), { productId:90, volume:ml });
  }
});

test("a full bottle uses the exact variant product id, with one unit rather than its millilitres", () => {
  assert.deepEqual(assistantCartSelection({ kind:"bottle", ml:75, cents:19900, physicalStock:true, purchaseProductId:709 }), { productId:709, volume:1 });
  assert.equal(assistantCartSelection({ kind:"bottle", ml:75, cents:19900, physicalStock:false, purchaseProductId:709 }), null);
  assert.equal(assistantCartSelection({ kind:"bottle", ml:100, cents:12000, physicalStock:true }), null);
  assert.equal(assistantCartSelection({ kind:"decant", ml:7, cents:520, purchaseProductId:90 }), null);
  assert.equal(assistantCartSelection({ kind:"decant", ml:2, cents:260, purchaseProductId:-1 }), null);
  assert.equal(assistantCartSelection({ kind:"decant", ml:2, cents:0, purchaseProductId:90 }), null);
});

test("the launcher says Chat in English and German and has a Russian translation", () => {
  assert.equal(assistantLauncherLabel("ru"), "Чат");
  assert.equal(assistantLauncherLabel("ru-RU"), "Чат");
  assert.equal(assistantLauncherLabel("de"), "Chat");
  assert.equal(assistantLauncherLabel("en"), "Chat");
});
