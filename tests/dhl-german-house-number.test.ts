import assert from "node:assert/strict";
import { test } from "node:test";
import { normalizeDhlGermanHouseNumber as normalize } from "../src/shared/lib/dhl-german-house-number";
test("separates a duplicate street with German abbreviation only when the street matches", () => {
  assert.equal(normalize("Muster-Ries-Straße", "muster-ries-str. 23"), "23");
  assert.equal(normalize("Musterstraße", "Muster Str., 17a"), "17a");
  assert.equal(normalize("Straße des 17. Juni", "Straße des 17. Juni 51"), "51");
});
test("preserves legitimate house suffixes, ranges and slash numbers", () => {
  for (const n of ["23", "23a", "23 A", "23-25", "23/2"]) assert.equal(normalize("Musterstraße", n), n);
  assert.equal(normalize("Musterstraße", "23–25"), "23-25");
});
test("does not infer a different street, missing or ambiguous number", () => {
  for (const n of [null, "", "Andere Str. 23", "Musterstraße 23 24", "Musterstraße", "Haus 23", "23a27", "23<script>"]) assert.equal(normalize("Musterstraße", n), null);
  assert.equal(normalize("", "23"), null);
});

test("preserves a Bavarian half-house number with its separating space", () => {
  for (const n of ["5 1/2", "140 1/2", "51/2"]) assert.equal(normalize("Musterstraße", n), n);
  assert.equal(normalize("Musterstraße", "Muster Str. 5 1/2"), "5 1/2");
  for (const n of ["Andere Str. 5 1/2", "5 1/2 4", "5 1/0", "5 1/2<script>"]) assert.equal(normalize("Musterstraße", n), null);
});
