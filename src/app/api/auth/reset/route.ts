import { prisma } from "@/prisma/prisma-client";
import { completePasswordReset } from "@/src/shared/server-lib/password-reset-service";
import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";
export async function PATCH(req: NextRequest) {
  try {
    const code = req.nextUrl.searchParams.get("code");
    const data = await req.json();
    if (!await completePasswordReset(prisma, code, data?.password)) {
      return NextResponse.json({ message: "Invalid or expired reset request" }, { status: 400 });
    }
    return NextResponse.redirect(new URL("/?reseted", req.url), 303);
  } catch {
    console.error("[RESET_PASSWORD] Password reset request failed");
    return NextResponse.json({message:"Unable to reset password"},{status:503});
  }
}
