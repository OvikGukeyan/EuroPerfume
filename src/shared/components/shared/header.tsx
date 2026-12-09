"use client";
import "./storefront-header.css";

import { StorefrontNavigation } from "./categories";
import { cn } from "@/src/shared/lib/utils";
import React, { useEffect, useState } from "react";
import Image from "next/image";
import {
  AuthModal,
  CartButton,
  LanguageSwitcher,
  MenuDrawer,
  ProfileButton,
  SearchInput,
} from "@/src/shared/components/shared";
import { useSearchParams } from "next/navigation";
import toast from "react-hot-toast";
import { Heart, Truck } from "lucide-react";
import { useFavoritesStore } from "../../store/favorites";
import { HeaderCountBadge } from "./header-count-badge";
import { Button, Separator } from "../ui";
import { useInitFiltersFromUrl } from "@/src/shared/hooks";
import { useLocale, useTranslations } from "next-intl";
import { Link, usePathname, useRouter } from "@/src/i18n/navigation";
import { useFiltersStore } from "../../store/filters";
import { SHOP_SETTINGS } from "@/src/config/shop";
import { ProductDTO } from "../../services/dto/product.dto";
import type { Category as AccessoryCategory } from "@/src/shared/lib/jewelry-preview";
interface Props {
  accessoryCategories?: readonly AccessoryCategory[];
  hasSearch?: boolean;
  hasCart?: boolean;
  className?: string;
}

export const Header: React.FC<Props> = ({
  className,
  hasSearch = true,
  hasCart = true,
  accessoryCategories,
}) => {
  const t = useTranslations("Header");
  const isGerman = useLocale() === "de";
  const [openAuthModal, setOpenAuthModal] = useState(false);
  const searchParams = useSearchParams();
  const pathname = usePathname();
  const isProductPage = /^\/product\/[^/]+\/?$/.test(pathname);
  const router = useRouter();
  useInitFiltersFromUrl();
  const filters = useFiltersStore();
  const favoriteCount = useFavoritesStore(state => state.favoriteIds.length);
  const fetchFavorites = useFavoritesStore(state => state.fetchFavoritesItems);
  useEffect(() => { void fetchFavorites(); }, [fetchFavorites]);
  useEffect(() => {
    const paid = searchParams.has("paid");
    const failed = searchParams.has("faild");
    const verified = searchParams.has("verified");
    if (paid) {
      setTimeout(() => {
        toast.success("Payment successful!");
        router.push("/");
      }, 500);
    } else if (failed) {
      setTimeout(() => {
        toast.error("Payment failed!");
        router.push("/");
      }, 500);
    } else if (verified) {
      setTimeout(() => {
        toast.success("Email verified!");
        router.push("/");
      }, 500);
    }
  }, [router, searchParams]);



  return (
    <>
      <div className="flex justify-between items-center px-3 bg-tertiary ">
        <div className="flex min-w-0 items-center gap-2 h-10 md:px-5">
          <Truck className="shrink-0" />
          <h3 className={cn("text-sm md:text-base", isGerman && "whitespace-nowrap text-[clamp(11px,3.3vw,14px)]")}>
            {isGerman ? <>
              <span className="md:hidden">{t("freeDeliveryInfo", { amount: SHOP_SETTINGS.FREE_DELIVERY_AMOUNT })}</span>
              <span className="hidden md:inline">{t("freeDeliveryInfoDesktop", { amount: SHOP_SETTINGS.FREE_DELIVERY_AMOUNT })}</span>
            </> : t("freeDeliveryInfo", { amount: SHOP_SETTINGS.FREE_DELIVERY_AMOUNT })}
          </h3>
        </div>
        <LanguageSwitcher transparent className="hidden md:inline-flex" />
      </div>
      <header data-storefront-sticky-header className={cn(className, isProductPage && "max-md:relative")}>
        <Separator />
        <div className="storefront-header-row flex items-center justify-between py-3 min-[1200px]:py-4 px-3 min-[1200px]:px-5">
          <div className="min-[1200px]:hidden flex items-center">
            <MenuDrawer accessoryCategories={accessoryCategories} />
            <ProfileButton onClickSignIn={() => setOpenAuthModal(true)} />
          </div>
          <div
            className={cn(
              "storefront-header-logo relative flex justify-center items-center w-36 min-[1200px]:w-44 h-10 ",
              hasSearch && "mx-auto"
            )}
          >
            <Link href="/">
              <Image
                onClick={filters.resetFilters}
                src="/assets/logo.png"
                layout="fill"
                objectFit="contain"
                objectPosition="center"
                alt="logo"
                className="w-full h-full"
              />
            </Link>
          </div>

          <StorefrontNavigation accessoryCategories={accessoryCategories} />
          {hasSearch && (
            <div className="storefront-header-search mx-10 flex-1 hidden min-[1200px]:flex">
              <SearchInput
                storefront
                onProductClick={(product: ProductDTO) => router.push(`/product/${product.id}`)}
              />
            </div>
          )}

          <div className="storefront-header-actions flex items-center gap-0 md:gap-3">
            <AuthModal
              className="hidden "
              open={openAuthModal}
              onClose={() => setOpenAuthModal(false)}
            />
            <ProfileButton
              className="storefront-header-profile hidden min-[1200px]:block"
              onClickSignIn={() => setOpenAuthModal(true)}
            />

            <Button
              onClick={() => router.push("/favorites")}
              variant="ghost"
              size="icon"
              aria-label={isGerman ? `Favoriten: ${favoriteCount} Artikel` : `Избранное: ${favoriteCount} товаров`}
              className="group relative flex h-11 w-11 shrink-0 items-center justify-center rounded-md p-0 hover:bg-neutral-50"
            >
              <div className="relative flex h-7 w-7 items-center justify-center">
                <Heart size={23} strokeWidth={1.8} />
                <HeaderCountBadge count={favoriteCount}/>
              </div>
            </Button>

            {hasCart && <CartButton />}
          </div>
        </div>
      </header>
    </>
  );
};
