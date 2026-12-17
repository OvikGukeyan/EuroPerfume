import { isSecretBox } from "@/src/shared/lib/secret-box";
import { outsideCatalogArchive, isArchivedCatalogProduct } from "@/src/shared/lib/catalog-archive";
import { prisma } from "@/prisma/prisma-client";
import { publicBottle, fragranceName, catalogDraftProductIds, isCatalogDraftProduct } from "@/src/shared/lib/full-bottle";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import {
  BreadcrumbComponent,
  ChooseProductForm,
  Container,
  RecentlyViewed,
  ReviewsComponent,
} from "@/src/shared/components";
import { ProductRecommendations } from "@/src/shared/components/shared/product-recommendations";

export default async function Product({
  params,searchParams,
}: {
  params: Promise<{ id: string; locale:string }>;
  searchParams: Promise<{bottle?:string}>;
}) {
  const productId = Number((await params).id);
  if (isCatalogDraftProduct(productId) || isArchivedCatalogProduct(productId)) return notFound();
  const product = await prisma.product.findFirst({
    where: { id: productId, ...outsideCatalogArchive },
    include: {
      fullBottles: {where:{id:{notIn:catalogDraftProductIds},...outsideCatalogArchive},select:{id:true,volume:true,price:true,discountPrice:true,promotionExcluded:true,imageUrl:true,stockPieces:true,allowBackorder:true,available:true,dayOfferStartsAt:true,dayOfferEndsAt:true,translations:{select:{language:true,activeIngredients:true}}}},
      productGroup: true,
      variations: {
        where: {
          available: true,
        },
      },
      aromas: true,
      classification: true,
      effect: true,
      purpose: true,
      skinType: true,
      packagingFormat: true,
      finish: true,
      applicationMethod: true,
      texture: true,
      formula: true,
      productNotes: {
        include: {
          note: true,
        },
      },
      brand: true,
      translations: true,
      category: true,
    },
  });

  if (!product) {
    return notFound();
  }

  if(product.bottleParentId) redirect("/"+(await params).locale+"/product/"+product.bottleParentId+"?bottle="+product.id);
  const {fullBottles,...base}=product;
  const bottles=[...(product.productGroupId===31 ? [product] : []), ...fullBottles].map(publicBottle).sort((a,b)=>a.ml-b.ml);
  const relatedReviews=await prisma.review.findMany({where:{productId:{in:[product.id,...fullBottles.map(b=>b.id)]}},include:{user:{select:{fullName:true}},reply:true}});
  const requested=Number((await searchParams).bottle);
  const safeProduct = {
    ...base,
    name: fragranceName(base.name),
    imageUrl: isSecretBox(base.id) ? ["/discovery/box/closed-studio.jpg", "/assets/products/secret-parfum-box-8x2.webp"] : base.imageUrl,
    reviews:relatedReviews,
    price: product.price.toNumber(),
    discountPrice: product.discountPrice?.toNumber() || null,
  };

  return (
    <Container className="flex flex-col mb-10 p-0 md:p-4">
      <BreadcrumbComponent
        className="mx-4 mb-4 md:mx-0"
        productBrand={product.brand}
        productName={safeProduct.name}
        productCategory={product.category}
        productGroup={product.productGroup}
      />
      <ChooseProductForm key={product.id+":"+requested} product={safeProduct} bottles={bottles} initialBottleId={requested} />
      <Suspense fallback={null}>
        <ProductRecommendations searchParams={safeProduct} />
      </Suspense>
      <ReviewsComponent className="my-8" product={safeProduct} />
      <RecentlyViewed excludeId={product.id} />
    </Container>
  );
}
