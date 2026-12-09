"use client";

import React, { FC, useState } from "react";
import { cn } from "@/src/lib/utils";
import Image from "next/image";
import { Separator } from "../ui";
import { SocialMediaBar } from "./social-media-bar";
import { links } from "@/src/shared/services/constants";
import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/src/i18n/navigation";
import { CookieSettingsButton } from "./cookie-settings-button";

const trustpilotProfile = "https://de.trustpilot.com/review/europerfume.eu";
const trustpilotCollector = "https://widget.trustpilot.com/trustboxes/56278e9abfbbba0bdcd568bc/index.html?templateId=56278e9abfbbba0bdcd568bc&businessunitId=6a10b7aeced2c156ae7916bb#locale=de-DE&styleHeight=52px&styleWidth=100%25";

function TrustpilotReviewCollector({ ru }: { ru: boolean }) {
  const [shown, setShown] = useState(false);
  return (
    <section aria-label={ru ? "Отзывы о магазине" : "Shop-Bewertungen"} className="mt-8 w-full max-w-xl rounded-lg border border-neutral-200 px-4 py-4">
      <h2 className="text-sm font-semibold">Trustpilot</h2>
      <p className="mt-1 text-xs text-neutral-600">
        {ru ? "При загрузке виджета браузер подключается к Trustpilot." : "Beim Laden des Widgets wird eine Verbindung zu Trustpilot aufgebaut."}
      </p>
      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
        <a href={trustpilotProfile} className="font-medium underline underline-offset-4">
          {ru ? "Оценить магазин на Trustpilot" : "Shop auf Trustpilot bewerten"}
        </a>
        <button type="button" aria-expanded={shown} onClick={() => setShown(!shown)} className="min-h-9 rounded border border-neutral-300 px-2.5 text-xs hover:bg-neutral-50">
          {shown ? (ru ? "Скрыть виджет" : "Widget ausblenden") : (ru ? "Загрузить виджет" : "Widget laden")}
        </button>
      </div>
      {shown && <iframe
        title="Trustpilot Review Collector"
        src={trustpilotCollector}
        referrerPolicy="no-referrer"
        sandbox="allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox"
        className="mt-3 block h-[60px] w-full border-0"
      />}
    </section>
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
      <TrustpilotReviewCollector ru={locale === "ru"} />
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
