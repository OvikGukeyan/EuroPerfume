import "server-only";
import { prisma } from "@/prisma/prisma-client";
import { readMontaleGiftState } from "./montale-gift-allocation";

export async function montaleGiftState(accountEmail: string | null = null) {
  return readMontaleGiftState(prisma,accountEmail);
}
