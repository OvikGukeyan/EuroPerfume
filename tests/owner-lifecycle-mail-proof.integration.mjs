import assert from "node:assert/strict";
import fs from "node:fs";
import {PGlite} from "@electric-sql/pglite";
import ts from "typescript";
import * as mail from "../src/shared/lib/lifecycle-email.ts";

const db=await PGlite.create();
await db.exec("CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role; CREATE SCHEMA europerfume_internal;");
await db.exec(fs.readFileSync("supabase/migrations/20261221123000_owner_lifecycle_mail_proof.sql","utf8"));
await db.exec(fs.readFileSync("supabase/migrations/20261221130000_owner_restock_design_proof.sql","utf8"));
const template=chunks=>chunks.map((s,i)=>i===0?s:`$${i}${s}`).join("");
const prisma={
  $queryRaw:(q,...v)=>db.query(template(q),v).then(r=>r.rows),
  $executeRaw:(q,...v)=>db.query(template(q),v).then(r=>r.affectedRows),
};
const mods={"server-only":{},"@/prisma/prisma-client":{prisma},"@/src/shared/lib/lifecycle-email":mail};
const mod={exports:{}};
const source=fs.readFileSync("src/shared/server-lib/owner-lifecycle-mail-proof.ts","utf8");
const out=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
new Function("require","module","exports",out)(name=>mods[name],mod,mod.exports);
const {runOwnerLifecycleMailProof:run,runOwnerRestockDesignProof:runRedesign}=mod.exports;
const emails=[];
globalThis.fetch=async (url, options)=>{
  assert.equal(url,"https://api.resend.com/emails");
  const payload=JSON.parse(options.body), id=options.headers["Idempotency-Key"];
  emails.push({payload,id});
  if(id.includes("restock_de")) throw Error("synthetic transport loss");
  return Response.json({id:"synthetic-provider-receipt"});
};
process.env.RESEND_API_KEY="fixture-not-a-provider-key";
process.env.VERCEL_ENV="production";
process.env.EP_LIFECYCLE_MODE="off";
await run();
assert.equal(emails.length,0);
await db.query("INSERT INTO europerfume_internal.lifecycle_owner_mail_proof(id,recipient,expires_at) VALUES (1,$1,now()+interval '1 hour')",["synthetic-proof-recipient@gmail.com"]);
process.env.VERCEL_ENV="preview";
await run();
process.env.VERCEL_ENV="production";
process.env.EP_LIFECYCLE_MODE="live";
await run();
assert.equal(emails.length,0);
process.env.EP_LIFECYCLE_MODE="off";
await Promise.all([run(),run(),run()]);
await run();
assert.equal(emails.length,2);
assert.equal(new Set(emails.map(e=>e.id)).size,2);
for(const {payload} of emails){
  assert(payload.subject.startsWith("[TEST] "));
  assert.match(payload.html,/product\/514/);
  assert(!payload.html.includes("synthetic-proof-recipient"));
  assert.deepEqual(payload.to,["synthetic-proof-recipient@gmail.com"]);
}
const {rows:[row]}=await db.query("SELECT recipient,cart_ru,restock_de FROM europerfume_internal.lifecycle_owner_mail_proof");
assert.deepEqual(row,{recipient:null,cart_ru:"accepted",restock_de:"uncertain"});
await runRedesign();
assert.equal(emails.length,2);
await db.query("INSERT INTO europerfume_internal.lifecycle_owner_restock_design_proof(id,recipient,expires_at) VALUES (1,$1,now()+interval '1 hour')",["synthetic-proof-recipient@gmail.com"]);
await Promise.all([runRedesign(),runRedesign(),runRedesign()]);
await Promise.all([run(),runRedesign()]);
assert.equal(emails.length,3);
assert.match(emails[2].id,/^ep-owner-restock-design-proof-/);
assert.match(emails[2].payload.html,/ep-lifecycle-mail-header-white\.png/);
assert.match(emails[2].payload.html,/lang="de"/);
assert.equal((emails[2].payload.html.match(/\/de\/product\/514/g)??[]).length,1);
const {rows:[redesign]}=await db.query("SELECT recipient,status FROM europerfume_internal.lifecycle_owner_restock_design_proof");
assert.deepEqual(redesign,{recipient:null,status:"accepted"});
const {rows:[original]}=await db.query("SELECT recipient,cart_ru,restock_de FROM europerfume_internal.lifecycle_owner_mail_proof");
assert.deepEqual(original,row);
await db.close();
console.log("Owner-only fixture cron: disabled defaults, exact two payloads, concurrency, receipt loss and no replay: PASS");
