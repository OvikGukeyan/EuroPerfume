import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { adminProductPrice, productDeletionBlocker, parseProductPriceChange } from "../src/shared/lib/admin-product";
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

function priceForm(price: string, discountPrice: string, id = "64") {
  const data = new FormData();
  data.set("id", id);
  data.set("price", price);
  data.set("discountPrice", discountPrice);
  return data;
}

test("ordinary and sale prices accept comma or dot independently", () => {
  for (const value of ["3,50", "3.50", " 3,50 "]) {
    assert.deepEqual(parseProductPriceChange(priceForm(value, "")), { ok: true, change: { id: 64, data: { price: "3.50" } } });
    assert.deepEqual(parseProductPriceChange(priceForm("", value)), { ok: true, change: { id: 64, data: { discountPrice: "3.50" } } });
  }
  assert.deepEqual(parseProductPriceChange(priceForm("100", "85,50")), { ok: true, change: { id: 64, data: { price: "100", discountPrice: "85.50" } } });
  assert.deepEqual(parseProductPriceChange(priceForm("", "0")), { ok: true, change: { id: 64, data: { discountPrice: "0" } } });
  assert.deepEqual(parseProductPriceChange(priceForm(",5", "")), { ok: true, change: { id: 64, data: { price: "0.5" } } });
});

test("invalid data cannot reach Prisma or silently modify the other price", () => {
  for (const value of ["NaN", "Infinity", "-3", "3,5.0", "1 234,56", "3 €", "1e2", "3;", "3,", "1,2,3"]) {
    assert.deepEqual(parseProductPriceChange(priceForm(value, "2")), { ok: false, reason: "INVALID_PRICE" });
    assert.deepEqual(parseProductPriceChange(priceForm("3", value)), { ok: false, reason: "INVALID_PRICE" });
  }
  assert.deepEqual(parseProductPriceChange(priceForm("", "   ")), { ok: false, reason: "EMPTY" });
  assert.deepEqual(parseProductPriceChange(priceForm("10", "", "0")), { ok: false, reason: "INVALID_ID" });
  assert.deepEqual(parseProductPriceChange(priceForm("10", "", "42.5")), { ok: false, reason: "INVALID_ID" });
});

test("admin price action validates before exactly one update and UI uses saved values", () => {
  const text = (path: string) => readFileSync(new URL("../" + path, import.meta.url), "utf8");
  const action = text("src/app/actions.ts").split("export async function changeProductPrice(")[1].split("export async function deleteProductVariation(")[0];
  assert.match(action, /user.role !== UserRole.ADMIN/);
  assert.match(action, /parseProductPriceChange\(formData\);\s*if \(!parsed.ok\) return parsed/);
  assert.match(action, /prisma.product.update\(\{\s*where: \{ id \},\s*data,\s*select: \{ price: true, discountPrice: true \}/);
  assert.doesNotMatch(action, /Number\(price\)|Number\(discountPrice\)/);
  assert.match(text("src/shared/components/shared/dashboard-product.tsx"), /onPriceSaved\(id, result.prices\)/);
  assert.match(text("src/app/[locale]/(dashboard)/products/page.tsx"), /useProductStore.setState\(\(state\) => \(\{ items: update\(state.items\) \}\)\)/);
});

test("server action saves normalized decimal through the update boundary; no writes for invalid or non-admin", async () => {
  // Execute the current server action with isolated in-memory adapters. No live
  // database, session, product, or mail provider is contacted by this test.
  const { transpileModule, ScriptTarget, ModuleKind } = await import("typescript");
  const { runInNewContext } = await import("node:vm");
  const { Prisma } = await import("@prisma/client");
  const actions = readFileSync(new URL("../src/app/actions.ts", import.meta.url), "utf8");
  const source = actions.slice(actions.indexOf("export async function changeProductPrice("), actions.indexOf("export async function deleteProductVariation("));
  let isAdmin = true;
  let writes = 0;
  let saved = { price: new Prisma.Decimal("6.40"), discountPrice: new Prisma.Decimal("5.50") };
  const context = {
    exports: {} as { changeProductPrice: (form: FormData) => Promise<unknown> },
    Prisma,
    UserRole: { ADMIN: "ADMIN" },
    getUserSession: async () => ({ role: isAdmin ? "ADMIN" : "USER" }),
    parseProductPriceChange,
    prisma: { product: { update: async ({ where, data }: { where: { id: number }; data: { price?: string; discountPrice?: string } }) => {
      assert.equal(where.id, 64);
      writes++;
      if (data.price !== undefined) saved.price = new Prisma.Decimal(data.price);
      if (data.discountPrice !== undefined) saved.discountPrice = new Prisma.Decimal(data.discountPrice);
      return saved;
    } } },
    console: { error() { throw new Error("Unexpected server error in fixture"); } },
  };
  runInNewContext(transpileModule(source, { compilerOptions: { target: ScriptTarget.ES2022, module: ModuleKind.CommonJS } }).outputText, context);
  const invoke = async (form: FormData) => JSON.parse(JSON.stringify(await context.exports.changeProductPrice(form)));
  assert.deepEqual(await invoke(priceForm("3,50", "")), { ok: true, prices: { price: 3.5, discountPrice: 5.5 } });
  assert.deepEqual(await invoke(priceForm("", "2.10")), { ok: true, prices: { price: 3.5, discountPrice: 2.1 } });
  assert.deepEqual(await invoke(priceForm("invalid", "1")), { ok: false, reason: "INVALID_PRICE" });
  isAdmin = false;
  assert.deepEqual(await invoke(priceForm("9", "")), { ok: false, reason: "FORBIDDEN" });
  assert.equal(writes, 2);
});
