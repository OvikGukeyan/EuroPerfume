import test from "node:test";
import assert from "node:assert/strict";
import { buildOmnisendReport, collectOmnisendReport, completedHours } from "../src/shared/lib/omnisend-analytics";

const window = completedHours(new Date("2026-12-21T11:42:00Z"));
const time = "2026-12-21T10:00:00Z";
const row = { timestamp: time, marketingActivityID: "6a1f0290c33c4b68d5863cfd", sent: 5, failed: 1,
  openedUnique: 2, clickedUnique: 1, markedAsSpamUnique: 0, unsubscribedUnique: 0 };
const api = (...rows: unknown[]) => ({ reports: [{ alias: "automation-email", rows }] });
const collect = (payload: unknown) =>
  collectOmnisendReport("fake-fixture-key", window, async () => Response.json(payload));

test("reports only known automated email, in one query covering 48 completed UTC hours", () => {
  assert.deepEqual(window, { from: "2026-12-19T11:00:00.000Z", to: "2026-12-21T11:00:00.000Z" });
  const { queries } = buildOmnisendReport(window);
  assert.equal(queries.length, 1);
  assert.deepEqual(queries[0].filters.map(filter => [filter.name, filter.values.length]), [
    ["marketingActivityType", 1], ["messageChannel", 1], ["marketingActivityID", 4],
  ]);
  assert.deepEqual(queries[0].filters[0].values, ["Automation"]);
  assert.deepEqual(queries[0].filters[1].values, ["Email"]);
  assert.deepEqual(queries[0].dimensions, [{ name: "timestamp", granularity: "hour" }, { name: "marketingActivityID" }]);
});

test("uses official read-only endpoint and version; stores only approved counts", async () => {
  let calls = 0;
  const outcome = await collectOmnisendReport("fake-fixture-key", window, async (url, init) => {
    calls++;
    assert.equal(url, "https://api.omnisend.com/api/analytics/reports");
    assert.equal(init?.method, "POST");
    assert.equal(new Headers(init?.headers).get("Omnisend-Version"), "2026-03-15");
    assert.equal(new Headers(init?.headers).get("Authorization"), "Omnisend-API-Key fake-fixture-key");
    assert.equal(init?.redirect, "error");
    assert.deepEqual(JSON.parse(String(init?.body)), buildOmnisendReport(window));
    return Response.json(api({ ...row, recipient: "ignored@example.test" }));
  });
  assert.equal(calls, 1);
  assert.deepEqual(outcome, { status: "ok", rows: [{
    hour: "2026-12-21T10:00:00.000Z", workflow: "abandoned_cart", sent: 5, failed: 1,
    openedUnique: 2, clickedUnique: 1, markedAsSpamUnique: 0, unsubscribedUnique: 0,
  }] });
});

test("empty, malformed, duplicate, out-of-window and unapproved-flow reports are distinct", async () => {
  assert.deepEqual(await collect(api()), { status: "ok", rows: [] });
  for (const bad of [api(row, row), api({ ...row, failed: -1 }), api({ ...row, sent: "5" }),
    api({ ...row, marketingActivityID: "not-approved" }), api({ ...row, timestamp: window.to }), {},
    { reports: [{ alias: "wrong-report", rows: [] }] },
  ]) assert.deepEqual(await collect(bad), { status: "invalid_response" });
});

test("exposes stable failure class, never the API error payload or credential", async () => {
  for (const [status, kind] of [[400, "request"], [401, "credentials"], [403, "credentials"],
    [429, "limited"], [503, "provider"]] as const) {
    assert.deepEqual(await collectOmnisendReport("fixture", window, async () =>
      new Response("ignored provider error payload", { status })), { status: kind });
  }
  assert.deepEqual(await collectOmnisendReport("fixture", window, async () => {
    throw Error("ignored network exception");
  }), { status: "network" });
  assert.deepEqual(await collectOmnisendReport("fixture", window, async () =>
    new Response("broken json")), { status: "invalid_response" });
});
