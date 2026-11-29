/** Draft normalized catalogue contract. No implied rights, stock, or publication. */
export const jewelryCategories = {
  earrings: { ru: "Серьги", de: "Ohrringe" },
  necklaces: { ru: "Колье и цепочки", de: "Halsketten" },
  bracelets: { ru: "Браслеты", de: "Armbänder" },
  rings: { ru: "Кольца", de: "Ringe" },
  anklets: { ru: "Браслеты на ногу", de: "Fußkettchen" },
  charms: { ru: "Подвески и шармы", de: "Anhänger und Charms" },
  brooches: { ru: "Броши", de: "Broschen" },
  sets: { ru: "Наборы", de: "Schmucksets" },
  sunglasses: { ru: "Солнцезащитные очки", de: "Sonnenbrillen" },
  cosmeticBags: { ru: "Косметички", de: "Kosmetiktaschen" },
  bags: { ru: "Сумочки", de: "Handtaschen" },
  scarves: { ru: "Шарфы и платки", de: "Schals und Tücher" },
  bagCharms: { ru: "Подвески для сумок", de: "Taschenanhänger" },
  hairAccessories: { ru: "Аксессуары для волос", de: "Haarschmuck" },
  phoneAccessories: { ru: "Аксессуары для телефона", de: "Handyzubehör" },
  other: { ru: "Другие украшения", de: "Weiterer Schmuck" },
} as const;

type Category = keyof typeof jewelryCategories;
type Copy = { ru: string; de: string };

export type JewelrySourceVariant = {
  supplierSku: string;
  styleId: string;
  gtin?: string;
  sourceUrl: string;
  category: Category;
  title: Copy;
  description?: Copy;
  brand: string;
  material?: Copy;
  finish?: Copy;
  color?: Copy;
  size?: Copy;
  insert?: Copy;
  dimensions?: string;
  images?: string[];
  warehouse?: "EU" | "China";
  unit?: Copy;
  wholesaleNetCents: number;
  costAllocationCents?: number; // Inbound delivery and other non-recoverable per-unit acquisition costs.
  stock?: "available" | "unavailable";
};

export function jewelryPriceFloor(costCents: number, rateBasisPoints: number) {
  if (!Number.isSafeInteger(costCents) || costCents < 1 || costCents > 1_000_000_000 ||
      !Number.isInteger(rateBasisPoints) || rateBasisPoints < 0 || rateBasisPoints > 10_000) {
    throw new Error("Invalid price input");
  }
  const netCents = costCents * 2;
  return {
    netCents,
    grossCents: Math.ceil(netCents * (10_000 + rateBasisPoints) / 10_000),
  };
}

export type JewelryDraft = JewelrySourceVariant & {
  status: "draft";
  priceFloor: ReturnType<typeof jewelryPriceFloor> | null;
};

export function stageJewelry(rows: JewelrySourceVariant[], rateBasisPoints: number) {
  const variants = new Map<string, JewelryDraft>();
  const conflicts = new Set<string>();
  for (const raw of rows) {
    const supplierSku = raw.supplierSku.trim();
    const styleId = raw.styleId.trim();
    if (!supplierSku || !styleId || !Object.hasOwn(jewelryCategories,raw.category)) throw new Error("Missing jewelry identity");
    const row = {...raw,supplierSku,styleId};
    if (variants.has(supplierSku) || conflicts.has(supplierSku)) {
      const previous = variants.get(supplierSku);
      if (previous && Object.entries(row).every(([key,value]) => JSON.stringify(previous[key as keyof JewelryDraft]) === JSON.stringify(value))) continue;
      conflicts.add(supplierSku);
      variants.delete(supplierSku);
      continue;
    }
    const { wholesaleNetCents, costAllocationCents } = row;
    const validCost = Number.isSafeInteger(wholesaleNetCents) && wholesaleNetCents > 0 &&
      Number.isSafeInteger(costAllocationCents) && costAllocationCents! >= 0;
    variants.set(supplierSku, {...row, status:"draft",
      priceFloor: validCost ? jewelryPriceFloor(wholesaleNetCents+costAllocationCents!,rateBasisPoints) : null,
    });
  }
  return { variants: [...variants.values()], conflictingSkus:[...conflicts] };
}

export type JewelryAttribute = "material" | "finish" | "color" | "size" | "insert";
type Filter = {
  query?: string;
  category?: Category;
  brand?: string;
  attributes?: Partial<Record<JewelryAttribute, string>>;
  grossPriceTo?: number;
};

const normalize = (value: string) => value.toLowerCase().normalize("NFKD").replace(/\p{M}/gu,"").trim();
const attributes: JewelryAttribute[] = ["material", "finish", "color", "size", "insert"];
export function searchJewelry(rows: JewelryDraft[], filters: Filter, locale: keyof Copy) {
  const terms = normalize(filters.query ?? "").split(/\s+/).filter(Boolean);
  return rows.filter(row => {
    if ((filters.category && row.category !== filters.category) ||
        (filters.brand && normalize(row.brand) !== normalize(filters.brand)) ||
        (filters.grossPriceTo != null && (row.priceFloor == null || row.priceFloor.grossCents > filters.grossPriceTo))) return false;
    for (const attribute of attributes) {
      const selected = filters.attributes?.[attribute];
      if (selected && normalize(row[attribute]?.[locale] ?? "") !== normalize(selected)) return false;
    }
    const searchable = [row.title.ru,row.title.de,row.brand,row.supplierSku,row.gtin,row.styleId,
      ...Object.values(jewelryCategories[row.category]),
      ...attributes.flatMap(key=>[row[key]?.ru,row[key]?.de])];
    const text = normalize(searchable.filter(Boolean).join(" "));
    return terms.every(term=>text.includes(term));
  });
}

/** A change of variant changes all customer-facing fields together, never reusing unrelated photos. */
export function variantDisplay<T extends {
  supplierSku: string;
  images?: string[];
  priceFloor: { grossCents: number } | null;
}>(variants: T[], sku: string) {
  const variant = variants.find(row => row.supplierSku === sku);
  if (!variant) return null;
  return {
    variant,
    images: variant.images ?? [],
    activeImageIndex: 0,
    grossCents: variant.priceFloor?.grossCents ?? null,
  };
}

/** Independent retail pricing: preferred 150% markup; never below 100%.
 * Optional ceiling is a verified gross comparison from our own price review.
 */
export function jewelryMarkupOptions(landedCostCents:number, rateBasisPoints:number, verifiedGrossCeilingCents?:number) {
  const floor=jewelryPriceFloor(landedCostCents,rateBasisPoints);
  const targetGrossCents=Math.ceil(landedCostCents*5*(10_000+rateBasisPoints)/20_000);
  if(verifiedGrossCeilingCents!=null&&(!Number.isSafeInteger(verifiedGrossCeilingCents)||verifiedGrossCeilingCents<0)) throw new Error("Invalid market ceiling");
  const candidate=Math.min(targetGrossCents,verifiedGrossCeilingCents??targetGrossCents);
  return {minimumGrossCents:floor.grossCents,targetGrossCents,recommendedGrossCents:candidate>=floor.grossCents?candidate:null};
}
