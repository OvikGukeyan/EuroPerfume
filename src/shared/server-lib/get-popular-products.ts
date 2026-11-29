import { fullBottleInclude, withBottleOptions } from "../lib/full-bottle";
import "server-only";
import { cache } from "react";
import { unstable_cache } from "next/cache";
import { prisma } from "@/prisma/prisma-client";
import { Brand, ProductGroup, ProductVariation, Review } from "@prisma/client";
import { SafeProduct } from "../services/dto/product.dto";

export interface SelectedProductDTO extends SafeProduct {
  variations: ProductVariation[];
  productGroup: ProductGroup;
  reviews: Review[];
  brand: Brand;
}

const getPopularProductIds = unstable_cache(async () => {
  const rows = await prisma.orderItem.groupBy({
    by: ["productId"],
    _sum: { quantity: true },
    orderBy: [{ _sum: { quantity: "desc" } }, { productId: "asc" }],
    take: 24,
  });
  return rows.map(({ productId }) => productId);
}, ["storefront-popular-product-ids-v1"], { revalidate: 300 });

export const getPopularProducts = cache(async (): Promise<SelectedProductDTO[]> => {
  try {
    const today = new Date();
    const startOfDay = new Date(
      today.getFullYear(),
      today.getMonth(),
      today.getDate()
    );

    const existingPopularProducts = await prisma.popularProducts.findFirst({
      where: { date: startOfDay },
      include: {
        products: {
          where: { available: true, bottleParentId: null, productGroup: { onTap: true } },
          include: {
            variations: {
              where: {
                available: true,
              },
            },
            productGroup: true,
            fullBottles: fullBottleInclude,
            reviews: true,
            brand: true,
          },
        },
      },
    });

    const popularProductIds = await getPopularProductIds();

    if (existingPopularProducts) {
      const safeProducts = popularProductIds
        .map((id) => existingPopularProducts.products.find((p) => p.id === id))
        .filter(
          (p): p is (typeof existingPopularProducts.products)[number] => !!p
        )
        .map((product) => ({
          ...withBottleOptions(product),
          discountPrice: product.discountPrice?.toNumber() ?? null,
          price: product.price.toNumber(),
        }));
      return safeProducts;
    }

    const availableProducts = await prisma.product.findMany({
      where: {
        id: { in: popularProductIds },
        available: true,
        bottleParentId: null,
      },
      select: { id: true },
    });
    await prisma.$transaction([
      prisma.popularProducts.deleteMany(),
      prisma.popularProducts.create({
        data: {
          date: startOfDay,
          products: { connect: availableProducts },
        },
      }),
    ]);
    const newPopularProducts = await prisma.popularProducts.findFirst({
      where: { date: startOfDay },
      include: {
        products: {
          where: { available: true, bottleParentId: null, productGroup: { onTap: true } },
          include: {
            variations: {
              where: {
                available: true,
              },
            },
            productGroup: true,
            fullBottles: fullBottleInclude,
            reviews: true,
            brand: true,
          },
        },
      },
    });

    await prisma.$transaction([
      prisma.product.updateMany({
        data: { isBestseller: false },
      }),
      prisma.product.updateMany({
        where: { id: { in: popularProductIds } },
        data: { isBestseller: true },
      }),
    ]);

    if (!newPopularProducts) return [];

    const safeProducts = popularProductIds
      .map((id) => newPopularProducts.products.find((p) => p.id === id))
      .filter((p): p is (typeof newPopularProducts.products)[number] => !!p)
      .map((product) => ({
        ...withBottleOptions(product),
        discountPrice: product.discountPrice?.toNumber() ?? null,
        price: product.price.toNumber(),
      }));

    return safeProducts || [];
  } catch (error) {
    console.error("Error fetching popular products:", error);
    return [];
  }
});
