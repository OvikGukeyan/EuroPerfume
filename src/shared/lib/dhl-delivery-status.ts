export type DhlDeliveryStatus = "pre-transit" | "transit" | "delivered" | "failure";

export const isDhlTrackingNumber = (value: string) => /^[A-Za-z0-9]{10,39}$/.test(value);

export function isDhlDeliveryStatus(value: unknown): value is DhlDeliveryStatus {
  return value === "pre-transit" || value === "transit" || value === "delivered" || value === "failure";
}

export function readDhlDeliveryStatus(data: unknown, tracking: string): DhlDeliveryStatus | null {
  if (!isDhlTrackingNumber(tracking) || !data || typeof data !== "object" || !("shipments" in data) || !Array.isArray(data.shipments)) return null;
  const matches = data.shipments.filter((entry) => entry?.id === tracking);
  if (matches.length !== 1) return null;
  const status: unknown = matches[0]?.status?.statusCode;
  return isDhlDeliveryStatus(status) ? status : null;
}

export function deliveryStatusText(status: DhlDeliveryStatus, ru: boolean) {
  switch (status) {
    case "pre-transit": return ru ? "Ожидает первого сканирования DHL" : "Erster DHL-Scan steht noch aus";
    case "transit": return ru ? "В пути" : "Unterwegs";
    case "delivered": return ru ? "Доставлено" : "Zugestellt";
    case "failure": return ru ? "DHL сообщает о проблеме с доставкой" : "DHL meldet ein Zustellproblem";
  }
}
