import assert from "node:assert/strict";
import fs from "node:fs";
import {PGlite} from "@electric-sql/pglite";
import {NEWYEAR_CAMPAIGN_ID as id} from "../src/shared/lib/newyear-newsletter-config.ts";
const db=await PGlite.create();
try{
 await db.exec(`CREATE TABLE "MarketingCampaign"(id text PRIMARY KEY,status text NOT NULL CONSTRAINT "MarketingCampaign_status_check" CHECK(status IN ('DRAFT','ACTIVE','PAUSED','DONE')));
 CREATE TABLE "MarketingDelivery"("campaignId" text NOT NULL,status text NOT NULL CONSTRAINT "MarketingDelivery_status_check" CHECK(status IN ('QUEUED','SENDING','SENT','FAILED')));`);
 await db.exec(fs.readFileSync("supabase/migrations/20261226131114_christmas_campaign_status_guards.sql","utf8"));
 for(const old of ["e189e2b9-45af-4944-afe8-aa4af7469026","c50ac5a5-397a-4dde-9f2c-35e5bfc724aa"]){
 await db.query('INSERT INTO "MarketingCampaign" VALUES ($1,$2)',[old,"SUBSCRIBER_ONLY"]);
 await db.query('INSERT INTO "MarketingDelivery" VALUES ($1,$2)',[old,"UNKNOWN"]);
 }
 await assert.rejects(db.query('INSERT INTO "MarketingCampaign" VALUES ($1,$2)',[id,"SUBSCRIBER_ONLY"]),e=>e.code==="23514");
 await db.exec(fs.readFileSync("supabase/migrations/20270101161048_newyear_campaign_status.sql","utf8"));
 await db.query('INSERT INTO "MarketingCampaign" VALUES ($1,$2)',[id,"SUBSCRIBER_ONLY"]);
 await db.query('INSERT INTO "MarketingDelivery" VALUES ($1,$2)',[id,"SKIPPED"]);
 await db.query('INSERT INTO "MarketingDelivery" VALUES ($1,$2)',[id,"UNKNOWN"]);
 await assert.rejects(db.query('INSERT INTO "MarketingCampaign" VALUES ($1,$2)',["unrelated","SUBSCRIBER_ONLY"]),e=>e.code==="23514");
 await assert.rejects(db.query('INSERT INTO "MarketingDelivery" VALUES ($1,$2)',["unrelated","UNKNOWN"]),e=>e.code==="23514");
 assert.equal((await db.query('SELECT count(*)::int AS n FROM "MarketingCampaign"')).rows[0].n,3);
 console.log("New Year campaign-specific state constraints preserve both predecessor campaigns and reject unrelated special states: PASS");
}finally{await db.close();}
