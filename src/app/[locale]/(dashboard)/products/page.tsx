"use client";
import {
  Categories,
  DashboardProduct,
  PaginationComponent,
  SearchInput,
} from "@/src/shared/components";
import {
  russianToGermanLayout,
  ruToDeLayoutQWERTZ,
} from "@/src/shared/components/shared/search-input";
import type { SavedProductPrices } from "@/src/shared/lib/admin-product";
import { useProductStore } from "@/src/shared/store/product";
import { useCategories, useProducts } from "@/src/shared/hooks";
import { Api } from "@/src/shared/services/api-client";
import { ProductDTO } from "@/src/shared/services/dto/product.dto";
import { Search } from "lucide-react";
import { useRef, useState } from "react";
import { useDebounce } from "react-use";

export default function Products() {
  const [searchQuery, setSearchQuery] = useState("");
  const [products, setProducts] = useState<ProductDTO[]>([]);
  const deletedIds = useRef(new Set<number>());

  useDebounce(
    async () => {
      try {
        if (searchQuery === "") {
          setProducts([]);
          return;
        }
        const convertedQuery = ruToDeLayoutQWERTZ(searchQuery);
        const convertedQuery2 = russianToGermanLayout(searchQuery);

        const response = await Api.products.search(convertedQuery, 50, true);
        const responseAlt =
          response.length === 0 && convertedQuery !== convertedQuery2
            ? await Api.products.search(convertedQuery2, 50, true)
            : [];

        const combined = [...response, ...responseAlt].reduce<ProductDTO[]>(
          (acc, curr) => {
            if (!acc.some((p) => p.id === curr.id)) acc.push(curr);
            return acc;
          },
          []
        );
        setProducts(combined.filter((product) => !deletedIds.current.has(product.id)));
      } catch (error) {
        console.log(error);
      }
    },
    250,
    [searchQuery]
  );
  const { items, deleteProduct, switchAvailability } = useProducts();
  const deleteFromCatalogue = async (id: number) => {
    const result = await deleteProduct(id);
    if (result.ok) {
      deletedIds.current.add(id);
      setProducts((current) => current.filter((product) => product.id !== id));
    }
    return result;
  };

  const handlePriceSaved = (id: number, prices: SavedProductPrices) => {
    const update = (items: ProductDTO[]) => items.map((item) => item.id === id ? { ...item, ...prices } : item);
    setProducts(update);
    useProductStore.setState((state) => ({ items: update(state.items) }));
  };

  const { categories } = useCategories();

  const list = searchQuery.trim() ? products : items;
  return (
    <div>
      <Categories className="hidden md:flex mx-10" items={categories} />
      <div className="flex rounded-2xl flex-1 justify-between relative h-12 z-30 my-2 mx-10">
        <Search className="absolute top-1/2 translate-y-[-50%] left-3 h-5 text-gray-400" />
        <input
          className="rounded-md outline-none w-full bg-gray-100 pl-11"
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
        />
      </div>
  
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 md:gap-[50px] p-4 md:p-10">
        {list.map((item) => (
          <DashboardProduct
            switchAvailability={switchAvailability}
            deleteProduct={deleteFromCatalogue}
            onPriceSaved={handlePriceSaved}
            key={item.id}
            {...item}
          />
        ))}
      </div>
      <PaginationComponent />
    </div>
  );
}
