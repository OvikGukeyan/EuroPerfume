import { NextResponse } from "next/server";
import { persianGoldGiftState } from "@/src/shared/server-lib/persian-gold-gift";

export const dynamic = "force-dynamic";
export async function GET() {
  const headers = { "Cache-Control": "no-store" };
  try {
    return NextResponse.json({ state: await persianGoldGiftState() }, { headers });
  } catch {
    return NextResponse.json({ state: "off" }, { status: 503, headers });
  }
}
