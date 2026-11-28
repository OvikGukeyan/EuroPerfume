import test from "node:test";
import assert from "node:assert/strict";
import {stageYehwangLookbook} from "../scripts/stage-yehwang-lookbook";
const copy={ru:"Тест",de:"Test"};
const row={supplierSku:"A-1",styleId:"1",category:"earrings",brand:"Test",title:copy,description:copy,material:copy,option:copy,color:copy,photos:["/assets/jewelry/image.webp"],price:100,stock:8};
test("stage a supplier file, with no wholesale or stock in show-only data",()=>{
 const r=stageYehwangLookbook([row,row,{...row,supplierSku:"A-2"},{...row,supplierSku:"B",category:"clothes"}],()=>true);
 assert.equal(r.models,1);assert.equal(r.variants,2);assert.equal(r.sameDuplicates.length,1);assert.equal(r.excluded.length,1);
 assert.deepEqual(Object.keys(r.catalog[0].variants[0]),["sku","option","color","photos"]);
});
test("held variants are not emitted for contradictory, absent or inaccessible data",()=>{
 assert.equal(stageYehwangLookbook([row,{...row,brand:"Conflict"}],()=>true).variants,0);
 assert.equal(stageYehwangLookbook([row],()=>false).variants,0);
 assert.equal(stageYehwangLookbook([{...row,supplierSku:"0606359-552",category:"scarves"}],()=>true).variants,0);
});
