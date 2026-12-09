import type { Prisma } from "@prisma/client";

// Permanent storefront exclusion requested by the merchant, not a stock state.
// Keep product IDs stable for order history, accounting, and old references.
export const archivedLouisVuittonProducts = [525, 526, 529, 536, 537, 540];

export function isArchivedBrand(name?: string | null): boolean {
  return typeof name === "string" && name.toLowerCase().replace(/[^a-z]/g, "") === "louisvuitton";
}

export function isArchivedCatalogProduct(id: number, brandName?: string | null): boolean {
  return archivedLouisVuittonProducts.includes(id) || isArchivedBrand(brandName);
}

export const outsideCatalogArchive = {
  NOT: [
    { id: { in: archivedLouisVuittonProducts } },
    { brand: { is: { name: { equals: "Louis Vuitton", mode: "insensitive" } } } },
  ],
} satisfies Prisma.ProductWhereInput;
