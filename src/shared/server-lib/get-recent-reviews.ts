import "server-only";
import { cache } from "react";
import { unstable_cache } from "next/cache";
import { prisma } from "@/prisma/prisma-client";

export interface RecentReviewDTO {
  id: number;
  text: string;
  rating: number;
  createdAt: string;
  authorName: string;
  product: { id: number; name: string; brand: { name: string } };
}

const loadRecentReviews = unstable_cache(
  async (): Promise<RecentReviewDTO[]> => {
    const reviews = await prisma.review.findMany({
      where: { productId: { not: null } },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: 6,
      select: {
        id: true,
        text: true,
        rating: true,
        createdAt: true,
        user: { select: { fullName: true } },
        product: { select: { id: true, name: true, brand: { select: { name: true } } } },
      },
    });
    return reviews.flatMap(({ user, product, createdAt, ...review }) =>
      product
        ? [{ ...review, product, createdAt: createdAt.toISOString(), authorName: user.fullName.trim().split(/\s+/)[0] }]
        : [],
    );
  },
  ["storefront-recent-reviews-v1"],
  { revalidate: 300 },
);

export const getRecentReviews = cache(async (): Promise<RecentReviewDTO[]> => {
  try {
    return await loadRecentReviews();
  } catch (error) {
    // Keep errors out of the data cache; the section can retry on its next render.
    console.error("Error fetching recent reviews:", error);
    return [];
  }
});
