"use client";
import React, { FC } from "react";
import { SortPopup, Container, SearchInput } from ".";
import { cn } from "@/src/shared/lib/utils";
import { useQueryFilters } from "@/src/shared/hooks";
import { useFiltersStore } from "../../store/filters";
import { useRouter } from "@/src/i18n/navigation";
import { ProductDTO } from "../../services/dto/product.dto";

interface Props {
  className?: string;
}

export const TopBar: FC<Props> = ({ className }) => {
  const filters = useFiltersStore();
  useQueryFilters(filters);
  const router = useRouter();


  return (
    <div
      className={cn(
        "sticky top-16 bg-white shadow-lg shadow-black/5 z-40 min-[1200px]:hidden",
        className
      )}
    >
      <Container
        className="flex flex-col gap-4 md:gap-5 items-center justify-between 
      
      "
      >
        <div className="flex w-full justify-between gap-3 md:max-w-xl">
          <div className="min-w-0 flex-1">
            <SearchInput storefront onProductClick={(product: ProductDTO) => router.push(`/product/${product.id}`)}/>
          </div>

          <div className="contents md:hidden"><SortPopup /></div>
        </div>


      </Container>
    </div>
  );
};
