import { Suspense } from "react";
import { headers } from "next/headers";
import { SecretBoxHomeBanner } from "@/src/shared/components/shared/secret-box-home-banner";
import { HomePriceProvider } from "@/src/shared/components/shared/home-price-note";
import { persianGoldGiftState } from "@/src/shared/server-lib/persian-gold-gift";
import { montaleGiftState } from "@/src/shared/server-lib/montale-gift";
import "./home.css";
import { FragranceQuiz } from "@/src/shared/components/shared/fragrance-quiz";
import { HomeCatalog } from "@/src/shared/components/shared/home-catalog";
import { getHomeCatalog } from "@/src/shared/server-lib/get-home-catalog";
import {
  Carusel,
  TopBar,
  ProductsSelection,
  StoriesCarousel,
} from "@/src/shared/components/shared";
import { RecentReviews } from "@/src/shared/components/shared/recent-reviews";
import { getDiscountedItems } from "@/src/shared/server-lib/get-discouted-items";
import { getNewProducts } from "@/src/shared/server-lib/get-new-products";
import { getPopularProducts } from "@/src/shared/server-lib/get-popular-products";
import { jardinSettings } from "@/src/shared/server-lib/jardin-campaign";
import { getHeroPromotions } from "@/src/shared/server-lib/get-hero-promotion";
import { getWeekFragrances } from "@/src/shared/server-lib/get-active-day-fragrance";
import { getSlides } from "@/src/shared/server-lib/get-slides";
import { getStories } from "@/src/shared/server-lib/get-stories";
import { Slide, SlideImage } from "@prisma/client";
import { getTranslations } from "next-intl/server";
export const dynamic = "force-dynamic";
export default async function Home() {
  const [slides, stories, catalog, heroPromotions, dayFragrances, persianGoldState, montaleState] = await Promise.all([getSlides(), getStories(), getHomeCatalog(), getHeroPromotions(), getWeekFragrances(), persianGoldGiftState().catch(() => "off"), montaleGiftState().catch(() => "off")]);

  const t = await getTranslations("Home");
  // Put the standalone poster first even before hydration on a phone.
  // The live viewport remains authoritative for playback and rotation.
  const initialMobile = /\b(?:iPhone|iPod|Mobile)\b/i.test((await headers()).get("user-agent") ?? "");
  const topSlides = slides.filter((s) => s.location === 1) as (Slide & {
    images: SlideImage[];
  })[];
  const bottomSlides = slides.filter((s) => s.location === 2) as (Slide & {
    images: SlideImage[];
  })[];
  return (
    <HomePriceProvider><div className="storefront-home bg-white">
      <Carusel lead jardinCampaign={Boolean(jardinSettings())} initialMobile={initialMobile} persianGoldGift={persianGoldState === "eligible"} montaleGift={montaleState === "eligible"} blackFriday slides={topSlides} dayFragrances={dayFragrances} />
      <TopBar />
      <Suspense fallback={null}>
        <ProductsSelection
          getFunction={getNewProducts}
          title={t("newProducts")}
          className="col-span-2 lg:col-span-4 my-10"
        />
      </Suspense>
      {heroPromotions.length > 0 && (
        <div id="home-offers" className="home-section">
          <Carusel slides={[]} promotions={heroPromotions} placement="offers" />
        </div>
      )}
      <FragranceQuiz />
      <Suspense fallback={null}>
        <ProductsSelection
          getFunction={getPopularProducts}
          title={t("popularProducts")}
          className="my-10"
        />
      </Suspense>
      <SecretBoxHomeBanner />
      <Suspense fallback={null}>
        <ProductsSelection
          getFunction={getDiscountedItems}
          title={t("discountedProducts")}
          className="my-10"
        />
      </Suspense>
      <HomeCatalog initialPage={catalog} />
      <StoriesCarousel items={stories} />
      <Carusel slides={bottomSlides} />
      <Suspense fallback={null}>
        <RecentReviews />
      </Suspense>
    </div></HomePriceProvider>
  );
}

