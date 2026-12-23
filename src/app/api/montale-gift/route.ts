import { NextResponse } from "next/server";
import { prisma } from "@/prisma/prisma-client";
import { getUserSession } from "@/src/shared/server-lib/get-user-session";
import { montaleGiftState } from "@/src/shared/server-lib/montale-gift";

export const dynamic = "force-dynamic";
export async function GET() {
  const headers = { "Cache-Control": "private, no-store" };
  try {
    const session = await getUserSession();
    const account = session ? await prisma.user.findUnique({ where: { id: Number(session.id) }, select: { email: true, verified: true } }) : null;
    return NextResponse.json({ state: await montaleGiftState(account?.verified ? account.email : null) }, { headers });
  } catch {
    return NextResponse.json({ state: "off" }, { status: 503, headers });
  }
}
