import React, { FC } from "react";
import { cn } from "../../lib/utils";
import { ReviewForm, ReviewsList, Title } from ".";
import { ProductDTO } from "../../services/dto/product.dto";
import type { reviewExtended } from "./reviews-list";
import { useTranslations } from "next-intl";

type Props = {
  product: Pick<ProductDTO, "id"> & { reviews: reviewExtended[] };
  className?: string;
};

export const ReviewsComponent: FC<Props> = ({ product, className }) => {
  const t = useTranslations("Reviews");
  // const { reviews, ...rest } = product;
  // const reviewsWithProduct = product.reviews.map((review) => ({
  //   ...review,
  //   product: rest,
  // }));
  return (
    <div id="reviews" className={cn("px-4 md:px-0", className)}>
      {product.reviews.length > 0 ? (
        <>
          <Title text={t("title")} size="lg" className="font-semibold my-7 !text-xl md:!text-2xl" />
          <ReviewsList
            reviews={product.reviews}
            className="mb-10"
          />
        </>
      ) : (
        <Title
          text={t("noReviews")}
          size="lg"
          className="font-semibold my-7 !text-xl md:!text-2xl"
        />
      )}

      <ReviewForm productId={product.id} />
    </div>
  );
};
