import { catalogDraftProductIds, fullBottleInclude, withBottleOptions } from "../lib/full-bottle";
import { outsideCatalogArchive } from "../lib/catalog-archive";
import "server-only";
import { cache } from "react";
import { unstable_cache } from "next/cache";
import { prisma } from "@/prisma/prisma-client";
import { Brand, Prisma, ProductGroup, ProductVariation, Review } from "@prisma/client";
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

const POPULAR_CARD_COUNT = 16;

const publicDecant = {
  ...outsideCatalogArchive,
  id: { notIn: catalogDraftProductIds },
  available: true,
  bottleParentId: null,
  productGroup: { onTap: true },
} satisfies Prisma.ProductWhereInput;

const productInclude = {
  variations: { where: { available: true } },
  productGroup: true,
  fullBottles: fullBottleInclude,
  reviews: true,
  brand: true,
} satisfies Prisma.ProductInclude;

type PopularProduct = Prisma.ProductGetPayload<{ include: typeof productInclude }>;

async function completePopularSelection(products: PopularProduct[], rankedIds: number[]) {
  const productById = new Map(products.map((product) => [product.id, product]));
  const selected = rankedIds
    .flatMap((id) => {
      const product = productById.get(id);
      return product ? [product] : [];
    })
    .slice(0, POPULAR_CARD_COUNT);
  const missing = POPULAR_CARD_COUNT - selected.length;

  // The daily top-24 snapshot can include bottles or hidden products. Fill from
  // the next genuinely ordered decants, filtering eligibility before the limit.
  if (missing > 0) {
    const next = await prisma.orderItem.groupBy({
      by: ["productId"],
      where: {
        productId: { notIn: selected.map(({ id }) => id) },
        product: publicDecant,
      },
      _sum: { quantity: true },
      orderBy: [{ _sum: { quantity: "desc" } }, { productId: "asc" }],
      take: missing,
    });
    const extraIds = next.map(({ productId }) => productId);
    if (extraIds.length > 0) {
      const extras = await prisma.product.findMany({
        where: { AND: [publicDecant, { id: { in: extraIds } }] },
        include: productInclude,
      });
      const extrasById = new Map(extras.map((product) => [product.id, product]));
      for (const id of extraIds) {
        const product = extrasById.get(id);
        if (product) selected.push(product);
      }
    }
  }

  return selected.map((product) => ({
    ...withBottleOptions(product),
    discountPrice: product.discountPrice?.toNumber() ?? null,
    price: product.price.toNumber(),
  }));
}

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
        products: { where: publicDecant, include: productInclude },
      },
    });

    const popularProductIds = await getPopularProductIds();

    if (existingPopularProducts) {
      return await completePopularSelection(existingPopularProducts.products, popularProductIds);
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
        products: { where: publicDecant, include: productInclude },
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

    return await completePopularSelection(newPopularProducts?.products ?? [], popularProductIds);
  } catch (error) {
    console.error("Error fetching popular products:", error);
    return [];
  }
});
