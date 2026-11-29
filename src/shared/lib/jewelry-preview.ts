import { jewelryCategories } from "./jewelry-catalog-draft";

export type Locale = "ru" | "de";
type Copy = Record<Locale,string>;
export type Category = keyof typeof jewelryCategories;
type Variant = { sku:string; option:Copy; color:Copy; photos:string[]; ringSize?:string; exampleGrossCents:number };
export type Style = {
  id:string; category:Category; brand:string; title:Copy; description:Copy;
  material:Copy; dimensions?: string; variants:Variant[];
};
const c = (ru:string,de:string):Copy => ({ru,de});
// Lens colors describe the matching variant's supplier photo, not frame finishes or UV certification.
const lensColors=[c("Серый","Grau"),c("Фиолетовый","Violett"),c("Коричневый","Braun"),c("Серый","Grau"),c("Разноцветный","Mehrfarbig"),c("Синий","Blau"),c("Голубой","Hellblau"),c("Разноцветный","Mehrfarbig"),c("Голубой","Hellblau"),c("Голубой","Hellblau"),c("Разноцветный","Mehrfarbig"),c("Коричневый","Braun"),c("Серый","Grau")];
const photo = (name:string) => `/assets/jewelry-preview/${name}.jpg`;
const v = (sku:string, option:Copy, color:Copy, files:string[], exampleGrossCents:number):Variant => ({
  sku,option,color,photos:files.map(photo),exampleGrossCents,
});
export const styles:Style[] = [
  {id:"75769", category:"earrings",brand:"lumé",title:c("Геометрические серьги-кольца","Geometrische Creolen"),
    description:c("Серьги-кольца из нержавеющей стали с геометрическим силуэтом и вставкой из циркона. В комплекте одна пара.","Creolen aus Edelstahl in geometrischer Form mit Zirkon. Ein Paar pro Packung."),
    material:c("Нержавеющая сталь, циркон","Edelstahl, Zirkon"),dimensions:"1,8 × 0,7 × 2",
    variants:[v("0297408-118",c("Серебристые","Silberfarben"),c("Серебристый","Silberfarben"),["silver"],1890),
      v("0297408-188",c("Золотистые","Goldfarben"),c("Золотистый","Goldfarben"),["gold","gold-packaging"],1890)]},
  {id:"66838",category:"sunglasses",brand:"Yehwang",title:c("Солнцезащитные очки в металлической оправе","Sonnenbrille mit Metallfassung"),
    description:c("Солнцезащитные очки с закруглённой металлической оправой и двойной перемычкой. Цвет линз и отделка оправы зависят от выбранного варианта.","Sonnenbrille mit abgerundeter Metallfassung und Doppelsteg. Glasfarbe und Gestellfinish variieren je nach Ausführung."),
    material:c("Металл","Metall"),
    variants:[890,990,849,890,849,990,849,990,990,990,990,890,890].map((price,i)=>
      v(`66838-${241203+i}`,c(`${i+1} · ${lensColors[i].ru}`,`${i+1} · ${lensColors[i].de}`),lensColors[i],[`frame${i+1}`],price))},
  {id:"80909",category:"earrings",brand:"Yehwang",title:c("Серьги-кольца из стали","Creolen aus Edelstahl"),
    description:c("Золотистые серьги-кольца из нержавеющей стали. Тонкую дугу украшают небольшие шарики. В комплекте одна пара.","Goldfarbene Edelstahl-Creolen mit kleinen Kugeln entlang des schmalen Rings. Ein Paar pro Packung."),
    material:c("Нержавеющая сталь","Edelstahl"),dimensions:"6 × 0,5 × 2",
    variants:[v("0297648-188",c("Золотистые","Goldfarben"),c("Золотистый","Goldfarben"),["hoops","hoops-packaging"],1490)]},
  {id:"16392",category:"cosmeticBags",brand:"Yehwang",title:c("Большая косметичка","Große Kosmetiktasche"),
    description:c("Большая косметичка из искусственной кожи для макияжа и дорожных принадлежностей. Состав: 95 % полиуретан, 5 % металл.","Große Kosmetiktasche aus Kunstleder für Make-up und Reiseutensilien. Zusammensetzung: 95 % Polyurethan, 5 % Metall."),
    material:c("Полиуретан, металл","Polyurethan, Metall"),dimensions:"23 × 11,5 × 10,5",
    variants:[v("0512173-051",c("Белая","Weiß"),c("Белый","Weiß"),["pouch-white"],950),v("0512173-011",c("Чёрная","Schwarz"),c("Чёрный","Schwarz"),["pouch-black"],950)]},
  {id:"49996",category:"bags",brand:"Yehwang",title:c("Сумка с заклёпками","Handtasche mit Nieten"),
    description:c("Сумка с заклёпками и бахромой, застёгивается на молнию. Один ремень. Состав: 90 % полиуретан, 10 % металл.","Tasche mit Nieten, Fransen, Reißverschluss und einem Riemen. Zusammensetzung: 90 % Polyurethan, 10 % Metall."),
    material:c("Полиуретан, металл","Polyurethan, Metall"),dimensions:"34 × 4 × 26",
    variants:[
      v("0512787-551",c("Тёмно-коричневая","Dunkelbraun"),c("Тёмно-коричневый","Dunkelbraun"),["bag-brown"],3190),
      v("0512787-051",c("Кремовая","Cremefarben"),c("Кремовый","Cremefarben"),["bag-cream","bag-cream-angle","bag-cream-worn"],3190),
      v("0512787-011",c("Чёрная","Schwarz"),c("Чёрный","Schwarz"),["bag-black","bag-black-worn","bag-black-full"],3190),
      v("0512787-311",c("Бордовая","Weinrot"),c("Бордовый","Weinrot"),["bag-wine"],3190)]},
  {id:"77554",category:"scarves",brand:"Yehwang",title:c("Платок с узором пейсли","Tuch mit Paisleymuster"),
    description:c("Квадратный платок с узорами пейсли и в горошек, с бахромой по краям. Размер: 70 × 70 см, состав: 100 % полиэстер.","Quadratisches Tuch mit Paisley- und Punktmuster und Fransen. Maße: 70 × 70 cm, Material: 100 % Polyester."),
    material:c("Полиэстер","Polyester"),dimensions:"70 × 70",
    variants:[v("0606444-312",c("Тёмно-красный","Dunkelrot"),c("Тёмно-красный","Dunkelrot"),["scarf-red","scarf-red-tied"],990),
      v("0606444-512",c("Тёмно-коричневый","Dunkelbraun"),c("Тёмно-коричневый","Dunkelbraun"),["scarf-brown","scarf-brown-tied"],990)]},
];
export type PublicJewelryStyle = Omit<Style,"variants"> & {variants:Omit<Variant,"exampleGrossCents">[]};
// Never send sample prices or supplier procurement data to the public lookbook.
export const publicJewelryStyles:PublicJewelryStyle[] = styles.map(style=>({
  ...style,
  variants:style.variants.map(v=>({sku:v.sku,option:v.option,color:v.color,photos:v.photos,...(v.ringSize?{ringSize:v.ringSize}:{})})),
}));
export function accessoryPrice(cents:number, locale:Locale) {
  return Intl.NumberFormat(locale === "ru" ? "ru-RU" : "de-DE",{style:"currency",currency:"EUR"}).format(cents / 100);
}
export { matchStyleVariants } from "./jewelry-lookbook-filter";
