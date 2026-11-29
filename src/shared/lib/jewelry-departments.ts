import type { Category, Locale } from "./jewelry-preview";

export const jewelryDepartments = {
  jewelry: {
    title: {ru:"Бижутерия",de:"Modeschmuck"},
    all: {ru:"Вся бижутерия",de:"Alle Schmuckstücke"},
    primary: ["earrings","rings","bracelets","necklaces"],
    extra: ["charms","sets","anklets","brooches","other"],
  },
  accessories: {
    title: {ru:"Аксессуары",de:"Accessoires"},
    all: {ru:"Все аксессуары",de:"Alle Accessoires"},
    primary: ["sunglasses","bags","cosmeticBags","scarves"],
    extra: ["bagCharms","hairAccessories","phoneAccessories"],
  },
} as const satisfies Record<string,{title:Record<Locale,string>;all:Record<Locale,string>;primary:readonly Category[];extra:readonly Category[]}>;
export type JewelryDepartment = keyof typeof jewelryDepartments;
export const jewelryDepartmentKeys = ["jewelry","accessories"] as const;
export const isJewelryDepartment=(v:unknown):v is JewelryDepartment=>jewelryDepartmentKeys.some(k=>k===v);
export const departmentOfJewelry=(category:string)=>jewelryDepartmentKeys.find(k=>{
  const {primary,extra}=jewelryDepartments[k];
  return [...primary,...extra].some(x=>x===category);
});
