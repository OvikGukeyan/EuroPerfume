import assert from "node:assert/strict";
import fs from "node:fs";
import {PGlite} from "@electric-sql/pglite";

const db = await PGlite.create();
await db.exec(`
CREATE TABLE public."CouponPolicy" (
 code text PRIMARY KEY, kind text NOT NULL, "perUserLimit" int NOT NULL DEFAULT 1,
 "globalLimit" int, "endsAt" timestamp, "validDaysAfterVerification" int,
 CONSTRAINT "CouponPolicy_kind_check" CHECK (
 kind IN ('WELCOME','PER_ACCOUNT','UNLIMITED') OR
 (code ~ '^EPDEC10-[0-9A-F]{20}$' AND kind ~ '^SUBSCRIBER:[1-9][0-9]*$'))
);
INSERT INTO public."CouponPolicy" (code,kind) VALUES
 ('WELCOME10','WELCOME'),('GENERAL','PER_ACCOUNT'),('GENERIC','UNLIMITED'),
 ('EPDEC10-0123456789ABCDEF1234','SUBSCRIBER:12');`);
const insert = (code,kind,accountLimit=1,globalLimit=1,end=null,days=null) =>
 db.query('INSERT INTO public."CouponPolicy" VALUES ($1,$2,$3,$4,$5,$6)', [code,kind,accountLimit,globalLimit,end,days]);
const coupon="JARDIN-0123456789ABCDEF1234";
await assert.rejects(insert(coupon,"JARDIN:12"),error=>error.code==="23514");
await db.exec(fs.readFileSync("supabase/migrations/20261220132000_jardin_coupon_policy_kind.sql","utf8"));
for (const args of [
 [coupon,"JARDIN:0"],[coupon,"JARDIN:001"],["WRONG", "JARDIN:12"],
 [coupon,"JARDIN:12",2],[coupon,"JARDIN:12",1,null],[coupon,"JARDIN:12",1,2],
 [coupon,"JARDIN:12",1,1,"2027-01-01"],[coupon,"JARDIN:12",1,1,null,7],
]) await assert.rejects(insert(...args),error=>error.code==="23514");
await insert(coupon,"JARDIN:12");
assert.equal((await db.query('SELECT count(*)::int AS n FROM public."CouponPolicy"')).rows[0].n,5);
await db.close();
console.log("Production-shaped coupon constraint: prior failure reproduced, legacy accepted, exact Jardin only: PASS");
