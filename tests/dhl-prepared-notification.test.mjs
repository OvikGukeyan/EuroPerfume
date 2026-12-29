import assert from "node:assert/strict";
import {test} from "node:test";
import fs from "node:fs";
import ts from "typescript";
import {hasShipmentEmail} from "../src/shared/lib/dhl-delivery-email.ts";

const source=fs.readFileSync("src/shared/server-lib/dhl-prepared-notification.ts","utf8");
const js=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
const input={shipmentId:7,orderId:123,trackingNumber:"FIXTURE-TRACK",items:[{name:"Fixture scent",quantity:1}]};
function fixture(email, providerId="provider-fixture", match=true){
 let claim=false, sends=[], writes=[];
 const prisma={$transaction:async f=>f({
  $queryRaw:async(strings,...args)=>{assert.deepEqual(args,[7,123,"FIXTURE-TRACK"]);assert.match(strings.join("?"),/o\."trackingCode"=s\."shipmentNo"/);assert.match(strings.join("?"),/s\.status='CREATED'/);assert.match(strings.join("?"),/o\.status <> 'CENCELLED'/);return match?[{email}]:[];},
  $executeRaw:async(strings,...args)=>{assert.match(strings.join("?"),/ON CONFLICT \(shipment_id,stage\) DO NOTHING/);assert.deepEqual(args,[7]);if(claim)return 0;claim=true;return 1;},
 }),$executeRaw:async(strings,...args)=>{assert.match(strings.join("?"),/stage='prepared'/);writes.push(args);return 1;}};
 const sendDhlDeliveryMail=async mail=>{sends.push(mail);return providerId;};
 const requires={"server-only":{},"@/prisma/prisma-client":{prisma},"@/src/shared/lib/dhl-delivery-email":{hasShipmentEmail},"./dhl-delivery-mailer":{sendDhlDeliveryMail}};
 const mod={exports:{}};new Function("module","exports","require",js)(mod,mod.exports,p=>requires[p]);
 return {notify:mod.exports.notifyDhlPreparedShipment,sends,writes};
}
test("prepared mail uses persisted recipient, unique stage, and stores provider acceptance",async()=>{
 const qa=fixture(" customer@example.test ");await qa.notify(input);await qa.notify(input);
 assert.deepEqual(qa.sends,[{...input,email:"customer@example.test",stage:"prepared"}]);assert.deepEqual(qa.writes,[["provider-fixture",7]]);
});
test("missing/invalid email or non-current shipment is not mailed",async()=>{
 for(const qa of [fixture(""),fixture("not-email"),fixture("customer@example.test",null,false)]){await qa.notify(input);assert.equal(qa.sends.length,0);assert.equal(qa.writes.length,0);}
});
test("uncertain provider result keeps the claim and never blindly resends",async()=>{
 const qa=fixture("customer@example.test",null);await assert.rejects(qa.notify(input),/DHL_PREPARED_MAIL_UNCONFIRMED/);await qa.notify(input);assert.equal(qa.sends.length,1);assert.equal(qa.writes.length,0);
});

test("prepared provider request uses the new stage idempotency key and truthful subject",async()=>{
 const mailSource=fs.readFileSync("src/shared/server-lib/dhl-delivery-mailer.ts","utf8");
 const compiled=ts.transpileModule(mailSource,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
 const requests=[];const fakeFetch=async(url,options)=>{requests.push({url,...options});return requests.length===1?{ok:false,status:503}:{ok:true,json:async()=>({id:"provider-fixture"})};};
 const mod={exports:{}};const dependencies={"server-only":{},"@react-email/render":{render:async node=>JSON.stringify(node)},"@/src/shared/components/shared/email-templates/tracking-notification-template":{TrackingNotificationTemplate:data=>data}};
 // Isolated fixture: no environment key, external fetch or real provider call.
 new Function("module","exports","require","fetch","process","setTimeout",compiled)(mod,mod.exports,p=>dependencies[p],fakeFetch,{env:{RESEND_API_KEY:"fake"}},cb=>cb());
 assert.equal(await mod.exports.sendDhlDeliveryMail({...input,email:"customer@example.test",stage:"prepared"}),"provider-fixture");
 assert.equal(requests.length,2);
 for(const request of requests){const body=JSON.parse(request.body);assert.deepEqual(body.to,["customer@example.test"]);assert.equal(body.subject,"EURO PERFUME — Ihre Versandinformationen");assert.equal(request.headers["Idempotency-Key"],"ep-dhl-7-prepared");assert.equal(JSON.parse(body.html).trackingNumber,"FIXTURE-TRACK");}
 assert.equal(requests[0].body,requests[1].body);
});
