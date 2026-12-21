import Link from "next/link";
import {prisma} from "@/prisma/prisma-client";
import {getUserSession} from "@/src/shared/server-lib/get-user-session";
import {jardinSettings} from "@/src/shared/server-lib/jardin-campaign";
import {CopyJardinCode} from "./copy-code";
import {notFound} from "next/navigation";

export const dynamic = "force-dynamic";
export const metadata = { title:"Dein Jardin-Gutschein", robots:{index:false,follow:false} };

export default async function JardinVoucherPage({params}: {params: Promise<{locale: string}>}){
  const ru=(await params).locale==="ru";
  const cfg=jardinSettings();
  const preview=process.env.VERCEL_ENV==="preview" || cfg?.mode==="staging";
  if (!cfg && !preview) notFound();
  let code:string|null=null;
  let signedIn=false;
  if (cfg?.mode==="live") {
    const session=await getUserSession();
    const id=Number(session?.id);
    if(Number.isSafeInteger(id) && id>0){
      signedIn=true;
      const [owned]=await prisma.$queryRaw<{code:string}[]>`
        SELECT a.code FROM europerfume_internal.jardin_award a
        JOIN public."User" u ON u.id=a.user_id JOIN public."PromoCode" p ON p.code=a.code
        WHERE a.user_id=${id} AND u.verified IS NOT NULL AND p."isActive" AND a.redeemed_at IS NULL
      `;
      code=owned?.code??null;
    }
  }
  return <main className="mx-auto my-12 max-w-lg space-y-4 bg-[#f6f3eb] p-6 text-center">
    <p className="text-sm tracking-widest">EURO PERFUME · JARDIN DES PARFUMS</p>
    <h1 className="text-3xl font-semibold">{ru ? "Ваш промокод" : "Dein Gutscheincode"}</h1>
    <CopyJardinCode code={code} preview={preview} signedIn={signedIn} ru={ru}/>
    <Link className="inline-block underline" href={ru ? "/ru" : "/de"}>{ru ? "В магазин" : "Zum Shop"}</Link>
  </main>;
}
