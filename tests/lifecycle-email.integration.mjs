import assert from "node:assert/strict";
import fs from "node:fs";
import {createHash} from "node:crypto";
import {createRequire} from "node:module";
import {PGlite} from "@electric-sql/pglite";
import ts from "typescript";
import * as mail from "../src/shared/lib/lifecycle-email.ts";
import * as orderability from "../src/shared/lib/orderability.ts";

const db = await PGlite.create();
await db.exec(`
 CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role;
 CREATE TABLE public."User" (id int PRIMARY KEY,email text,verified timestamptz);
 CREATE TABLE public."Cart" (id int PRIMARY KEY, token text);
 CREATE TABLE public."ProductGroup" (id int PRIMARY KEY,"onTap" bool);
 CREATE TABLE public."Product" (id int PRIMARY KEY,"productGroupId" int,available bool,"stockMl" int,"stockPieces" int,"bottleParentId" int);
 CREATE TABLE public."Order" (id int PRIMARY KEY,"userId" int,"createdAt" timestamptz);
 INSERT INTO public."User" VALUES(1,'owner@example.test',now()),(2,'other@example.test',now()),(3,'unverified@example.test',NULL), (4,'fixture2@example.test',now()), (5,'fixture3@example.test', now());
 INSERT INTO public."ProductGroup" VALUES(10,true);
 INSERT INTO public."Product" VALUES(100,10,true,0,0,NULL),(101,10,true,10,0,NULL);
 INSERT INTO public."Cart" VALUES(99,'457d9cbf-326b-44c9-8601-34e084e54e0c');
`);
await db.exec(fs.readFileSync("supabase/migrations/20261221120000_lifecycle_email.sql","utf8"));
const token="457d9cbf-326b-44c9-8601-34e084e54e0c";
const row={id:501, productId:101, quantity:2, packMl:2, secretBoxDirection:null, variationId:null, variation:null, updatedAt:new Date()};
const sku={id:101,name:"Fixture perfume",brand:{name:"Fixture brand"},productGroup:{onTap:true},available:true,stockPieces:0,stockMl:10,bottleParentId:null,imageUrl:["/assets/example.png"]};
let cart={id:99,userId:1,items:[{...row,product:sku}]};
const tag=chunks=>chunks.map((s,i)=>i===0?s:`$${i}${s}`).join("");
const adapter=pool=>({
 $queryRaw:(q,...v)=>pool.query(tag(q),v).then(r=>r.rows),
 $executeRaw:(q,...v)=>pool.query(tag(q),v).then(r=>r.affectedRows),
 cart:{findFirst:async ({where:{token}})=>(await pool.query('SELECT id FROM public."Cart" WHERE token=$1',[token])).rows[0],
       findUnique:async({where:{id}})=>cart.id===id?cart:null},
 user:{findUnique:async({where:{id}})=>(await pool.query('SELECT email,verified FROM public."User" WHERE id=$1',[id])).rows[0]},
 order:{findFirst:async({where:{userId,createdAt:{gte}}})=>(await pool.query('SELECT id FROM public."Order" WHERE "userId"=$1 AND "createdAt">=$2',[userId,gte])).rows[0]},
 product:{findFirst:async({where:{AND}})=>{
   const p=(await pool.query('SELECT * FROM public."Product" WHERE id=$1',[AND[1].id])).rows[0];
   return p ? {...sku,...p} : null;
 },findMany:async({where:{AND}})=>(await pool.query('SELECT id FROM public."Product" WHERE id=ANY($1::int[])',[AND[1].id.in])).rows},
});
const prisma={...adapter(db),$transaction:fn=>db.transaction(tx=>fn(adapter(tx)))};
const mods={
 "server-only":{}, "@/prisma/prisma-client":{prisma}, "@/src/shared/lib/lifecycle-email":mail,
 "@/src/shared/lib/orderability":orderability, "@/src/shared/lib/catalog-archive":{outsideCatalogArchive:{}},
 "@/src/shared/lib/full-bottle":{catalogDraftProductIds:[]},
};
const module={exports:{}};
const source=fs.readFileSync("src/shared/server-lib/lifecycle-email.ts","utf8");
const out=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
const require=createRequire(import.meta.url);
new Function("require","module","exports",out)(name=>mods[name]??require(name),module,module.exports);
const {requestLifecycleMail:request,cancelLifecycleRequest:cancel,runLifecycleMail:run,lifecycleMailReport:report}=module.exports;
const cartReq=(userId=1)=>({kind:"cart",locale:"de",userId,token});
const stockReq=(userId=2)=>({kind:"restock",locale:"ru",userId,productId:100});
const advance=()=>db.exec("UPDATE europerfume_internal.lifecycle_email SET eligible_at=now()-interval '1 minute' WHERE status='waiting'");
const oldFetch=globalThis.fetch;
let sent=0,ambiguous=false;
globalThis.fetch=async (url,options)=>{
 ++sent;
 assert.equal(url,"https://api.resend.com/emails");
 assert.match(options.headers["Idempotency-Key"],/^ep-lifecycle-/);
 const payload=JSON.parse(options.body);
 assert(payload.to.every(a=>a.endsWith("@example.test")));
 assert(!payload.html.includes(token));
 if(ambiguous) throw Error("synthetic transport timeout");
 return new Response(JSON.stringify({id:"synthetic-receipt"}),{status:200});
};
try {
 delete process.env.EP_LIFECYCLE_MODE;
 assert.deepEqual(await run(),{status:"disabled",counts:{}});
 Object.assign(process.env,{EP_LIFECYCLE_MODE:"capture",VERCEL_ENV:"preview",DATABASE_URL:"postgresql://test.invalid/isolated",EP_LIFECYCLE_CAPTURE_DB_SHA256:"wrong"});
 assert.equal(await request(cartReq()),"disabled");
 process.env.EP_LIFECYCLE_CAPTURE_DB_SHA256=createHash("sha256").update(process.env.DATABASE_URL).digest("hex");
 assert.equal(await request(cartReq(2)),"unavailable");
 assert.equal(await request(cartReq(3)),"no-account");
 assert.equal(await request(cartReq()),"requested");
 assert.equal(await request(cartReq()),"requested");
 assert.equal(await request(stockReq()),"requested");
 assert.deepEqual((await run()).counts,{cart:{},restock:{}});
 assert.equal(sent,0);
 assert.equal(await cancel(2,"restock",100),"ready");
 assert.equal(await request(stockReq()),"requested");
 await db.exec('UPDATE public."Product" SET "stockMl"=3 WHERE id=100');
 assert.deepEqual((await run()).counts.restock,{captured:1});
 assert.deepEqual((await run()).counts.restock,{});
 await advance();
 await db.exec('INSERT INTO public."Order" VALUES(7,1,now())');
 assert.deepEqual((await run()).counts.cart,{cancelled:1});
 await db.exec('DELETE FROM public."Order" WHERE id=7');
 assert.equal(await request(cartReq()),"requested");
 cart={...cart,items:cart.items.map(i=>({...i,quantity:4}))};
 await advance();
 assert.deepEqual((await run()).counts.cart,{cancelled:1});
 assert.equal(sent,0);
 assert.equal(await request(cartReq()),"requested");
 await advance();
 assert.deepEqual((await run()).counts.cart,{captured:1});
 assert.equal(await request(cartReq()),"cooldown");
 // Prove production never sends an older staged request, even with live credentials.
 await db.exec('UPDATE public."Product" SET "stockMl"=0 WHERE id=100');
 assert.equal(await request(stockReq(4)),"requested");
 await db.exec("UPDATE europerfume_internal.lifecycle_email SET requested_at=now()-interval '1 day' WHERE kind='restock' AND user_id=4");
 const cutoff=new Date(Date.now()-1000).toISOString().replace(/\.\d{3}Z$/,"Z");
 Object.assign(process.env,{VERCEL_ENV:"production",EP_LIFECYCLE_MODE:"live",EP_LIFECYCLE_LIVE_SINCE:cutoff,RESEND_API_KEY:"fake-key"});
 assert.equal(await request(stockReq(5)),"requested");
 await db.exec('UPDATE public."Product" SET "stockMl"=3 WHERE id=100');
 assert.deepEqual((await run()).counts.restock,{accepted:1});
 assert.equal(sent,1);
 await db.exec('UPDATE public."Product" SET "stockMl"=0 WHERE id=100');
 assert.equal(await request(stockReq(4)),"requested");
 await db.exec('UPDATE public."Product" SET "stockMl"=3 WHERE id=100');
 ambiguous=true;
 assert.deepEqual((await run()).counts.restock,{uncertain:1});
 assert.deepEqual((await run()).counts.restock,{});
 assert.equal(sent,2);
 const stats=await report();
 assert(stats.counts.some(r=>r.kind==="restock"&&r.status==="accepted"&&r.count===1));
 assert(stats.counts.some(r=>r.kind==="restock"&&r.status==="uncertain"&&r.count===1));
 assert(!JSON.stringify(stats).includes("example.test"));
 await db.exec("SET ROLE anon");
 await assert.rejects(db.query("SELECT * FROM europerfume_internal.lifecycle_email"),/permission denied/);
 await db.exec("RESET ROLE");
 console.log("Lifecycle email (isolated PostgreSQL + stubbed transport): opt-in, ownership, cancellation, restock transition, checkout/fingerprint suppression, capture isolation, rollout cutoff, duplicate/timeout suppression, aggregate report and row privacy passed.");
} finally {
 globalThis.fetch=oldFetch;
 await db.close();
}
