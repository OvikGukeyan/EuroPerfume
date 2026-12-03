import { Footer, Header } from "@/src/shared/components";
import type { Metadata } from "next";
import { Suspense } from "react";
import { publicJewelryStyles } from "@/src/shared/lib/jewelry-preview";
import { useLocale } from "next-intl";
import { AssistantPreview } from "../assistant-preview/preview";
import "../assistant-preview/style.css";
import { BackToTop } from "@/src/shared/components/shared/back-to-top";

export const metadata: Metadata = {
  title: "Euro Perfume",
  description: "EURO PERFUME – Designer- und Nischendüfte, Duftabfüllungen und Probierkollektionen. Versand innerhalb Deutschlands und der EU.",
};

export default function HomeLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const locale=useLocale();
  return (
    <div className="flex flex-col min-h-screen">
      <Suspense fallback={<div>Loading...</div>}>
        <Header accessoryCategories={[...new Set(publicJewelryStyles.map(s=>s.category))]} className="sticky top-0 z-50 bg-white" />
      </Suspense>

      <div className="flex-grow">
        {children}
      </div>

      <Footer />
      <BackToTop />
      <AssistantPreview language={locale==="de"?"de":"ru"} live />
    </div>
  );
}
