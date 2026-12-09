import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { adminProductPrice, productDeletionBlocker } from "../src/shared/lib/admin-product";
import { formatMoney } from "../src/shared/lib/money";

test("search Decimal strings display the actual saved catalog prices", () => {
  for (const [price, expected] of [["5", "5.00"], ["8.0000", "8.00"], [5, "5.00"]] as const) {
    const amount = adminProductPrice(price, null);
    assert.notEqual(amount, null);
    assert.equal(formatMoney(amount!), expected);
  }
  assert.equal(adminProductPrice("5", "3.20"), 3.2);
  assert.equal(adminProductPrice("5", "0"), 5);
  assert.equal(adminProductPrice("", null), null);
  assert.equal(adminProductPrice(0, null), null);
});

test("products linked to an order or inventory record cannot be removed", () => {
  const product = {
    bottleParentId: null,
    _count: { fullBottles: 0, OrderItem: 0, StockMovement: 0, supplyItems: 0 },
  };
  assert.equal(productDeletionBlocker(product), null);
  for (const field of ["OrderItem", "StockMovement", "supplyItems"] as const) {
    assert.equal(productDeletionBlocker({ ...product, _count: { ...product._count, [field]: 1 } }), "HISTORY_LINKED");
  }
  assert.equal(productDeletionBlocker({ ...product, bottleParentId: 12 }), "BOTTLE_LINKED");
  assert.equal(productDeletionBlocker({ ...product, _count: { ...product._count, fullBottles: 1 } }), "BOTTLE_LINKED");
});

test("product deletion leaves media intact and filters stale list and search responses", () => {
  const text = (path: string) => readFileSync(new URL("../" + path, import.meta.url), "utf8");
  const actions = text("src/app/actions.ts");
  const action = actions.slice(actions.indexOf("export async function deleteProduct("), actions.indexOf("export async function changeProductPrice"));
  assert.match(action, /user.role !== UserRole.ADMIN/);
  assert.match(action, /if \(blocker\) return/);
  assert.match(action, /prisma.product.delete\(/);
  assert.match(action, /P2003[\s\S]*HISTORY_LINKED/);
  assert.doesNotMatch(action, /supabase|deleteMany\(/);
  assert.match(text("src/shared/store/product.ts"), /products.filter\(\(product\) => !deletedProductIds.current|products.filter\(\(product\) => !deletedProductIds.has/);
  assert.match(text("src/app/[locale]/(dashboard)/products/page.tsx"), /combined.filter\(\(product\) => !deletedIds.current.has/);
});

test("the price form shows real price hints without resubmitting unchanged values", () => {
  const component = readFileSync(new URL("../src/shared/components/shared/dashboard-product.tsx", import.meta.url), "utf8");
  assert.match(component, /placeholder=\{regularPrice == null \? "—" : formatMoney\(regularPrice\)\}/);
  assert.match(component, /placeholder=\{salePrice == null \? "—" : formatMoney\(salePrice\)\}/);
  assert.doesNotMatch(component, /placeholder="0.00"|defaultValue=/);
});
