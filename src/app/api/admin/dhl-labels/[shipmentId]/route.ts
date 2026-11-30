import { prisma } from "@/prisma/prisma-client";
import { getUserSession } from "@/src/shared/server-lib/get-user-session";
import { serveDhlLabel } from "@/src/shared/lib/dhl-label-access";

export const dynamic = "force-dynamic";

export async function GET(_request: Request, props: { params: Promise<{ shipmentId: string }> }) {
  const [{ shipmentId }, user] = await Promise.all([props.params, getUserSession()]);
  return serveDhlLabel({
    user,
    ownerId: process.env.DHL_LABEL_OWNER_USER_ID,
    trustedAdminId: process.env.DHL_LABEL_TRUSTED_ADMIN_USER_ID,
    shipmentId,
    lookup: id => prisma.shipment.findFirst({
      where: { id, carrier: "DHL", status: { not: "CANCELED" } },
      select: { shipmentNo: true, payload: true },
    }),
  });
}
