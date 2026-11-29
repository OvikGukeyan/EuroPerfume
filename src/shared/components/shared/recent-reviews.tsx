import { getTranslations } from "next-intl/server";
import { cn } from "../../lib/utils";
import { getRecentReviews } from "../../server-lib/get-recent-reviews";
import { RecentReviewsList } from "./recent-reviews-list";

export async function RecentReviews({ className }: { className?: string }) {
  const [reviews, t] = await Promise.all([getRecentReviews(), getTranslations("RecentReviews")]);
  if (!reviews.length) return null;

  return (
    <section className={cn("home-section home-reviews", className)}>
      <div className="home-section-heading">
        <div><p className="home-eyebrow">EURO PERFUME</p><h2>{t("title")}</h2></div>
      </div>
      <RecentReviewsList reviews={reviews} />
    </section>
  );
}
