import assert from "node:assert/strict";
import {test} from "node:test";
import fs from "node:fs";
import ts from "typescript";
import * as imported from "../src/shared/lib/dhl-german-house-number.ts";
const normalizeDhlGermanHouseNumber=imported.normalizeDhlGermanHouseNumber??imported.default.normalizeDhlGermanHouseNumber;
const source=fs.readFileSync("src/app/actions.ts","utf8");
const fn=source.slice(source.indexOf("export async function dhlCreateOrder("),source.indexOf("export async function createSupply("));
const js=ts.transpileModule(fn,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
const ShippingMethods={BILLING_ADDRESS:"BILLING_ADDRESS",DIFFERENT_ADDRESS:"DIFFERENT_ADDRESS",POST_OFFICE:"POST_OFFICE",PACKSTATION:"PACKSTATION"};
function build(saved, admin={id:1,role:"ADMIN"},provider={status:400}){
 let calls=[],notifications=[],events=[],released=0,unconfirmed=0;
 let current={...saved};
 const mod={exports:{}};
 const deps={
  getUserSession: async()=>admin,
  canCreateDhlShipment: user=>user?.role==="ADMIN",
  prisma:{order:{findUnique:async({where,select})=>{assert.equal(where.id,123);assert(select.deliveryHouseNumber&&select.deliveryCountry&&select.shippingMethod);return current;}},$transaction:async f=>{const result=await f({shipment:{create:async({data})=>{events.push("shipment");current={...current,shipments:[{id:7}]};return {...data,id:7,createdAt:new Date()};}},order:{update:async({data})=>{events.push("tracking");assert.equal(data.trackingCode,"FIXTURE-TRACK");}}});events.push("committed");return result;}},
  reserveDhlLabel:async()=>({ok:true,token:"fixture"}),releaseDhlLabel:async()=>{released++},markDhlUnconfirmed:async()=>{unconfirmed++},
  normalizeDhlGermanHouseNumber,
  decodeDhlLabel:()=>null, canPrintDhlLabel:()=>false, dhlLabelHref:()=>"fixture",
  notifyDhlPreparedShipment:async(input)=>{events.push("notify");notifications.push(input);if(provider.mailFailed) throw new Error("fixture mail failure");},
  ShippingMethods,
  euCountriesAlpha3:["AUT"],
  dhlClient:{post:async(path,payload)=>{calls.push({path,payload});if(provider.reply)return provider.reply; if(provider.error)throw new Error("transport"); throw {response:provider};}},
  console:{warn:()=>{}},
 };
 new Function("module","exports",...Object.keys(deps),js)(mod,mod.exports,...Object.values(deps));
 return {execute:mod.exports.dhlCreateOrder,calls,notifications,events,counts:()=>({released,unconfirmed})};
}
const base={id:123,updatedAt:new Date(),email:"",items:[],shipments:[],deliveryFullNmae:"Fixture Buyer",deliveryAddress:"Muster-Ries-Straße",deliveryHouseNumber:"muster-ries-str. 23",deliveryZip:"12345",deliveryCity:"Teststadt",deliveryCountry:"DEU",shippingMethod:"BILLING_ADDRESS",postOffice:null,packstationNumber:null,postNumber:null,totalAmount:25};
const forged={orderId:123,country:"AUT",addressStreet:"Different Street",addressHouse:"99",shippingMethod:"PACKSTATION"};
test("DHL consumes canonical persisted domestic address instead of browser values",async()=>{
 const {execute,calls}=build(base);await execute(forged,0.1,true);
 assert.equal(calls.length,1);const s=calls[0].payload.shipments[0];
 assert.equal(s.product,"V62KP");assert.equal(s.consignee.addressHouse,"23");
 assert.equal(s.consignee.addressStreet,base.deliveryAddress);assert.equal(s.consignee.country,"DEU");assert.equal(s.details.weight.value,0.1);
});
test("missing and different prefix rejected without request",async()=>{
 for(const bad of ["","Andere Str. 23"]){const {execute,calls}=build({...base,deliveryHouseNumber:bad});const r=await execute(forged,0.1,true);assert.equal(r.error,"DHL_INVALID_HOUSE_NUMBER");assert.equal(calls.length,0);}
});
test("Packstation does not need house number and preserves its own persisted fields",async()=>{
 const {execute,calls}=build({...base,shippingMethod:"PACKSTATION",deliveryHouseNumber:"",packstationNumber:"101",postNumber:"1234567"});
 await execute(forged,0.1,true);assert.equal(calls.length,1);
 assert.equal(calls[0].payload.shipments[0].consignee.lockerID,"101");assert.equal(calls[0].payload.shipments[0].consignee.postNumber,"1234567");
 assert(!Object.hasOwn(calls[0].payload.shipments[0].consignee,"addressHouse"));
});
test("nonadmin denied without request",async()=>{
 const {execute,calls}=build(base,{id:5,role:"USER"});const r=await execute(forged,0.1,true);assert.equal(r.error,"FORBIDDEN");assert.equal(calls.length,0);
});

test("only explicit rejected shipments release their reservation; uncertain outcomes remain blocked",async()=>{
 const safe=build(base,undefined,{status:400,data:{items:[]}});
 assert.equal((await safe.execute(forged,0.1,true)).error,"DHL_CREATE_FAILED");assert.deepEqual(safe.counts(),{released:1,unconfirmed:0});
 for(const outcome of [{status:500},{status:429},{status:409},{status:400,data:{items:[{shipmentNo:"fixture"}]}},{error:true},{reply:{status:200,data:{items:[]}}}]){
  const qa=build(base,undefined,outcome);
  assert.equal((await qa.execute(forged,0.1,true)).error,"DHL_RESULT_UNCONFIRMED");
  assert.deepEqual(qa.counts(),{released:0,unconfirmed:1});
 }
});

test("DHL payload preserves the integral part and fractional suffix of a domestic address", async()=>{
 for(const house of ["5 1/2", "140 1/2"]){
  const {execute,calls}=build({...base,deliveryHouseNumber:house});
  await execute(forged,0.2,true);
  assert.equal(calls.length,1);
  const shipment=calls[0].payload.shipments[0];
  assert.equal(shipment.consignee.addressHouse,house);
  assert.equal(shipment.consignee.addressStreet,base.deliveryAddress);
  assert.equal(shipment.product,"V62KP");
 }
});

const acceptedLabel={reply:{status:200,data:{items:[{shipmentNo:"FIXTURE-TRACK"}]}}};
test("successful DHL label commits before immediate tracking notification; duplicate label blocked",async()=>{
 for(const userId of [null,5]){
  const qa=build({...base,userId,email:"customer@example.test",items:[{name:"Fixture scent",quantity:1}]},undefined,acceptedLabel);
  assert.equal((await qa.execute({...forged,email:"forged@example.test"},0.1,true)).ok,true);
  assert.deepEqual(qa.events,["shipment","tracking","committed","notify"]);
  assert.deepEqual(qa.notifications,[{shipmentId:7,orderId:123,trackingNumber:"FIXTURE-TRACK",items:[{name:"Fixture scent",quantity:1}]}]);
  assert.equal((await qa.execute(forged,0.1,true)).error,"DHL_ALREADY_CREATED");
  assert.equal(qa.calls.length,1);assert.equal(qa.notifications.length,1);
 }
});
test("failed label never notifies; failed mail does not turn a saved label into a failed booking",async()=>{
 const bad=build(base,undefined,{status:400});assert.equal((await bad.execute(forged,0.1,true)).ok,false);assert.equal(bad.notifications.length,0);
 const qa=build(base,undefined,{...acceptedLabel,mailFailed:true});
 assert.equal((await qa.execute(forged,0.1,true)).ok,true);assert.equal(qa.notifications.length,1);
 assert.equal((await qa.execute(forged,0.1,true)).error,"DHL_ALREADY_CREATED");assert.equal(qa.calls.length,1);
});
