"use client";

import { Link, useRouter } from "@/src/i18n/navigation";
import { cn } from "@/src/shared/lib/utils";
import { Api } from "@/src/shared/services/api-client";
import { ProductDTO } from "@/src/shared/services/dto/product.dto";
import { Search } from "lucide-react";
import { useSession } from "next-auth/react";
import { useLocale } from "next-intl";
import Image from "next/image";
import React, { useEffect, useRef, useState } from "react";
import { useClickAway, useDebounce } from "react-use";

interface Props {
  onProductClick: (product: ProductDTO) => void;
  className?: string;
  adminVariants?: boolean;
  storefront?: boolean;
}
export const russianToGermanLayout = (input: string) => {
  const layoutMap: { [key: string]: string } = {
    а: "a",
    б: "b",
    в: "w",
    г: "g",
    д: "d",
    е: "e",
    ё: "ö",
    ж: "v",
    з: "z",
    и: "b",
    й: "q",
    к: "k",
    л: "l",
    м: "m",
    н: "n",
    о: "o",
    п: "p",
    р: "r",
    с: "s",
    т: "t",
    у: "u",
    ф: "f",
    х: "h",
    ц: "c",
    ч: "x",
    ш: "y",
    щ: "y",
    ъ: "",
    ы: "y",
    ь: "",
    э: "e",
    ю: "ü",
    я: "ä",
    А: "A",
    Б: "B",
    В: "W",
    Г: "G",
    Д: "D",
    Е: "E",
    Ё: "Ö",
    Ж: "V",
    З: "Z",
    И: "B",
    Й: "Q",
    К: "K",
    Л: "L",
    М: "M",
    Н: "N",
    О: "O",
    П: "P",
    Р: "R",
    С: "S",
    Т: "T",
    У: "U",
    Ф: "F",
    Х: "H",
    Ц: "C",
    Ч: "X",
    Ш: "Y",
    Щ: "Y",
    Ъ: "",
    Ы: "Y",
    Ь: "",
    Э: "E",
    Ю: "Ü",
    Я: "Ä",
  };
  return input
    .split("")
    .map((char) => layoutMap[char] || char)
    .join("");
};
export const ruToDeLayoutQWERTZ = (input: string) => {
  const map: { [key: string]: string } = {
    й: "q",
    ц: "w",
    у: "e",
    к: "r",
    е: "t",
    н: "z",
    г: "u",
    ш: "i",
    щ: "o",
    з: "p",
    х: "ü",
    ъ: "+",
    ф: "a",
    ы: "s",
    в: "d",
    а: "f",
    п: "g",
    р: "h",
    о: "j",
    л: "k",
    д: "l",
    я: "y",
    ч: "x",
    с: "c",
    м: "v",
    и: "b",
    т: "n",
    ь: "m",
    б: ",",
    ю: ".",
    ё: "§",
    Й: "Q",
    Ц: "W",
    У: "E",
    К: "R",
    Е: "T",
    Н: "Z",
    Г: "U",
    Ш: "I",
    Щ: "O",
    З: "P",
    Х: "Ü",
    Ъ: "+",
    Ф: "A",
    Ы: "S",
    В: "D",
    А: "F",
    П: "G",
    Р: "H",
    О: "J",
    Л: "K",
    Д: "L",
    Я: "Y",
    Ч: "X",
    С: "C",
    М: "V",
    И: "B",
    Т: "N",
    Ь: "M",
    Б: ",",
    Ю: ".",
    Ё: "§",
    " ": " ",
  };

  return input
    .split("")
    .map((char) => map[char] || char)
    .join("");
};
export const SearchInput: React.FC<Props> = ({ className, onProductClick, adminVariants=false, storefront=false }) => {
  const [searchQuery, setSearchQuery] = useState("");
  const [focused, setFocused] = useState(false);
  const [products, setProducts] = useState<ProductDTO[]>([]);
  const ref = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const { data: session } = useSession();
  const ru = useLocale() === "ru";
  const router = useRouter();

  const customerName = session?.user?.name?.trim();
  const firstName = customerName?.split(/\s+/, 1)[0];
  const defaultHint = ru ? "Найти аромат…" : "Nach Düften suchen…";
  const shortHint = ru ? "Поиск" : "Suche";
  const personalizedHint = customerName
    ? (ru ? `${customerName}, что ищете?` : `${customerName}, welchen Duft suchen Sie?`)
    : defaultHint;
  const storefrontHint = firstName
    ? (ru ? `${firstName}, что ищете?` : `${firstName}, welchen Duft suchen Sie?`)
    : defaultHint;
  const compactNamedHint = firstName
    ? (ru ? `${firstName}, ищем?` : `${firstName}, welcher Duft?`)
    : undefined;
  const [fittedHint, setFittedHint] = useState<{ source: string; text: string }>();
  const visibleHint = fittedHint?.source === storefrontHint
    ? fittedHint.text
    : (firstName ?? shortHint);

  useEffect(() => {
    const input = inputRef.current;
    if (!storefront || !input) return;

    const canvas = document.createElement("canvas").getContext("2d");
    if (!canvas) return;
    let active = true;
    const fitHint = () => {
      if (!active || input.clientWidth === 0) return;
      const style = window.getComputedStyle(input);
      canvas.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
      const usableWidth = input.clientWidth
        - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight) - 4;
      const fits = (hint: string) => canvas.measureText(hint).width <= usableWidth;
      const candidates = firstName && compactNamedHint
        ? [storefrontHint, compactNamedHint, `${firstName}?`, firstName]
        : [defaultHint, shortHint];
      let hint = candidates.find(fits);
      if (!hint && firstName) {
        const letters = Array.from(firstName);
        for (let length = letters.length - 1; length > 0; length--) {
          const abbreviated = letters.slice(0, length).join("") + "…";
          if (fits(abbreviated)) {
            hint = abbreviated;
            break;
          }
        }
        // Keep the first letter even when the field is too narrow for an ellipsis.
        hint ??= letters[0];
      }
      setFittedHint({ source: storefrontHint, text: hint ?? shortHint });
    };

    fitHint();
    const observer = new ResizeObserver(fitHint);
    observer.observe(input);
    void document.fonts.ready.then(fitHint);
    return () => {
      active = false;
      observer.disconnect();
    };
  }, [storefront, storefrontHint, compactNamedHint, firstName, defaultHint, shortHint]);

  useClickAway(ref, () => {
    setFocused(false);
  });

  const goToSearchPage = () => {
    const q = searchQuery.trim();
    if (!q) return;
    router.push(`/items?search=${encodeURIComponent(q)}`);
    setFocused(false);
  };

  const onKeyDown: React.KeyboardEventHandler<HTMLInputElement> = (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      goToSearchPage();
    }
  };

  const onItemClick = (product: ProductDTO) => {
    setFocused(false);
    setProducts([]);
    setSearchQuery("");
    onProductClick(product);
  };

  useDebounce(
    async () => {
      try {
        const convertedQuery = ruToDeLayoutQWERTZ(searchQuery);
        const convertedQuery2 = russianToGermanLayout(searchQuery);

        const response = await Api.products.search(convertedQuery, 15, adminVariants);
        const responseAlt =
          response.length === 0 && convertedQuery !== convertedQuery2
            ? await Api.products.search(convertedQuery2, 15, adminVariants)
            : [];

        const combined = [...response, ...responseAlt].reduce<ProductDTO[]>(
          (acc, curr) => {
            if (!acc.some((p) => p.id === curr.id)) acc.push(curr);
            return acc;
          },
          []
        );
        setProducts(combined);
      } catch (error) {
        console.log(error);
      }
    },
    250,
    [searchQuery, adminVariants]
  );
  return (
    <>
      <div
        ref={ref}
        className={cn(
          "flex rounded-2xl flex-1 justify-between relative h-12 z-30",
          className
        )}
      >
        <Search
          aria-hidden="true"
          className={cn(
            "pointer-events-none absolute top-1/2 -translate-y-1/2",
            storefront ? "left-2.5 h-[18px] w-[18px] text-neutral-600" : "left-3 h-5 text-gray-400"
          )}
        />
        <input
          ref={inputRef}
          className={cn(
            "rounded-md border outline-none w-full bg-gray-100",
            storefront
              ? "min-w-0 pl-9 pr-2 text-base min-[1200px]:text-[17px] font-medium tracking-normal text-neutral-900 placeholder:text-neutral-600 placeholder:opacity-100 focus-visible:ring-2 focus-visible:ring-neutral-500"
              : "pl-11"
          )}
          type="text"
          aria-label={storefront ? (ru ? "Поиск ароматов" : "Düfte suchen") : undefined}
          placeholder={storefront ? visibleHint : personalizedHint}
          onFocus={() => setFocused(true)}
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          onKeyDown={onKeyDown}
        />

        {products.length > 0 && (
          <div
            className={cn(
              "absolute w-full h-[400px] overflow-y-auto bg-white rounded-xl py-2 top-14 shadow-md transition-all duration-200 invisible opacity-0 z-30 scrollbar",
              focused && "visible opacity-100 top-12"
            )}
          >
            {products.map((product) => (
              <div
                onClick={() => onItemClick(product)}
                key={`product/${product.id}`}
                className="flex items-center gap-3 w-full px-3 py-2 hover:bg-primary/10 "
                // href={`/product/${product.id}`}
              >
                <Image
                  src={product.imageUrl[0] || product.variations[0].imageUrl}
                  width={30}
                  height={30}
                  alt={product.name}
                />
                <div className="flex flex-col gap-1">
                  <span>{product.brand.name}</span>
                  <span>{product.name}</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </>
  );
};
