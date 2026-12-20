import test from "node:test";
import assert from "node:assert/strict";
import { isJardinSameOrigin } from "../src/shared/lib/jardin-request";

const host = "https://euro-perfume-inky.vercel.app";
const check = (headers: Record<string,string>) => isJardinSameOrigin(new Headers(headers),host);

test("accepts exact explicit origin or verified same-origin Safari referrer when Origin is absent",()=>{
  assert.equal(check({origin:host,"sec-fetch-site":"same-origin"}),true);
  assert.equal(check({referer:host+"/de"}),true);
  assert.equal(check({referer:host+"/ru","sec-fetch-site":"same-origin"}),true);
  assert.equal(check({"sec-fetch-site":"same-origin","x-jardin-locale":"de"}),true);
});
test("rejects foreign, opaque, missing, or contradictory provenance",()=>{
  assert.equal(check({}),false);
  assert.equal(check({"x-jardin-locale":"de"}),false);
  assert.equal(check({"sec-fetch-site":"same-origin"}),false);
  assert.equal(check({"sec-fetch-site":"same-site","x-jardin-locale":"de"}),false);
  assert.equal(check({origin:"null","sec-fetch-site":"same-origin","x-jardin-locale":"de"}),false);
  assert.equal(check({origin:"null",referer:host+"/de"}),false);
  assert.equal(check({origin:"https://other.invalid",referer:host+"/de"}),false);
  assert.equal(check({referer:host+".other.invalid/de"}),false);
  assert.equal(check({referer:"not a URL"}),false);
  assert.equal(check({referer:host+"/de","sec-fetch-site":"cross-site"}),false);
  assert.equal(check({referer:host+"/de","sec-fetch-site":"same-site"}),false);
});
