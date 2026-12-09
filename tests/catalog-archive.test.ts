import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { isArchivedBrand, isArchivedCatalogProduct, outsideCatalogArchive } from "../src/shared/lib/catalog-archive";

test("the entire Louis Vuitton brand is retired without touching similarly named non-LV products", () => {
  for (const id of [525, 526, 529, 536, 537, 540]) assert.equal(isArchivedCatalogProduct(id), true);
  for (const name of ["Louis Vuitton", " LOUIS VUITTON ", "louis-vuitton", "LouisVuitton"]) assert.equal(isArchivedBrand(name), true);
  assert.equal(isArchivedCatalogProduct(123456, "Louis Vuitton"), true);
  assert.equal(isArchivedCatalogProduct(123456, "Xerjoff"), false);
  assert.equal(isArchivedBrand("Louis XV 1722"), false);
  assert.equal(outsideCatalogArchive.NOT.length, 2);
});

test("old links, public and admin search, public lists and saved favorites exclude archived products", () => {
  for (const file of [
    "src/app/[locale]/(root)/product/[id]/page.tsx",
    "src/app/[locale]/(root)/product-reviews/[id]/page.tsx",
    "src/app/api/products/search/route.ts",
    "src/app/api/products/by-ids/route.ts",
    "src/app/api/favorites/route.ts",
    "src/shared/server-lib/find-products.ts",
    "src/shared/server-lib/get-home-catalog.ts",
    "src/shared/server-lib/store-assistant-catalog.ts",
  ]) {
    assert.match(readFileSync(file, "utf8"), /outsideCatalogArchive/, file);
  }
  const migration = readFileSync("prisma/migrations/20261209130000_archive_louis_vuitton/migration.sql", "utf8");
  assert.doesNotMatch(migration, /DELETE FROM|TRUNCATE|UPDATE public\."Order"|UPDATE public\."Invoice"/i);
  assert.match(migration, /NEW\.available := false;[\s\S]*NEW\."allowBackorder" := false;/);
});
