import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";

test("DHL ledger is private, starts disabled, and only claims one email per stage", async () => {
  const db = new PGlite();
  try {
    await db.exec(`
      CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role;
      CREATE SCHEMA europerfume_internal;
      CREATE TABLE public."Shipment"(id integer primary key);
      INSERT INTO public."Shipment" VALUES (1);
    `);
    await db.exec(await readFile("supabase/migrations/20261211151500_dhl_delivery_notifications.sql", "utf8"));
    const [control] = (await db.query("SELECT enabled_from,last_slot FROM europerfume_internal.dhl_delivery_control")).rows;
    assert.deepEqual(control, {enabled_from:null,last_slot:null});
    await db.exec(await readFile("supabase/migrations/20261229120532_dhl_prepared_notification.sql", "utf8"));
    const claim = "INSERT INTO europerfume_internal.dhl_delivery_email (shipment_id, stage) VALUES (1,'in_transit') ON CONFLICT DO NOTHING RETURNING shipment_id";
    assert.equal((await db.query(claim)).rows.length, 1);
    assert.equal((await db.query(claim)).rows.length, 0);
    assert.equal((await db.query(claim.replace("in_transit","delivered"))).rows.length, 1);
    assert.equal((await db.query(claim.replace("in_transit","prepared"))).rows.length, 1);
    assert.equal((await db.query(claim.replace("in_transit","prepared"))).rows.length, 0);
    await assert.rejects(db.query(claim.replace("in_transit","invalid")), /check constraint/);
    await assert.rejects(db.exec("SET ROLE anon; SELECT * FROM europerfume_internal.dhl_delivery_email;"), /permission denied/);
    await db.exec("RESET ROLE;");
  } finally { await db.close(); }
});
