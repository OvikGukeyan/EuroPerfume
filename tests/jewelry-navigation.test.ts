import assert from "node:assert/strict";
import test from "node:test";
import { jewelryResultsAnchor, jewelryResultsHref } from "../src/shared/lib/jewelry-navigation";

test("the catalog and each department link target the same visible result section",()=>{
  assert.equal(jewelryResultsAnchor,"jewelry-results");
  assert.deepEqual(jewelryResultsHref(),{pathname:"/jewelry",query:undefined,hash:jewelryResultsAnchor});
  assert.deepEqual(jewelryResultsHref({category:"rings"}).query,{category:"rings"});
  assert.deepEqual(jewelryResultsHref({category:"sunglasses"}).query,{category:"sunglasses"});
  assert.deepEqual(jewelryResultsHref({section:"jewelry"}).query,{section:"jewelry"});
  assert.deepEqual(jewelryResultsHref({section:"accessories"}).query,{section:"accessories"});
});
