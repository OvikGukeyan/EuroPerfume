"use client";

import { type FC } from "react";
import { cn } from "@/src/lib/utils";
import Image from "next/image";
import { Separator } from "../ui";
import { SocialMediaBar } from "./social-media-bar";
import { links } from "@/src/shared/services/constants";
import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/src/i18n/navigation";
import { CookieSettingsButton } from "./cookie-settings-button";

const trustpilotProfile = "https://de.trustpilot.com/review/europerfume.eu";

function TrustpilotReviewLink({ ru }: { ru: boolean }) {
  return (
    <a
      href={trustpilotProfile}
      className="mt-6 inline-flex min-h-11 max-w-full flex-wrap items-center gap-x-2 gap-y-1 self-start rounded-md border border-emerald-800/35 px-3 py-2 text-sm leading-snug text-neutral-900 transition-colors hover:border-emerald-800 hover:bg-emerald-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
    >
      <span>{ru ? "Оставить отзыв на" : "Bewerten auf"}</span>
      <span className="inline-flex items-center gap-1 font-semibold">
        <svg aria-hidden="true" viewBox="0 0 24 24" width="18" height="18" className="shrink-0 text-[#00a878]" fill="currentColor">
          <path d="M12 1.6 14.7 9h8l-6.4 4.7 2.5 7.7L12 16.7l-6.8 4.7 2.5-7.7L1.3 9h8z" />
        </svg>
        Trustpilot
      </span>
    </a>
  );
}

type Props = {
  className?: string;
};

export const Footer: FC<Props> = ({ className }) => {
  const t = useTranslations("Footer");
  const locale = useLocale() as "ru" | "de";

  return (
    <div
      className={cn("storefront-footer flex flex-col p-5 md:p-10 border-t bg-white", className)}
    >
      <SocialMediaBar className="py-10" />
      <Separator className="my-10" />

      <div className="flex flex-col gap-10 justify-between ">
        <Image src="/assets/logo.png" width={120} height={40} alt="logo" />
        <div className="grid grid-cols-2 md:grid-cols-3 gap-x-8 gap-y-4 px-0 md:px-5">
          {links.map((link) => (
            <Link key={link.href} href={link.href}>
              <h3 className="text-sm text-neutral-600 hover:text-black">{link.label[locale]}</h3>
            </Link>
          ))}
        </div>
      </div>
      <TrustpilotReviewLink ru={locale === "ru"} />
      <div className="flex flex-col items-start justify-between gap-5 mt-10">
        <Link href="/withdrawal" className="rounded-md bg-gray-900 px-5 py-3 font-semibold text-white">
          {locale === "ru" ? "Отказаться от договора" : "Vertrag widerrufen"}
        </Link>
        <CookieSettingsButton />
        <p className="text-xs text-slate-600">
          {t("brandNotice")}
        </p>
        <p className="text-sm">© {new Date().getFullYear()} EURO PERFUME. {locale === "ru" ? "Все права защищены." : "Alle Rechte vorbehalten."}</p>
      </div>
    </div>
  );
};
