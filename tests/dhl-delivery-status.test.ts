import assert from "node:assert/strict";
import { test } from "node:test";
import { deliveryStatusText, readDhlDeliveryStatus } from "../src/shared/lib/dhl-delivery-status";
const id = "0123456789012345678901";
const sample = (statusCode: string, shipmentId = id) => ({
  shipments: [{ id: shipmentId, status: { statusCode, description: "<script>", location: "private" } }],
});

test("only explicit carrier codes for the matching shipment are accepted", () => {
  for (const code of ["pre-transit", "transit", "failure", "delivered"]) assert.equal(readDhlDeliveryStatus(sample(code), id), code);
  assert.equal(readDhlDeliveryStatus(sample("delivered", "012345678999"), id), null);
  assert.equal(readDhlDeliveryStatus(sample("unknown"), id), null);
  assert.equal(readDhlDeliveryStatus(sample("delivered"), "x&sender=other"), null);
  assert.equal(readDhlDeliveryStatus({ shipments: [...sample("delivered").shipments, ...sample("transit").shipments] }, id), null);
  assert.equal(readDhlDeliveryStatus({ error: "quota" }, id), null);
});

test("a carrier problem or missing scan is not a delivered event", () => {
  assert.equal(deliveryStatusText("pre-transit", false), "Erster DHL-Scan steht noch aus");
  assert.equal(deliveryStatusText("failure", true), "DHL сообщает о проблеме с доставкой");
});
