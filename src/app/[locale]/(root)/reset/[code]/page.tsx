import { prisma } from "@/prisma/prisma-client";
import { isUsablePasswordReset } from "@/src/shared/server-lib/password-reset-store";
import { Container, ResetForm } from "@/src/shared/components";
import { redirect } from "next/navigation";

export const metadata = { robots: { index: false, follow: false }, referrer: "no-referrer" as const };

export default async function ProfilePage({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  const code = (await params).code;

  if (!await isUsablePasswordReset(prisma, code)) redirect("/not-auth");

  return (
    <Container className="flex justify-center lg:justify-start my-10">
      <ResetForm code={code} />
    </Container>
  );
}
