import assert from "node:assert/strict";
import fs from "node:fs";
import { createHash, randomBytes, randomInt } from "node:crypto";
import { createRequire } from "node:module";
import { PGlite } from "@electric-sql/pglite";
import ts from "typescript";
import {buildJardinMail} from "../src/shared/lib/jardin-mail.ts";

const requireLocal=createRequire(import.meta.url);
const sql=await PGlite.create();
await sql.exec(`
  CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role;
  CREATE TABLE public."User" (id int PRIMARY KEY,email text NOT NULL, verified timestamptz);
  CREATE TABLE public."AccountConsent" ("userId" int PRIMARY KEY,locale text,"marketingConfirmedAt" timestamptz,"marketingWithdrawnAt" timestamptz);
  CREATE TABLE public."PromoCode" (code text PRIMARY KEY,discount int,"isActive" bool,disposable bool,"expiresAt" timestamptz);
  CREATE TABLE public."CouponPolicy" (
    code text PRIMARY KEY,kind text NOT NULL,"perUserLimit" int NOT NULL,
    "globalLimit" int,"endsAt" timestamptz,"validDaysAfterVerification" int,
    CONSTRAINT "CouponPolicy_kind_check" CHECK (
      kind IN ('WELCOME','PER_ACCOUNT','UNLIMITED') OR
      (code ~ '^EPDEC10-[0-9A-F]{20}$' AND kind ~ '^SUBSCRIBER:[1-9][0-9]*$')
    )
  );
  INSERT INTO public."User" SELECT i,'u'||i||'@example.test',CASE WHEN i IN (1,68) THEN NULL ELSE now() END FROM generate_series(1,70) i;
  INSERT INTO public."AccountConsent" ("userId",locale) VALUES(1,'ru');
`);
await sql.exec(fs.readFileSync("supabase/migrations/20261220130500_jardin_campaign.sql","utf8"));
await sql.exec(fs.readFileSync("supabase/migrations/20261220132000_jardin_coupon_policy_kind.sql","utf8"));
await sql.exec(fs.readFileSync("supabase/migrations/20261220195500_jardin_guest_hold.sql","utf8"));
const sqlTag=(chunks)=>chunks.map((s,i)=>i===0?s:`$${i}${s}`).join("");
const adapter=(db)=>({
  $queryRaw:(q,...v)=>db.query(sqlTag(q),v).then(r=>r.rows),
  $executeRaw:(q,...v)=>db.query(sqlTag(q),v).then(r=>r.affectedRows),
  promoCode:{create:({data:d})=>db.query('INSERT INTO public."PromoCode" VALUES ($1,$2,$3,$4,$5)',[d.code,d.discount,d.isActive,d.disposable,d.expiresAt])},
  couponPolicy:{create:({data:d})=>db.query('INSERT INTO public."CouponPolicy" (code,kind,"perUserLimit","globalLimit","endsAt") VALUES ($1,$2,$3,$4,$5)',[d.code,d.kind,d.perUserLimit,d.globalLimit,d.endsAt])},
});
const prisma={...adapter(sql),$transaction:fn=>sql.transaction(tx=>fn(adapter(tx)))};
function sdk(file,mocks={}){
 const module={exports:{}};
 const source=fs.readFileSync(file,"utf8");
 const out=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
 new Function("require","module","exports",out)(name=>{
   if(name==="server-only")return {};
   if(name==="../lib/jardin-mail")return {buildJardinMail};
   if(name==="./marketing-optout")return {marketingOptOutToken:()=>{throw new Error("No campaign marketing signer in isolated fixture");}};
   if(name==="@/prisma/prisma-client")return {prisma};
   return mocks[name]??requireLocal(name);
 },module,module.exports);
 return module.exports;
}
const guest=sdk("src/shared/server-lib/jardin-guest-hold.ts");
const {claimJardinAward:claim,saveJardinSignupIntent:opt,jardinSettings,runJardinOutbox}=
 sdk("src/shared/server-lib/jardin-campaign.ts",{"./jardin-guest-hold":guest});
const db="postgresql://isolated-test.invalid/campaign";
Object.assign(process.env,{VERCEL_ENV:"preview",DATABASE_URL:db,JARDIN_CAMPAIGN_MODE:"staging",JARDIN_CAMPAIGN_SCOPE:"FULL_PRICE",JARDIN_CAMPAIGN_STACKING:"NONE",JARDIN_CAMPAIGN_ORIGIN:"https://preview.example.test",JARDIN_STAGING_DATABASE_SHA256:"wrong",JARDIN_CAMPAIGN_ENABLED:"0",NEXTAUTH_SECRET:"integration-only-secret-never-use-in-production"});
assert.equal(jardinSettings(),null);
assert.deepEqual(await claim(1,false),{status:"disabled"});
process.env.JARDIN_CAMPAIGN_ENABLED="1";
assert.equal(jardinSettings(),null);
process.env.JARDIN_STAGING_DATABASE_SHA256=createHash("sha256").update(db).digest("hex");
assert.equal(jardinSettings()?.mode,"staging");
assert.deepEqual(await claim(68,false),{status:"verify-email"});
assert.deepEqual(await claim(66,true),{status:"no-intent"});
assert.deepEqual(await claim(1,false),{status:"verify-email"});
const browser=guest.newJardinGuestTicket();
const requestHeaders=new Headers({"x-vercel-forwarded-for":"192.0.2.1"});
const firstHold=await guest.reserveJardinGuestHold(browser,requestHeaders);
assert.equal(firstHold.status,"held");
assert.deepEqual(await Promise.all(Array.from({length:6},()=>guest.reserveJardinGuestHold(browser,requestHeaders))),Array(6).fill(firstHold));
assert.equal((await sql.query('SELECT COUNT(*)::integer AS n FROM public."PromoCode"')).rows[0].n,0);
await prisma.$transaction(tx=>opt(tx,1,browser));
assert.equal((await sql.query('SELECT COUNT(*)::integer AS n FROM europerfume_internal.jardin_outbox')).rows[0].n,0);
assert.deepEqual(await claim(1,true),{status:"verify-email"});
await sql.query('UPDATE public."User" SET verified=now() WHERE id=1');
const repeated=await Promise.all(Array.from({length:12},()=>claim(1,true)));
assert(repeated.every(x=>x.status==="awarded"&&x.percent===firstHold.percent));
assert.equal((await claim(1,false)).delivery,"sent");
const loginTicket=guest.newJardinGuestTicket();
const loginHold=await guest.reserveJardinGuestHold(loginTicket,requestHeaders);
assert.equal(loginHold.status,"held");
assert.equal((await claim(3,false,null,loginTicket)).percent,loginHold.percent);
assert.equal((await claim(3,false,null,loginTicket)).percent,loginHold.percent);
assert.deepEqual(await claim(4,false,null,loginTicket),{status:"expired"});
const another=guest.newJardinGuestTicket();
const unused=await guest.reserveJardinGuestHold(another,requestHeaders);
assert.equal(unused.status,"held");
assert.equal((await claim(3,false,null,another)).percent,loginHold.percent);
const browser2=guest.newJardinGuestTicket(),browser3=guest.newJardinGuestTicket();
assert.equal((await guest.reserveJardinGuestHold(browser2,requestHeaders)).status,"held");
assert.equal((await guest.reserveJardinGuestHold(browser3,requestHeaders)).status,"held");
assert.deepEqual(await guest.reserveJardinGuestHold(guest.newJardinGuestTicket(),requestHeaders),{status:"limited"});
await prisma.$transaction(tx=>opt(tx,68,browser2));
await sql.query(`UPDATE europerfume_internal.jardin_guest_hold SET created_at=now()-interval '16 minutes',
  expires_at=now()-interval '1 minute' WHERE state='held'`);
await sql.query('UPDATE public."User" SET verified=now() WHERE id=68');
assert.deepEqual(await claim(68,true),{status:"expired"});
assert.deepEqual(await claim(68,false),{status:"expired"});
assert.deepEqual(await guest.reserveJardinGuestHold(browser3,requestHeaders),{status:"expired"});
assert.equal((await sql.query('SELECT SUM(remaining)::integer AS free FROM europerfume_internal.jardin_pool')).rows[0].free,63);
assert.equal((await claim(4,false,null,browser3)).status,"awarded");
await sql.query(`UPDATE europerfume_internal.jardin_guest_hold SET created_at=now()-interval '25 hours',
  expires_at=now()-interval '24 hours' WHERE user_id = 68`);
await runJardinOutbox();
assert.equal((await sql.query("SELECT network_hash FROM europerfume_internal.jardin_guest_hold WHERE user_id=68")).rows[0].network_hash,null);
assert.deepEqual(await claim(68,true),{status:"expired"});
assert.equal((await claim(68,false)).status,"awarded");


// Exercise the real transport branch using a hard-isolated in-memory DB and a
// hard-stubbed fetch. Simulate provider acceptance followed by a lost response.
const oldFetch=globalThis.fetch;
const oldEnv={VERCEL_ENV:process.env.VERCEL_ENV,JARDIN_CAMPAIGN_MODE:process.env.JARDIN_CAMPAIGN_MODE,JARDIN_CAMPAIGN_ORIGIN:process.env.JARDIN_CAMPAIGN_ORIGIN};
const provider=new Map();
globalThis.fetch=async (url,options)=>{
  assert.equal(url,"https://api.resend.com/emails");
  const key=options.headers["Idempotency-Key"];
  assert(JSON.parse(options.body).html.includes("Code im Shop öffnen"));
  const previous=provider.get(key);
  if(!previous){
    provider.set(key,options.body);
    throw new Error("test: response lost after provider acceptance");
  }
  assert.equal(previous,options.body);
  return new Response(JSON.stringify({id:"synthetic-provider-acceptance"}),{status:200});
};
Object.assign(process.env,{VERCEL_ENV:"production",JARDIN_CAMPAIGN_MODE:"live",JARDIN_CAMPAIGN_ORIGIN:"https://euro-perfume-inky.vercel.app",RESEND_API_KEY:"fake-key"});
try{
  const first=await claim(2,false);
  assert.equal(first.delivery,"queued");
  await sql.query("UPDATE europerfume_internal.jardin_outbox SET lease_until=now()-interval '1 second' WHERE user_id=2");
  const retry=await claim(2,false);
  assert.equal(retry.percent,first.percent);
  assert.equal(retry.delivery,"sent");
  assert.equal(provider.size,1);
}finally{
  globalThis.fetch=oldFetch;
  Object.assign(process.env,oldEnv);
  delete process.env.RESEND_API_KEY;
}
for(let i=2;i<=64;i++)assert.equal((await claim(i,false)).status,"awarded");
assert.deepEqual(await claim(66,false),{status:"sold-out"});
const {rows}=await sql.query('SELECT a.user_id,a.percentage,a.code,p."expiresAt" AS expires,c."endsAt" AS ends,m.body,m.html,m.subject,m.captured_at,m.accepted_at,m.provider_id FROM europerfume_internal.jardin_award a JOIN europerfume_internal.jardin_outbox m USING(user_id) JOIN public."PromoCode" p ON p.code=a.code JOIN public."CouponPolicy" c ON c.code=a.code');
const counts={5:0,10:0,15:0};
for(const r of rows){
  counts[r.percentage]++;
  if(r.user_id===2){ assert.equal(r.body,""); assert.equal(r.html,""); }
  else {assert(r.body.includes(r.code)); assert(r.html.includes(r.code));}
  assert(new RegExp(r.percentage+" ?%").test(r.subject));
  if(r.user_id===2){
    assert.equal(r.captured_at,null);
    assert(r.accepted_at);
    assert.equal(r.provider_id,"synthetic-provider-acceptance");
  }else{
    assert(r.captured_at);
    assert.equal(r.accepted_at,null);
    assert.equal(r.provider_id,null);
  }
  assert.equal(r.expires,null);
  assert.equal(r.ends,null);
}
assert.deepEqual(counts,{5:50,10:10,15:5});
assert.equal(new Set(rows.map(r=>r.code)).size,65);
const redeem = () => sql.query('UPDATE europerfume_internal.jardin_award SET redeemed_at=now() WHERE user_id=1 AND redeemed_at IS NULL');
const attempts=await Promise.all(Array.from({length:12},redeem));
assert.equal(attempts.reduce((sum,r)=>sum+r.affectedRows,0),1);
await sql.close();
console.log("Jardin SQL + real award/outbox functions (embedded Postgres): disabled and wrong-target refusals, registration/verification/no marketing, repeated claim, exact finite 65-tier inventory, hold/reload, signup and verified-login transfer, expiry return, network limits, captured email for each exact tier, provider retry with one stable key/payload, no expiry, single redemption: PASS");
