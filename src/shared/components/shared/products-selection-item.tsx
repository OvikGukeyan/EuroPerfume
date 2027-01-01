"use client";
import { hasPreVatPriceHistory, offerPrices, type DayOfferWindow } from "../../lib/day-offer";
import { useDayOfferClock } from "../../hooks/use-day-offer";
import "./compact-product-card.css";
import type { BottleOption } from "../../lib/full-bottle";

import { formatRetailPrice, formatUnitPrice } from "@/src/shared/lib/money";
import Image from "next/image";
import { cataloguePackshotScale } from "../../lib/catalogue-packshot-scale";
import { secretBoxMerchandisingCover } from "../../lib/secret-box-cover";
import React from "react";
import { cataloguePrice } from "../../lib/catalogue-price";
import { fragranceName } from "../../lib/full-bottle";
import { ByProductDialog } from "./by-product-dialog";
import { Heart } from "lucide-react";
import { HeartBlack } from "@/src/shared/icons";
import {
  Brand,
  PerfumeConcentration,
  ProductGroup,
  ProductVariation,
  Review,
} from "@prisma/client";
import { concentrations } from "@/../../prisma/constants";
import { useLocale } from "use-intl";
import { cn } from "../../lib/utils";
import { Rating } from "./rating";
import { calcAverageRating } from "../../lib";
import { Link } from "@/src/i18n/navigation";

interface Props {
  dayOffer?: DayOfferWindow;
  preferBottle?: boolean;
  bottles?: BottleOption[];
  id: number;
  productGroup: ProductGroup;
  name: string;
  imageUrl: string;
  available?: boolean;
  variations: ProductVariation[];
  concentration?: PerfumeConcentration;
  discountPrice?: number;
  isBestseller?: boolean;
  isFavorite: boolean;
  toggleIsFavorite: (id: number, title?:string) => void;
  reviews?: Review[];
  brand: Brand;
  price: number;
  className?: string;
}

export const ProductSelectionItem: React.FC<Props> = ({
  preferBottle = false,
  dayOffer,
  imageUrl,
  bottles = [],
  available = true,
  className,
  name: rawName,
  id,
  productGroup,
  variations,
  concentration,
  discountPrice,
  isBestseller,
  isFavorite,
  toggleIsFavorite,
  reviews,
  price,
  brand,
}) => {
  const name = fragranceName(rawName);
  const onToggleFavorite = (e: React.MouseEvent) => {
    e.stopPropagation();
    e.preventDefault();
    toggleIsFavorite(id,brand.name+" · "+name);
  };

  const { averageRating, count } = calcAverageRating(reviews as Review[]);

  const concentratioName = concentrations.find(
    (item) => item.value === concentration
  )?.name;

  const locale = useLocale();
  const labelLocale = locale === "ru" ? "labelRu" : "labelDe";

  const offerNow = useDayOfferClock([dayOffer, ...bottles]);
  const priced=cataloguePrice({id,price,discountPrice,...dayOffer,available,productGroup,bottles},preferBottle,offerNow);
  const displayBottle=priced.bottle;
  const productHref = `/product/${id}${displayBottle ? `?bottle=${displayBottle.id}` : ""}`;
  const displayImage = secretBoxMerchandisingCover(id, displayBottle ? displayBottle.image || undefined : imageUrl || variations?.[0]?.imageUrl);
  const showPriceComparison = !hasPreVatPriceHistory(offerNow);
  const finalPrice = priced.regular;
  const finalDiscountPrice = priced.discounted ? priced.effective : undefined;

  return (
    <article className={cn("home-product compact-product compact-selection", className)}>
      <div className="home-product-photo">
        <Link href={productHref} aria-label={`${brand.name} ${name}`}>
          {displayImage ? <Image style={{ scale: cataloguePackshotScale(displayImage) }} src={displayImage} alt={`${brand.name} ${name}`} fill sizes="(max-width: 767px) 46vw, (max-width: 1400px) 23vw, 300px" /> : <span className="flex h-full items-center justify-center text-sm text-neutral-500">{locale==="ru" ? "Фото уточняется" : "Foto wird ergänzt"}</span>}
        </Link>
        <button type="button" className="home-product-heart" onClick={onToggleFavorite} aria-pressed={isFavorite} aria-label={locale === "ru" ? (isFavorite ? `Удалить ${name} из избранного` : `Добавить ${name} в избранное`) : (isFavorite ? `${name} aus Favoriten entfernen` : `${name} zu Favoriten hinzufügen`)}>
          {isFavorite ? <HeartBlack /> : <Heart />}
        </button>
        {bottles.length > 0 && <span className="compact-format-badge">{displayBottle ? (locale === "ru" ? "Полный флакон" : "Originalflakon") : (locale === "ru" ? "Есть полный флакон" : "Auch als Originalflakon")}</span>}
        {showPriceComparison && priced.discounted ? <span className="home-product-badge home-sale">SALE</span> : isBestseller ? <span className="home-product-badge">BESTSELLER</span> : null}
      </div>
      <Link href={productHref} className="home-product-description">
        <p className="home-product-brand">{brand.name}</p>
        <h3>{name}</h3>
      </Link>
      <div className="compact-product-meta">
        <p className="home-product-price">
          <small className="compact-product-from">{!displayBottle && productGroup.onTap ? (locale === "ru" ? "Отливант от" : "Abfüllung ab") : bottles.length ? (locale === "ru" ? "Флакон от" : "Originalflakon ab") : ""}</small>
          {showPriceComparison && priced.discounted ? <><del>{formatRetailPrice(finalPrice)} €</del><strong>{formatRetailPrice(finalDiscountPrice ?? finalPrice)} €</strong></> : <strong>{formatRetailPrice(finalDiscountPrice ?? finalPrice)} €</strong>}
        </p>
        {priced.volumeMl && <span className="compact-product-size">{priced.volumeMl} {locale === "ru" ? "мл" : "ml"}</span>}
      </div>
      <div className="home-product-buy">
        <ByProductDialog id={id} name={name} brand={brand} imageUrl={imageUrl} price={price} discountPrice={discountPrice} dayOffer={dayOffer} productGroup={productGroup} variations={variations} available={available} bottles={bottles} preferredBottleId={displayBottle?.id} />
      </div>
      <div className="compact-product-extra">
        <p className="home-product-concentration">{concentratioName || productGroup?.[labelLocale]}</p>
        {priced.pricePerLitre !== undefined && <p className="home-product-volume">({formatUnitPrice(priced.pricePerLitre)} € / 1 {locale === "ru" ? "л" : "l"})</p>}
        {reviews && count > 0 && <Link href={`/product-reviews/${id}`} className="home-product-rating"><Rating value={averageRating} reviewsCount={count} /></Link>}
      </div>
    </article>
  );
};
