"use client";

import React, { FC } from "react";
import { cn } from "@/src/lib/utils";
import Image from "next/image";
import { Separator } from "../ui";
import { SocialMediaBar } from "./social-media-bar";
import { links } from "@/src/shared/services/constants";
import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/src/i18n/navigation";
import { CookieSettingsButton } from "./cookie-settings-button";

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
          <a
            href="https://de.trustpilot.com/review/europerfume.eu"
            className="text-sm text-neutral-600 hover:text-black hover:underline"
          >
            {locale === "ru" ? "Отзывы о магазине на Trustpilot" : "Shop-Bewertungen auf Trustpilot"}
          </a>
        </div>
      </div>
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
