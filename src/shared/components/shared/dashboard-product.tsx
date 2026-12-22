"use client";

import { adminProductPrice, type ProductDeleteError, type ProductDeleteResult, type ProductPriceError, type SavedProductPrices } from "@/src/shared/lib/admin-product";
import { useLocale } from "next-intl";
import { formatMoney } from "@/src/shared/lib/money";
import Image from "next/image";
import React, { useState } from "react";
import { CreateVariationForm, SubmitPriceButton, Title } from ".";
import { Button, Input, Popover, Switch } from "../ui";
import {
  FilePlus,
  GalleryVerticalEnd,
  Settings2,
  Trash2,
  X,
} from "lucide-react";
import { Brand, ProductVariation } from "@prisma/client";
import { Link, useRouter } from "@/src/i18n/navigation";
import { PopoverContent, PopoverTrigger } from "../ui/popover";
import {
  changeProductPrice,
  deleteProductVariation,
  toggleVariationAvailability,
} from "@/src/app/actions";

interface Props {
  id: number;
  name: string;
  price: number;
  discountPrice?: number | null;
  imageUrl: string[];
  available?: boolean;
  deleteProduct: (id: number) => Promise<ProductDeleteResult>;
  switchAvailability: (id: number, available: boolean) => void;
  variations?: ProductVariation[];
  brand: Brand;
  className?: string;
  onPriceSaved: (id: number, prices: SavedProductPrices) => void;
}

export const DashboardProduct: React.FC<Props> = ({
  imageUrl,
  className,
  name,
  price,
  discountPrice,
  id,
  available,
  variations,
  switchAvailability,
  deleteProduct,
  brand,
  onPriceSaved,
}) => {
  const router = useRouter();
  const ru = useLocale() === "ru";
  const [deleting, setDeleting] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [deleteError, setDeleteError] = useState<ProductDeleteError>();
  const [priceInput, setPriceInput] = useState("");
  const [saleInput, setSaleInput] = useState("");
  const [priceError, setPriceError] = useState<ProductPriceError>();
  const [priceSaved, setPriceSaved] = useState(false);
  const handlePriceSave = async (data: FormData) => {
    setPriceError(undefined);
    setPriceSaved(false);
    try {
      const result = await changeProductPrice(data);
      if (!result.ok) { setPriceError(result.reason); return; }
      onPriceSaved(id, result.prices);
      setPriceInput("");
      setSaleInput("");
      setPriceSaved(true);
    } catch { setPriceError("FAILED"); }
  };
  const priceErrorLabels: Record<ProductPriceError, string> = {
    FORBIDDEN: ru ? "Нет доступа. Войдите в кабинет администратора." : "Kein Zugriff. Melden Sie sich als Administrator an.",
    INVALID_ID: ru ? "Товар не найден. Обновите список." : "Artikel nicht gefunden. Aktualisieren Sie die Liste.",
    EMPTY: ru ? "Введите обычную или акционную цену." : "Geben Sie einen regulären Preis oder einen Aktionspreis ein.",
    INVALID_PRICE: ru ? "Введите неотрицательное число, например 3,50 или 3.50." : "Geben Sie eine nichtnegative Zahl ein, z. B. 3,50 oder 3.50.",
    NOT_FOUND: ru ? "Товар не найден. Обновите список." : "Artikel nicht gefunden. Aktualisieren Sie die Liste.",
    FAILED: ru ? "Не удалось сохранить цену. Попробуйте ещё раз." : "Der Preis konnte nicht gespeichert werden. Versuchen Sie es erneut.",
  };
  const shownPrice = adminProductPrice(price, discountPrice);
  const regularPrice = adminProductPrice(price, null);
  const salePrice = adminProductPrice(null, discountPrice);

  const handleDelete = async () => {
    if (deleting) return;
    setDeleting(true);
    setDeleteError(undefined);
    try {
      const result = await deleteProduct(id);
      if (!result.ok) setDeleteError(result.reason);
    } catch {
      setDeleteError("FAILED");
    } finally {
      setDeleting(false);
      setConfirmingDelete(false);
    }
  };

  const deleteErrorLabels: Record<ProductDeleteError, string> = {
    FORBIDDEN: ru ? "Нет доступа. Войдите в кабинет администратора." : "Kein Zugriff. Melden Sie sich als Administrator an.",
    NOT_FOUND: ru ? "Товар не найден. Обновите список." : "Artikel nicht gefunden. Aktualisieren Sie die Liste.",
    BOTTLE_LINKED: ru ? "Товар связан с полноразмерным флаконом. Его нельзя удалить здесь." : "Der Artikel ist mit einem Originalflakon verknüpft und kann hier nicht gelöscht werden.",
    HISTORY_LINKED: ru ? "Товар связан с заказами или учётом. Удаление недоступно; при необходимости выключите его на витрине." : "Der Artikel ist mit Bestellungen oder Bestandsdaten verknüpft. Deaktivieren Sie ihn bei Bedarf im Shop.",
    FAILED: ru ? "Не удалось удалить товар. Попробуйте ещё раз." : "Der Artikel konnte nicht gelöscht werden. Versuchen Sie es erneut.",
  };
  const [localVariations, setLocalVariations] = useState(variations ?? []);
  const [isAvailable, setIsAvailable] = useState(available);
  const handleVariationDelete = async (id: number) => {
    try {
      await deleteProductVariation(id);
      setLocalVariations((prev) => prev.filter((item) => item.id !== id));
    } catch (error) {
      console.error("Error [DELETE_PRODUCT_VARIATION]", error);
    }
  };

  const handleSwitchAvailability = async () => {
    try {
      await switchAvailability(id, !isAvailable);
      setIsAvailable(!isAvailable);
    } catch (error) {
      console.error(error);
    }
  };

  const handleSwitchVariationAvailability = async (id: number, isAvailable: boolean) => {
    try {
      await toggleVariationAvailability(id, !isAvailable);
      setLocalVariations((prev) =>
        prev.map((item) => {
          if (item.id === id) {
            return { ...item, available: !item.available };
          }
          return item;
        })
      );
    } catch (error) {
      console.error(error);
    }
  };

  return (
    <div className={className}>
      <Link href={`/product/${id}`}>
        <div className="flex justify-center bg-secondary rounded-lg h-[260px] ">
          <Image
            width={300}
            height={280}
            className="object-cover"
            src={imageUrl[0] || variations?.[0]?.imageUrl || ""}
            alt={name}
          />
        </div>
      </Link>

      <div className="h-[80px]">
        <Title text={brand.name} size="xs" className="mb-1 mt-3 font-bold" />

        <Title text={name} size="xs" className="mb-1 mt-3 font-bold" />
      </div>
      <div className="flex gap-3">
        <Popover>
          <PopoverTrigger asChild>
            <GalleryVerticalEnd size={20} />
          </PopoverTrigger>
          <PopoverContent className="w-80">
            <ul>
              {localVariations?.map((item) => (
                <li className="flex justify-between" key={item.id}>
                  {item.name}
                  <div className="flex gap-3">
                    <Switch
                      checked={item.available}
                      onCheckedChange={() =>
                        handleSwitchVariationAvailability(item.id, item.available)
                      }
                    />
                    <span onClick={() => handleVariationDelete(item.id)}>
                      <X size={20} />
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          </PopoverContent>
        </Popover>
        <Popover>
          <PopoverTrigger asChild>
            <FilePlus size={20} />
          </PopoverTrigger>
          <PopoverContent className="w-80">
            <CreateVariationForm id={String(id)} />
          </PopoverContent>
        </Popover>
      </div>

      <div className="flex items-center gap-2 md:gap-5 mt-4">
        <Button
          loading={deleting}
          aria-label={ru ? "Удалить товар" : "Artikel löschen"}
          onClick={() => { setDeleteError(undefined); setConfirmingDelete(true); }}
        >
          <Trash2 size={20} />
        </Button>
        <Button onClick={() => router.push(`/update/${id}`)}>
          <Settings2 size={20} />
        </Button>

        <Switch
          checked={isAvailable}
          onCheckedChange={handleSwitchAvailability}
        />
      </div>

      {confirmingDelete && (
        <div className="mt-2 text-sm">
          <p>{ru ? `Удалить «${name}»?` : `„${name}“ löschen?`}</p>
          <div className="mt-1 flex flex-wrap gap-2">
            <Button type="button" size="sm" loading={deleting} onClick={handleDelete}>
              {ru ? "Удалить" : "Löschen"}
            </Button>
            <Button type="button" size="sm" variant="outline" disabled={deleting} onClick={() => setConfirmingDelete(false)}>
              {ru ? "Отмена" : "Abbrechen"}
            </Button>
          </div>
        </div>
      )}
      {deleteError && <p role="alert" className="mt-2 text-sm text-red-700">{deleteErrorLabels[deleteError]}</p>}

      <div className="flex flex-wrap justify-between items-center gap-2 mt-4">
        <span className="text-[20px]">
          {ru ? "Цена" : "Preis"}{" "}
          <b>{shownPrice == null ? "—" : `${formatMoney(shownPrice)} €`}</b>
        </span>
        <form action={handlePriceSave} className="flex gap-2">
          <input
            type="text"
            inputMode="decimal"
            aria-label={ru ? "Обычная цена" : "Regulärer Preis"}
            placeholder={regularPrice == null ? "—" : formatMoney(regularPrice)}
            name="price"
            value={priceInput}
            onChange={(event) => { setPriceInput(event.target.value); setPriceSaved(false); setPriceError(undefined); }}
            className="w-16 px-1 border"
          />
          <input
            type="text"
            inputMode="decimal"
            aria-label={ru ? "Цена со скидкой" : "Aktionspreis"}
            placeholder={salePrice == null ? "—" : formatMoney(salePrice)}
            name="discountPrice"
            value={saleInput}
            onChange={(event) => { setSaleInput(event.target.value); setPriceSaved(false); setPriceError(undefined); }}
            className="w-16 px-1 border border-red-500"
          />
          <Input type="hidden" name="id" value={id} />
          <SubmitPriceButton label={ru ? "Сохранить цену" : "Preis speichern"} />
        </form>
      </div>
      {priceError && <p role="alert" className="mt-2 text-sm text-red-700">{priceErrorLabels[priceError]}</p>}
      {priceSaved && <p role="status" className="mt-2 text-sm text-green-700">{ru ? "Цена сохранена" : "Preis gespeichert"}</p>}
    </div>
  );
};
