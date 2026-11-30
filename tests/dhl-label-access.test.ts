import assert from "node:assert/strict";
import { test } from "node:test";
import PDFDocument from "pdfkit";
import { canCreateDhlShipment, decodeDhlLabel, dhlLabelHref, getDhlOrderControls, serveDhlLabel } from "../src/shared/lib/dhl-label-access";

async function fixture() {
  const pdf = new PDFDocument({ size: "A6" });
  const chunks: Buffer[] = [];
  const bytes = new Promise<Buffer>((resolve, reject) => {
    pdf.on("data", chunk => chunks.push(chunk));
    pdf.on("end", () => resolve(Buffer.concat(chunks)));
    pdf.on("error", reject);
  });
  pdf.fontSize(14).text("TEST PDF — not a shipment");
  pdf.end();
  const secret = await bytes;
  return { secret, payload: { items: [{ shipmentNo: "SYNTHETIC", label: { b64: secret.toString("base64") } }] } };
}

test("only the configured current admin can download; auth precedes record lookup", async () => {
  for (const user of [null, { id: 25, role: "USER" }, { id: 42, role: "USER" }, { id: 25, role: "ADMIN" }]) {
    const result = await serveDhlLabel({
      user, ownerId: "42", shipmentId: "8",
      lookup: async () => { throw Error("lookup before authorization"); },
    });
    assert.equal(result.status, 403);
    assert.equal(result.headers.get("cache-control"), "private, no-store");
  }
  assert.equal((await serveDhlLabel({
    user: { id: 42, role: "ADMIN" }, shipmentId: "8",
    lookup: async () => { throw Error("missing configuration must deny"); },
  })).status, 403);
});

test("old stored JSON and new object both serve the same A6 printable PDF", async () => {
  const { secret, payload } = await fixture();
  for (const stored of [JSON.stringify(payload), payload]) {
    const result = await serveDhlLabel({
      user: { id: 42, role: "ADMIN" }, ownerId: "42", shipmentId: "8",
      lookup: async id => {
        assert.equal(id, 8);
        return { shipmentNo: "SYNTHETIC", payload: stored };
      },
    });
    assert.equal(result.status, 200);
    assert.equal(result.headers.get("content-type"), "application/pdf");
    assert.equal(result.headers.get("content-disposition"), 'inline; filename="DHL-8.pdf"');
    assert.equal(result.headers.get("cache-control"), "private, no-store");
    assert.deepEqual(Buffer.from(await result.arrayBuffer()), secret);
  }
  assert.equal(dhlLabelHref(8), "/api/admin/dhl-labels/8");
});

test("rejects misbound shipments, bad payloads and invalid identifier without lookup", async () => {
  const { payload } = await fixture();
  assert.equal(decodeDhlLabel(payload, "OTHER"), null);
  assert.equal(decodeDhlLabel("not json", "SYNTHETIC"), null);
  assert.equal((await serveDhlLabel({
    user: { id: 42, role: "ADMIN" }, ownerId: "42", shipmentId: "8e0",
    lookup: async () => { throw Error("invalid identifier reached lookup"); },
  })).status, 404);
});

test("the order keeps creation for dashboard admins without sharing stored label links", () => {
  const owner = { id: 42, role: "ADMIN" };
  const admin = { id: 25, role: "ADMIN" };
  const customer = { id: 42, role: "USER" };
  for (const user of [owner, admin]) {
    assert.equal(canCreateDhlShipment(user), true);
    assert.deepEqual(getDhlOrderControls(user, "42", undefined), {
      show: true, hasShipment: false, labelUrl: undefined,
    });
  }
  assert.deepEqual(getDhlOrderControls(owner, "42", 8), {
    show: true, hasShipment: true, labelUrl: dhlLabelHref(8),
  });
  for (const ownerId of ["42", undefined]) {
    assert.deepEqual(getDhlOrderControls(admin, ownerId, 8), {
      show: true, hasShipment: true, labelUrl: undefined,
    });
  }
  for (const user of [customer, null]) {
    assert.equal(canCreateDhlShipment(user), false);
    assert.deepEqual(getDhlOrderControls(user, "42", 8), {
      show: false, hasShipment: false, labelUrl: undefined,
    });
  }
});

test("the explicitly trusted second admin can print; guests, demoted accounts and other admins still cannot", async () => {
  const { secret, payload } = await fixture();
  const owner = { id: 42, role: "ADMIN" };
  const trusted = { id: "25", role: "ADMIN" };
  for (const user of [owner, trusted]) {
    assert.equal(getDhlOrderControls(user, "42", 8, "25").labelUrl, dhlLabelHref(8));
    const result = await serveDhlLabel({
      user, ownerId: "42", trustedAdminId: "25", shipmentId: "8",
      lookup: async () => ({ shipmentNo: "SYNTHETIC", payload }),
    });
    assert.equal(result.status, 200);
    assert.equal(result.headers.get("cache-control"), "private, no-store");
    assert.equal(result.headers.get("content-disposition"), 'inline; filename="DHL-8.pdf"');
    assert.deepEqual(Buffer.from(await result.arrayBuffer()), secret);
  }
  for (const user of [null, { id: 25, role: "USER" }, { id: 26, role: "ADMIN" }]) {
    assert.equal(getDhlOrderControls(user, "42", 8, "25").labelUrl, undefined);
    assert.equal((await serveDhlLabel({
      user, ownerId: "42", trustedAdminId: "25", shipmentId: "8",
      lookup: async () => { throw Error("untrusted caller reached lookup"); },
    })).status, 403);
  }
  for (const wrong of [undefined, "", "25,26", "*"]) {
    assert.equal(getDhlOrderControls(trusted, "42", 8, wrong).labelUrl, undefined);
  }
  assert.equal(getDhlOrderControls(trusted, undefined, 8, "25").labelUrl, undefined);
});
