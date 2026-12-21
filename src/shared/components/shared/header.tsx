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
import { Heart } from "lucide-react";
import { StorefrontAnnouncement } from "./storefront-announcement";
import { useFavoritesStore } from "../../store/favorites";
import { HeaderCountBadge } from "./header-count-badge";
import { Button, Separator } from "../ui";
import { useInitFiltersFromUrl } from "@/src/shared/hooks";
import { useLocale } from "next-intl";
import { Link, usePathname, useRouter } from "@/src/i18n/navigation";
import { useFiltersStore } from "../../store/filters";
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
  const isGerman = useLocale() === "de";
  const [openAuthModal, setOpenAuthModal] = useState(false);
  const searchParams = useSearchParams();
  const pathname = usePathname();
  const isHome = pathname === "/";
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    if (!isHome) return;
    const update = () => setScrolled(window.scrollY > 4);
    // bfcache and history navigation can restore scroll after their event.
    // Read again after layout; never force the shopper back to the top.
    let frame = 0;
    const restore = () => {
      update();
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => { frame = requestAnimationFrame(update); });
    };
    restore();
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("pageshow", restore);
    window.addEventListener("popstate", restore);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", update);
      window.removeEventListener("pageshow", restore);
      window.removeEventListener("popstate", restore);
    };
  }, [isHome]);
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
      <StorefrontAnnouncement isGerman={isGerman}>
        <LanguageSwitcher transparent className="hidden md:inline-flex" />
      </StorefrontAnnouncement>
      <header data-storefront-sticky-header data-hero-scrolled={isHome && scrolled ? "true" : undefined}
        className={cn(className, isHome && "storefront-header--home", isProductPage && "max-md:relative")}>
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
            <Link href="/" aria-label="EURO PERFUME" onClick={filters.resetFilters}>
              <Image
                src="/assets/logo.png"
                layout="fill"
                objectFit="contain"
                objectPosition="center"
                alt="logo"
                className="storefront-header-logo-image w-full h-full"
              />
              <span aria-hidden="true" className="storefront-header-wordmark">EURO PERFUME</span>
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
