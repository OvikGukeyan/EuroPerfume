import fs from 'node:fs';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {test} from 'node:test';
import {PGlite} from '@electric-sql/pglite';
import ts from 'typescript';
const require=createRequire(import.meta.url);
const root=new URL('../',import.meta.url);
const read=path=>fs.readFileSync(new URL(path,root),'utf8');
function load(path,deps={}){
 const result=ts.transpileModule(read(path),{compilerOptions:{esModuleInterop:true,module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.ReactJSX,strict:true},reportDiagnostics:true});
 assert.deepEqual(result.diagnostics,[]);const m={exports:{}};
 new Function('require','module','exports',result.outputText)(k=>Object.hasOwn(deps,k)?deps[k]:require(k),m,m.exports);return m.exports;
}
const sqlTag=s=>s.map((v,i)=>i===0?v:'$'+i+v).join('');
test('private delivery correction and label attempt serialize safely',async()=>{
 const db=new PGlite();const oldFlag=process.env.ORDER_DELIVERY_ADDRESS_EDIT_ENABLED;
 try{
 await db.exec(`SET TIME ZONE 'UTC'; CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role; CREATE SCHEMA IF NOT EXISTS europerfume_internal;
 CREATE TABLE public."Order"(id int PRIMARY KEY,"updatedAt" timestamp NOT NULL,status text NOT NULL,"shippingMethod" text NOT NULL,"deliveryCountry" text NOT NULL,"trackingCode" text,"deliveryAddress" text,"deliveryHouseNumber" text,"deliveryZip" text,"deliveryCity" text,invoice_byte_shadow text,payment_shadow text);
 CREATE TABLE public."Shipment"(id int PRIMARY KEY,"orderId" int,status text);
 CREATE TABLE public."OrderFulfillment"("orderId" int PRIMARY KEY,"shippedConfirmedAt" timestamptz);
 INSERT INTO public."Order" VALUES(1,'2026-12-22 12:00:00','NEW','BILLING_ADDRESS','DEU',null,'Musterstraße','Muster Str. 23','88471','Testort','UNCHANGED_PDF','UNCHANGED_PAYMENT');`);
 await db.exec(read('supabase/migrations/20261222133000_private_shipping_address_edit.sql'));
 let auditFailure=false;
 const wrapper=conn=>({
  $queryRaw:(s,...v)=>conn.query(sqlTag(s),v).then(r=>r.rows),
  $executeRaw:(s,...v)=>auditFailure&&s[0].includes('INSERT INTO europerfume_internal.delivery_address_audit')?Promise.reject(Error('mock audit unavailable')):conn.query(sqlTag(s),v).then(r=>r.affectedRows),
  order:{
   findUnique:({where})=>conn.query('SELECT * FROM public."Order" WHERE id=$1',[where.id]).then(r=>r.rows[0]??null),
   update:({where,data})=>conn.query(`UPDATE public."Order" SET "deliveryAddress"=$2,"deliveryHouseNumber"=$3,"deliveryZip"=$4,"deliveryCity"=$5,"updatedAt"="updatedAt"+interval '1 second' WHERE id=$1`,[where.id,data.deliveryAddress,data.deliveryHouseNumber,data.deliveryZip,data.deliveryCity]).then(()=>({id:where.id}))
  }
 });
 const prisma={...wrapper(db),$transaction:fn=>db.transaction(tx=>fn(wrapper(tx)))};
 const coreDeps={'server-only':{},'@/prisma/prisma-client':{prisma}};
 const guard=load('src/shared/server-lib/shipping-order-guard.ts',coreDeps),helper=load('src/shared/lib/dhl-german-house-number.ts');
 const validation=load('src/shared/lib/delivery-address-edit.ts',{zod:require('zod'),'./dhl-german-house-number':helper});
 let who={id:'42',role:'ADMIN'};
 const action=load('src/app/delivery-address-actions.ts',{...coreDeps,'@/src/shared/server-lib/get-user-session':{getUserSession:async()=>who},'@/src/shared/server-lib/shipping-order-guard':guard,'@/src/shared/lib/delivery-address-edit':validation,'@/src/shared/lib/dhl-german-house-number':helper}).editOrderDeliveryAddress;
 const initial='2026-12-22T12:00:00.000Z',updated='2026-12-22T12:00:01.000Z';
 const version=new Date(initial),body={orderId:1,updatedAt:initial,street:'Neue Straße',house:'23a',zip:'88471',city:'Testort',reason:'Kundekorrektur'};
 assert.equal(validation.deliveryAddressEditSchema.safeParse({...body,house:'5 1/2'}).success,true);
 assert.equal(validation.deliveryAddressEditSchema.safeParse({...body,house:'Andere Str. 5 1/2'}).success,false);
 const row=async()=> (await db.query('SELECT * FROM public."Order" WHERE id=1')).rows[0];
 process.env.ORDER_DELIVERY_ADDRESS_EDIT_ENABLED='no';assert.deepEqual(await action(body),{ok:false,error:'UNAVAILABLE'});
 process.env.ORDER_DELIVERY_ADDRESS_EDIT_ENABLED='yes';who={id:'5',role:'USER'};
 assert.deepEqual(await action(body),{ok:false,error:'FORBIDDEN'});who={id:'42',role:'ADMIN'};
 for(const bad of [{...body,house:'Neue Str. 23'},{...body,zip:'8e471'},{...body,billing:'changed'},{...body,street:'Musterstraße\n1'}])assert.deepEqual(await action(bad),{ok:false,error:'INVALID_INPUT'});
 const attempt=await guard.reserveDhlLabel(1,version);assert.equal(attempt.ok,true);
 assert.deepEqual(await action(body),{ok:false,error:'LOCKED'});
 assert.deepEqual(await guard.reserveDhlLabel(1,version),{ok:false,error:'DHL_ATTEMPT_PENDING'});
 await guard.markDhlUnconfirmed(1,attempt.token);
 assert.deepEqual(await action(body),{ok:false,error:'LOCKED'});
 assert.deepEqual(await guard.reserveDhlLabel(1,version),{ok:false,error:'DHL_RESULT_UNCONFIRMED'});
 await assert.rejects(prisma.$transaction(tx=>guard.releaseDhlLabel(tx,1,'a6021751-421e-4761-a7cc-9dad9828dc90')));
 await prisma.$transaction(tx=>guard.releaseDhlLabel(tx,1,attempt.token)); // explicit synthetic fixture recovery, not app action
 auditFailure=true;
 assert.deepEqual(await action(body),{ok:false,error:'UNAVAILABLE'});
 assert.equal((await row()).deliveryAddress,'Musterstraße');
 auditFailure=false;
 assert.deepEqual(await action(body),{ok:true,changed:true});
 const saved=await row();assert.equal(saved.deliveryAddress,'Neue Straße');assert.equal(saved.invoice_byte_shadow,'UNCHANGED_PDF');assert.equal(saved.payment_shadow,'UNCHANGED_PAYMENT');
 assert.deepEqual(await action(body),{ok:false,error:'STALE'});
 assert.deepEqual(await guard.reserveDhlLabel(1,version),{ok:false,error:'DHL_STALE_ADDRESS'});
 const audit=(await db.query('SELECT * FROM europerfume_internal.delivery_address_audit')).rows;
 assert.equal(audit.length,1);assert.equal(audit[0].actor_user_id,42);assert.equal(audit[0].old_address.deliveryAddress,'Musterstraße');assert.equal(audit[0].new_address.deliveryHouseNumber,'23a');
 await db.exec(`INSERT INTO public."Shipment" VALUES(1,1,'CREATED')`);
 assert.deepEqual(await action({...body,updatedAt:updated}),{ok:false,error:'LOCKED'});
 assert.equal((await db.query("SELECT has_table_privilege('authenticated','europerfume_internal.delivery_address_audit','SELECT') AS x")).rows[0].x,false);
 assert.equal((await db.query("SELECT has_table_privilege('anon','europerfume_internal.dhl_label_attempt','SELECT') AS x")).rows[0].x,false);
 }finally{if(oldFlag===undefined)delete process.env.ORDER_DELIVERY_ADDRESS_EDIT_ENABLED;else process.env.ORDER_DELIVERY_ADDRESS_EDIT_ENABLED=oldFlag;await db.close();}
});
