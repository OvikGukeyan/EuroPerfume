import { jewelryCategories } from "./jewelry-catalog-draft";

export type Locale = "ru" | "de";
type Copy = Record<Locale,string>;
export type Category = keyof typeof jewelryCategories;
type Variant = { sku:string; option:Copy; color:Copy; photos:string[]; exampleGrossCents:number };
export type Style = {
  id:string; category:Category; brand:string; title:Copy; description:Copy;
  material:Copy; dimensions?: string; variants:Variant[];
};
const c = (ru:string,de:string):Copy => ({ru,de});
const photo = (name:string) => `/assets/jewelry-preview/${name}.jpg`;
const v = (sku:string, option:Copy, color:Copy, files:string[], exampleGrossCents:number):Variant => ({
  sku,option,color,photos:files.map(photo),exampleGrossCents,
});
export const styles:Style[] = [
  {id:"75769", category:"earrings",brand:"lumé",title:c("Геометрические серьги-кольца","Geometrische Creolen"),
    description:c("Серьги-кольца из нержавеющей стали с геометрическим силуэтом и вставкой из циркона. В комплекте одна пара.","Creolen aus Edelstahl in geometrischer Form mit Zirkon. Ein Paar pro Packung."),
    material:c("Нержавеющая сталь, циркон","Edelstahl, Zirkon"),dimensions:"1,8 × 0,7 × 2",
    variants:[v("0297408-118",c("Серебристые","Silberfarben"),c("Серебристый","Silberfarben"),["silver","detail"],1890),
      v("0297408-188",c("Золотистые","Goldfarben"),c("Золотистый","Goldfarben"),["gold"],1890)]},
  {id:"66838",category:"sunglasses",brand:"Yehwang",title:c("Очки в металлической оправе","Brille mit Metallfassung"),
    description:c("Круглая металлическая оправа. Выбери вариант, чтобы сравнить оправы и фотографии.","Runde Metallfassung. Die Varianten lassen sich anhand ihrer Fotos vergleichen."),
    material:c("Металл","Metall"),
    variants:[890,990,849,890,849,990,849,990,990,990,990,890,890].map((price,i)=>
      v(`66838-${241203+i}`,c(`Вариант ${i+1}`,`Variante ${i+1}`),c(`Вариант ${i+1}`,`Variante ${i+1}`),[`frame${i+1}`],price))},
  {id:"80909",category:"earrings",brand:"Yehwang",title:c("Серьги-кольца из стали","Creolen aus Edelstahl"),
    description:c("Серьги-кольца золотистого цвета. Нержавеющая сталь, одна пара в упаковке.","Goldfarbene Creolen aus Edelstahl. Ein Paar pro Packung."),
    material:c("Нержавеющая сталь","Edelstahl"),dimensions:"6 × 0,5 × 2",
    variants:[v("0297648-188",c("Золотистые","Goldfarben"),c("Золотистый","Goldfarben"),["hoops"],1490)]},
  {id:"16392",category:"cosmeticBags",brand:"Yehwang",title:c("Большая косметичка","Große Kosmetiktasche"),
    description:c("Косметичка для хранения косметики и дорожных принадлежностей. Состав: 95 % полиуретан, 5 % металл.","Kosmetiktasche für Make-up und Reiseutensilien. Zusammensetzung: 95 % Polyurethan, 5 % Metall."),
    material:c("Полиуретан, металл","Polyurethan, Metall"),dimensions:"23 × 11,5 × 10,5",
    variants:[v("0512173-051",c("Белая","Weiß"),c("Белый","Weiß"),["pouch-white"],950),v("0512173-011",c("Чёрная","Schwarz"),c("Чёрный","Schwarz"),["pouch-black"],950)]},
  {id:"49996",category:"bags",brand:"Yehwang",title:c("Сумка с заклёпками","Handtasche mit Nieten"),
    description:c("Сумка с заклёпками и кисточкой, на молнии, с одним ремнём. Состав: 90 % полиуретан, 10 % металл.","Tasche mit Nieten und Quaste, Reißverschluss und einem Riemen. Zusammensetzung: 90 % Polyurethan, 10 % Metall."),
    material:c("Полиуретан, металл","Polyurethan, Metall"),dimensions:"34 × 4 × 26",
    variants:[
      v("0512787-551",c("Тёмно-коричневая","Dunkelbraun"),c("Тёмно-коричневый","Dunkelbraun"),["bag-brown"],3190),
      v("0512787-051",c("Кремовая","Cremefarben"),c("Кремовый","Cremefarben"),["bag-cream"],3190),
      v("0512787-011",c("Чёрная","Schwarz"),c("Чёрный","Schwarz"),["bag-black"],3190),
      v("0512787-311",c("Бордовая","Weinrot"),c("Бордовый","Weinrot"),["bag-wine"],3190)]},
  {id:"77554",category:"scarves",brand:"Yehwang",title:c("Платок с узором пейсли","Tuch mit Paisleymuster"),
    description:c("Квадратный платок 70 × 70 см с узором пейсли. Ткань: 100 % полиэстер.","Quadratisches Tuch, 70 × 70 cm, mit Paisleymuster. Gewebe: 100 % Polyester."),
    material:c("Полиэстер","Polyester"),dimensions:"70 × 70",
    variants:[v("0606444-312",c("Тёмно-красный","Dunkelrot"),c("Тёмно-красный","Dunkelrot"),["scarf-red"],990),
      v("0606444-512",c("Тёмно-коричневый","Dunkelbraun"),c("Тёмно-коричневый","Dunkelbraun"),["scarf-brown"],990)]},
];
export function accessoryPrice(cents:number, locale:Locale) {
  return Intl.NumberFormat(locale === "ru" ? "ru-RU" : "de-DE",{style:"currency",currency:"EUR"}).format(cents / 100);
}
export function matchStyleVariants(style:Style, locale:Locale, filters:{q:string;category:string;material:string;color:string;size:string; max:string}) {
  const normal=(s:string)=>s.normalize("NFKD").replace(/\p{M}/gu,"").toLowerCase();
  const terms=normal(filters.q).trim().split(/\s+/).filter(Boolean);
  const parsedMax = Number(filters.max.replace(",","."));
  if (filters.category && style.category!==filters.category ||
      filters.material && style.material[locale]!==filters.material ||
      filters.size && style.dimensions!==filters.size) return [];
  return style.variants.filter(x=>
    (!filters.color || x.color[locale]===filters.color) &&
    (!filters.max || !Number.isFinite(parsedMax) || x.exampleGrossCents<=Math.round(parsedMax*100)) &&
    terms.every(t=>normal([style.title.ru,style.title.de,style.brand,x.sku,x.option.ru,x.option.de,style.material.ru,style.material.de].join(" ")).includes(t)));
}
