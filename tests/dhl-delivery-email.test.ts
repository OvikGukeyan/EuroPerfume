import { test } from "node:test";
import assert from "node:assert/strict";
import { renderToStaticMarkup } from "react-dom/server";
import { deliveryEmailStage, hasShipmentEmail, nextCarrierStatus } from "../src/shared/lib/dhl-delivery-email";
import { TrackingNotificationTemplate } from "../src/shared/components/shared/email-templates/tracking-notification-template";

test("only exact carrier acceptance/delivery qualifies; late scans do not undo delivery", () => {
  assert.equal(deliveryEmailStage("pre-transit"), null);
  assert.equal(deliveryEmailStage("failure"), null);
  assert.equal(deliveryEmailStage("transit"), "in_transit");
  assert.equal(deliveryEmailStage("delivered"), "delivered");
  assert.equal(nextCarrierStatus("transit", "pre-transit"), "transit");
  assert.equal(nextCarrierStatus("delivered", "failure"), "delivered");
  assert.equal(nextCarrierStatus("failure", "transit"), "transit");
});
test("manual order without a real email does not qualify", () => {
  for (const invalid of [""," ","x@y","a@b.de,c@d.de","x\n@y.de"]) assert.equal(hasShipmentEmail(invalid), false);
  assert.equal(hasShipmentEmail(" name@example.com "), true);
});
test("each branded stage renders one direct DHL link with independent checkmarks", () => {
  for (const [stage, checks] of [["prepared",1],["in_transit",2],["delivered",3]] as const) {
    const html = renderToStaticMarkup(TrackingNotificationTemplate({ orderId: 1, trackingNumber: "123456789012", stage }));
    for (const label of ["Bestätigt","Versandt","Zugestellt","EURO PERFUME","piececode=123456789012"]) assert.ok(html.includes(label));
    assert.equal(html.match(/✓/g)?.length, checks);
    assert.doesNotMatch(html,/#FFF0BB|#FFE28A|#DCF3DE/i);
    assert.match(html,/ep-lifecycle-editorial-masthead\.png/);
    assert.equal(html.includes("DHL meldet:"), stage==="delivered");
  }
});
