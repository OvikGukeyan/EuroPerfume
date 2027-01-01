import assert from "node:assert/strict";
import fs from "node:fs";
import {PGlite} from "@electric-sql/pglite";
import ts from "typescript";
import {createRequire} from "node:module";
import * as offer from "../src/shared/lib/subscriber-offer.ts";
import * as template from "../src/shared/lib/newyear-newsletter-template.ts";
import * as config from "../src/shared/lib/newyear-newsletter-config.ts";

const sql=await PGlite.create();
await sql.exec(`
CREATE TABLE public."CouponPolicy" (code text PRIMARY KEY,kind text NOT NULL,
 "perUserLimit" int NOT NULL DEFAULT 1,"globalLimit" int,"startsAt" timestamp,
 "endsAt" timestamp,"validDaysAfterVerification" int,
 CONSTRAINT "CouponPolicy_kind_check" CHECK (
 kind IN ('WELCOME','PER_ACCOUNT','UNLIMITED') OR
 (code ~ '^EPDEC10-[0-9A-F]{20}$' AND kind ~ '^SUBSCRIBER:[1-9][0-9]*$')
 ));
INSERT INTO public."CouponPolicy" (code,kind) VALUES ('WELCOME10','WELCOME'),('GENERAL','PER_ACCOUNT'),('EPDEC10-0123456789ABCDEF1234','SUBSCRIBER:12');`);
await sql.exec(fs.readFileSync("supabase/migrations/20261220132000_jardin_coupon_policy_kind.sql","utf8"));
await sql.query('INSERT INTO public."CouponPolicy" (code,kind,"globalLimit") VALUES ($1,$2,1)',["JARDIN-0123456789ABCDEF1234","JARDIN:12"]);
const created=new Date("2026-12-01T10:00:00Z");
const before=new Date("2026-12-25T10:00:00Z");
const after=new Date("2026-12-26T14:00:00Z");
const users=[
 {id:1,email:"anna@example.test",fullName:"Anna Müller",createdAt:created,verified:before,accountConsent:{marketingConfirmedAt:before,marketingWithdrawnAt:null}},
 {id:2,email:"withdraw@example.test",fullName:"Wanda",createdAt:created,verified:before,accountConsent:{marketingConfirmedAt:before,marketingWithdrawnAt:null}},
 {id:3,email:"unknown@example.test",fullName:"ba-123456",createdAt:created,verified:before,accountConsent:{marketingConfirmedAt:before,marketingWithdrawnAt:null}},
 {id:4,email:"unverified@example.test",fullName:"Test",createdAt:created,verified:null,accountConsent:{marketingConfirmedAt:before,marketingWithdrawnAt:null}},
 {id:5,email:"new@example.test",fullName:"New",createdAt:created,verified:before,accountConsent:{marketingConfirmedAt:after,marketingWithdrawnAt:null}},
 {id:6,email:"no-consent@example.test",fullName:"No Consent",createdAt:created,verified:before,accountConsent:{marketingConfirmedAt:null,marketingWithdrawnAt:null}},
];
const deliveries=[],promos=new Map(),calls=[];
let campaign=null,admin=true;
function audienceMatch(user,w){
 return (w.id===undefined||w.id===user.id)&&(w.email===undefined||w.email===user.email)
  &&user.verified&&user.accountConsent.marketingConfirmedAt
  &&user.accountConsent.marketingWithdrawnAt===null;
}
const matches=(r,w)=>Object.entries(w).every(([k,v])=>r[k]===v);
const prisma={
 user:{
  findMany:async({where,take})=>users.filter(u=>audienceMatch(u,where)).slice(0,take).map(u=>({id:u.id})),
  count:async({where})=>users.filter(u=>audienceMatch(u,where)).length,
  findFirst:async({where})=>users.find(u=>audienceMatch(u,where))??null
 },
 marketingCampaign:{
  findUnique:async({where})=>campaign?.id===where.id?campaign:null,
  create:async({data})=>{campaign=data;for(const x of data.deliveries.create)deliveries.push({id:"row-"+x.userId,campaignId:data.id,userId:x.userId,status:"QUEUED"});return campaign;}
 },
 marketingDelivery:{
  groupBy:async({where})=>Object.entries(deliveries.filter(r=>matches(r,where)).reduce((acc,r)=>(acc[r.status]=(acc[r.status]||0)+1,acc),{})).map(([status,count])=>({status,_count:{_all:count}})),
  findMany:async({where,take})=>deliveries.filter(r=>matches(r,where)).slice(0,take),
  updateMany:async({where,data})=>{const rows=deliveries.filter(r=>matches(r,where));rows.forEach(r=>Object.assign(r,data));return {count:rows.length};},
  update:async({where,data})=>{const row=deliveries.find(r=>matches(r,where));Object.assign(row,data);return row;}
 },
 promoCode:{
  create:({data})=>Promise.resolve().then(()=>{assert(!promos.has(data.code));promos.set(data.code,{...data,isActive:true});}),
  updateMany:async({where,data})=>{const m=promos.get(where.code);if(m)Object.assign(m,data);}
 },
 couponPolicy:{create:({data:d})=>sql.query('INSERT INTO public."CouponPolicy" (code,kind,"perUserLimit","globalLimit","startsAt","endsAt") VALUES ($1,$2,$3,$4,$5,$6)',[d.code,d.kind,d.perUserLimit,d.globalLimit,d.startsAt,d.endsAt])},
 $transaction:async(p)=>Promise.all(p),
 $queryRaw:(q,...v)=>sql.query(q.map((s,i)=>i===0?s:`$${i}${s}`).join(""),v).then(r=>r.rows)
};
const requireLocal=createRequire(import.meta.url);
const result=ts.transpileModule(fs.readFileSync("src/app/api/admin/newyear-offer/route.ts","utf8"),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
const module={exports:{}};
new Function("require","module","exports",result)(name=>{
 if(name==="next/server")return {NextResponse:{json:(data,options)=>Response.json(data,options)}};
 if(name==="@prisma/client")return {Prisma:{PrismaClientKnownRequestError:class extends Error{}},UserRole:{ADMIN:"ADMIN",USER:"USER"}};
 if(name==="@/prisma/prisma-client")return {prisma};
 if(name==="@/src/shared/server-lib/get-user-session")return {getUserSession:async()=>({role:admin?"ADMIN":"USER"})};
 if(name==="@/src/shared/server-lib/marketing-optout")return {marketingOptOutToken:i=>"token_"+i,optOutUserId:t=>Number(t.split("_")[1])};
 if(name==="@/src/shared/lib/subscriber-offer")return offer;
 if(name==="@/src/shared/lib/newyear-newsletter-template")return template;
 if(name==="@/src/shared/lib/newyear-newsletter-config")return config;
 return requireLocal(name);
},module,module.exports);
const {POST,GET}=module.exports;
const req=(action,confirmation,origin=config.NEWYEAR_ORIGIN)=>new Request(config.NEWYEAR_ORIGIN+"/api/admin/newyear-offer",{method:"POST",headers:{origin,"content-type":"application/json"},body:JSON.stringify({action,campaignId:config.NEWYEAR_CAMPAIGN_ID,confirmation,expectedEligible:4})});
const originalFetch=globalThis.fetch, originalNow=Date.now, originalKey=process.env.RESEND_API_KEY;
Date.now=()=>Date.parse(offer.NEWYEAR_OFFER.startsAt)+1000;
process.env.RESEND_API_KEY="synthetic-key-do-not-send";
globalThis.fetch=async (url,options)=>{
 assert.equal(url,"https://api.resend.com/emails");
 const body=JSON.parse(options.body);
 assert.equal(body.to.length,1); assert(body.to[0].endsWith("@example.test"));
 assert.match(body.html,/lang="de"/);assert.match(body.html,/Mindestbestellwert von 20 €/);
 calls.push({body,key:options.headers["Idempotency-Key"]});
 if(body.to[0]==="unknown@example.test")throw new Error("synthetic: ambiguous response lost");
 return Response.json({id:"fake-provider-id"});
};
try {
 admin=false;
 assert.equal((await POST(req("prepare_draft"))).status,403);
 admin=true;
 assert.equal((await POST(req("prepare_draft",undefined,"https://invalid.example.test"))).status,403);
 assert.equal((await POST(req("send_approved","SEND_NEWYEAR_15"))).status,409);
 assert.equal((await POST(req("prepare_draft"))).status,200);
 assert.equal(deliveries.length,4); assert.equal(promos.size,0); assert.equal(calls.length,0);
 assert.equal((await POST(req("prepare_draft"))).status,200);assert.equal(deliveries.length,4);
 assert.equal((await POST(req("send_approved"))).status,409);
 assert.equal((await POST(req("send_approved","SEND_NEWYEAR_15"))).status,503);
 assert.equal(promos.size,0);assert.equal(calls.length,0);
 await sql.exec(fs.readFileSync("supabase/migrations/20261226130000_christmas_coupon_policy_kind.sql","utf8"));
 await sql.exec(fs.readFileSync("supabase/migrations/20270101161047_newyear_coupon_policy.sql","utf8"));
 for(const [code,kind,accountLimit,globalLimit,starts,ends,days] of [
  ["EPNEW15-0123456789ABCDEF1234","SUBSCRIBER:0",1,1,"2026-12-26","2027-01-01",null],
  ["EPNEW15-0123456789ABCDEF1234","SUBSCRIBER:12",2,1,"2026-12-26","2027-01-01",null],
  ["EPNEW15-0123456789ABCDEF1234","SUBSCRIBER:12",1,null,"2026-12-26","2027-01-01",null],
  ["EPNEW15-0123456789ABCDEF1234","SUBSCRIBER:12",1,1,"2026-12-26",null,null],
  ["EPNEW15-0123456789ABCDEF1234","SUBSCRIBER:12",1,1,"2026-12-26","2027-01-01",7],
  ["EPNEW15-INVALID","SUBSCRIBER:12",1,1,"2026-12-26","2027-01-01",null]
 ])await assert.rejects(sql.query('INSERT INTO public."CouponPolicy" VALUES ($1,$2,$3,$4,$5,$6,$7)',[code,kind,accountLimit,globalLimit,starts,ends,days]),e=>e.code==="23514");
 users[1].accountConsent.marketingWithdrawnAt=new Date();
 const sent=await POST(req("send_approved","SEND_NEWYEAR_15"));
 assert.equal(sent.status,200);
 assert.deepEqual((await sent.json()).counts,{SENT:2,SKIPPED:1,UNKNOWN:1});
 assert.equal(promos.size,3);assert.equal(calls.length,3);
 assert.equal(calls[0].body.to[0],"anna@example.test");
 assert.match(calls[0].body.html,/Hallo Anna,/);
 assert.match(calls[1].body.html,/Hallo!.*Wir/s);
 assert.equal(calls[0].body.attachments.length,3);
 assert.match(calls[0].body.html,/content="light only"/);
 assert.equal(calls[1].body.subject,config.NEWYEAR_SUBJECT);
 assert.notEqual(calls[0].key,calls[1].key);
 const policies=(await sql.query('SELECT code,kind,"perUserLimit","globalLimit","endsAt" FROM public."CouponPolicy" WHERE code LIKE \'EPNEW15-%\' ORDER BY kind')).rows;
 assert.deepEqual(policies.map(p=>p.kind),["SUBSCRIBER:1","SUBSCRIBER:3","SUBSCRIBER:5"]);
 assert(policies.every(p=>p.perUserLimit===1&&p.globalLimit===1));
 assert.equal((await POST(req("send_approved","SEND_NEWYEAR_15"))).status,200);
 assert.equal(calls.length,3);
 Date.now=()=>Date.parse(offer.NEWYEAR_OFFER.endsAt);
 assert.equal((await POST(req("send_approved","SEND_NEWYEAR_15"))).status,409);
 assert.equal(calls.length,3);
 assert.equal((await GET()).status,200);
 console.log("Isolated SQL + mocked route: draft creates no codes or emails; migration preserves prior forms; one German personal email per eligible customer; withdrawal skipped; ambiguous transport never retries; cutoff enforced: PASS");
}finally{
 globalThis.fetch=originalFetch; Date.now=originalNow;
 if(originalKey===undefined)delete process.env.RESEND_API_KEY;else process.env.RESEND_API_KEY=originalKey;
 await sql.close();
}
