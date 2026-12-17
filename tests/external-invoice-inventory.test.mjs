import { PGlite } from "@electric-sql/pglite";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const ddl = await readFile(new URL("../prisma/migrations/20261217093500_external_invoice_inventory/migration.sql", import.meta.url), "utf8");

test("external invoice lines never move stock; online and historical lines retain stock checks", async () => {
  const db = new PGlite();
  try {
    await db.exec(`
      CREATE TABLE "Product" (id int PRIMARY KEY, "bottleParentId" int, available boolean,
        "stockPieces" int NOT NULL, "updatedAt" timestamptz);
      CREATE TABLE "Order" (id int PRIMARY KEY, token text, "shippingMethod" text, "userId" int);
      CREATE TABLE "OrderItem" (id int PRIMARY KEY, "orderId" int REFERENCES "Order"(id) ON DELETE CASCADE,
        "productId" int REFERENCES "Product"(id), "variationId" int, quantity int);
      INSERT INTO "Product" VALUES (1, 100, false, 0, '2026-01-01'), (2, 100, true, 3, '2026-01-01');
      INSERT INTO "Order" VALUES (1,'manual-invoice:external','BILLING_ADDRESS',NULL),
        (2,'online','BILLING_ADDRESS',1), (3,'manual-invoice:old','BILLING_ADDRESS',NULL);
      INSERT INTO "OrderItem" VALUES (30,3,2,NULL,1);
    `);
    await db.exec(ddl);
    const stock = async (id) => (await db.query('SELECT "stockPieces" AS n FROM "Product" WHERE id=$1', [id])).rows[0].n;
    await db.exec(`INSERT INTO "OrderItem" VALUES (10,1,1,NULL,1,true), (11,1,2,NULL,1,true)`);
    assert.equal(await stock(1), 0);
    assert.equal(await stock(2), 3);
    await db.exec(`UPDATE "OrderItem" SET quantity=2 WHERE id=11`);
    assert.equal(await stock(2), 3);
    await assert.rejects(db.exec(`UPDATE "OrderItem" SET "orderId"=2 WHERE id=11`), /Only external invoices/);
    await assert.rejects(db.exec(`UPDATE "OrderItem" SET "externalInvoiceOnly"=false WHERE id=11`), /Cannot change inventory handling/);
    await db.exec(`DELETE FROM "Order" WHERE id=1`);
    assert.equal(await stock(1), 0);
    assert.equal(await stock(2), 3);
    await assert.rejects(db.exec(`INSERT INTO "OrderItem" VALUES (20,2,1,NULL,1)`), /Not enough full bottles/);
    await assert.rejects(db.exec(`INSERT INTO "OrderItem" VALUES (20,2,1,NULL,1,true)`), /Only external invoices/);
    await db.exec(`INSERT INTO "OrderItem" VALUES (21,2,2,NULL,1)`);
    assert.equal(await stock(2), 2);
    await db.exec(`DELETE FROM "OrderItem" WHERE id=21`);
    assert.equal(await stock(2), 3);
    await db.exec(`DELETE FROM "OrderItem" WHERE id=30`);
    assert.equal(await stock(2), 4);
  } finally {
    await db.close();
  }
});
