import assert from "node:assert/strict";
import {test} from "node:test";
import {addPreviewQty,selectedPreviewVariant,setPreviewQty} from "../src/app/[locale]/(root)/jewelry/cart-preview/model";

const options=[{sku:"silver",retailBaseCents:900},{sku:"gold",retailBaseCents:1200}];
test("preview basket keeps exact option keys and merges only the same style+SKU",()=>{
 const silver=addPreviewQty([],"ring",options,"silver",2);
 const mixed=addPreviewQty(addPreviewQty(silver,"ring",options,"gold",3),"ring",options,"silver",1);
 assert.deepEqual(mixed,[{styleId:"ring",sku:"silver",qty:3},{styleId:"ring",sku:"gold",qty:3}]);
 assert.equal(selectedPreviewVariant(options,mixed[1].sku)?.retailBaseCents,1200);
 assert.deepEqual(setPreviewQty(mixed,"ring","gold",0),mixed.slice(0,1));
});
test("preview has bounded quantities and rejects nonexistent variants",()=>{
 assert.deepEqual(addPreviewQty([],"ring",options,"absent",1),[]);
 assert.deepEqual(addPreviewQty([],"ring",options,"silver",1.2),[]);
 assert.equal(addPreviewQty([],"ring",options,"silver",500)[0].qty,10);
});
