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
function build(saved, admin={id:1,role:"ADMIN"}){
 let calls=[];
 const mod={exports:{}};
 const deps={
  getUserSession: async()=>admin,
  canCreateDhlShipment: user=>user?.role==="ADMIN",
  prisma:{order:{findUnique:async({where,select})=>{assert.equal(where.id,123);assert(select.deliveryHouseNumber&&select.deliveryCountry&&select.shippingMethod);return saved;}}},
  normalizeDhlGermanHouseNumber,
  ShippingMethods,
  euCountriesAlpha3:["AUT"],
  dhlClient:{post:async(path,payload)=>{calls.push({path,payload});throw {response:{status:400}};}},
  console:{warn:()=>{}},
 };
 new Function("module","exports",...Object.keys(deps),js)(mod,mod.exports,...Object.values(deps));
 return {execute:mod.exports.dhlCreateOrder,calls};
}
const base={id:123,email:"",items:[],shipments:[],deliveryFullNmae:"Fixture Buyer",deliveryAddress:"Muster-Ries-Straße",deliveryHouseNumber:"muster-ries-str. 23",deliveryZip:"12345",deliveryCity:"Teststadt",deliveryCountry:"DEU",shippingMethod:"BILLING_ADDRESS",postOffice:null,packstationNumber:null,postNumber:null,totalAmount:25};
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
