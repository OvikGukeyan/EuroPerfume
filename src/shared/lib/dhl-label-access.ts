type LabelUser = { id: string | number; role: string };

export function isDhlLabelOwner(user: LabelUser | null, ownerId?: string) {
  return Boolean(ownerId && /^[1-9]\d*$/.test(ownerId) &&
    user?.role === "ADMIN" && String(user.id) === ownerId);
}

export function canCreateDhlShipment(user: LabelUser | null) {
  return user?.role === "ADMIN";
}

export function getDhlOrderControls(
  user: LabelUser | null,
  ownerId: string | undefined,
  shipmentId: number | undefined,
) {
  const canCreate = canCreateDhlShipment(user);
  return {
    show: canCreate,
    hasShipment: canCreate && shipmentId !== undefined,
    labelUrl: shipmentId !== undefined && isDhlLabelOwner(user, ownerId)
      ? dhlLabelHref(shipmentId)
      : undefined,
  };
}

export function dhlLabelHref(shipmentId: number) {
  return `/api/admin/dhl-labels/${shipmentId}`;
}

type DhlLabelPayload = { items?: { shipmentNo?: string; label?: { b64?: string } }[] };

export function decodeDhlLabel(payload: unknown, shipmentNo: string): Uint8Array | null {
  if (!shipmentNo) return null;
  try {
    const data: DhlLabelPayload | null = typeof payload === "string" ? JSON.parse(payload) : payload;
    if (!Array.isArray(data?.items)) return null;
    const item = data.items.find(item => item?.shipmentNo === shipmentNo);
    const value = item?.label?.b64;
    if (typeof value !== "string" || value.length > 6_000_000) return null;
    const b64 = value.replace(/^data:application\/pdf;base64,/, "");
    if (!/^JVBERi0[A-Za-z0-9+/]*={0,2}$/.test(b64)) return null;
    const bytes = Buffer.from(b64, "base64");
    return bytes.subarray(0, 5).toString("ascii") === "%PDF-" ? Uint8Array.from(bytes) : null;
  } catch { return null; }
}

const privateHeaders = { "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" };

export async function serveDhlLabel({
  user, ownerId, shipmentId, lookup,
}: {
  user: LabelUser | null;
  ownerId?: string;
  shipmentId: string;
  lookup: (id: number) => Promise<{ shipmentNo: string; payload: unknown } | null>;
}) {
  if (!isDhlLabelOwner(user, ownerId)) return new Response(null, { status: 403, headers: privateHeaders });
  const id = Number(shipmentId);
  if (!/^[1-9]\d*$/.test(shipmentId) || !Number.isSafeInteger(id)) {
    return new Response(null, { status: 404, headers: privateHeaders });
  }
  const shipment = await lookup(id);
  const label = shipment && decodeDhlLabel(shipment.payload, shipment.shipmentNo);
  if (!label) return new Response(null, { status: 404, headers: privateHeaders });
  return new Response(label, {
    headers: {
      ...privateHeaders,
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="DHL-${id}.pdf"`,
      "Referrer-Policy": "no-referrer",
      "X-Robots-Tag": "noindex, nofollow",
    },
  });
}
