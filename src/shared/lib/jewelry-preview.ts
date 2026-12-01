import { verifiedYehwangBatch10 } from "./jewelry-yehwang-december-fourth";
import { verifiedYehwangBatch9 } from "./jewelry-yehwang-december-third";
import { verifiedYehwangBatch8 } from "./jewelry-yehwang-december-more";
import { verifiedYehwangBatch7 } from "./jewelry-yehwang-december";
import { verifiedYehwangBatch6 } from "./jewelry-yehwang-charms-brooches";
import { verifiedYehwangBatch5 } from "./jewelry-yehwang-more-jewelry";
import { verifiedYehwangBatch4 } from "./jewelry-yehwang-rings-bracelets";
import { verifiedYehwangBatch3 } from "./jewelry-yehwang-anklets-earrings";
import { verifiedYehwangBatch2 } from "./jewelry-yehwang-next";
import { verifiedYehwangBatch1 } from "./jewelry-yehwang-batch";
import { catalogGrossPrice } from "./day-offer";
import { departmentOfJewelry } from "./jewelry-departments";
import { jewelryCategories } from "./jewelry-catalog-draft";

export type Locale = "ru" | "de";
type Copy = Record<Locale,string>;
export type Category = keyof typeof jewelryCategories;
type Variant = { sku:string; option:Copy; color:Copy; photos:string[]; retailBaseCents:number; ringSize?:string; gtin?:string };
export type Style = {
  id:string; category:Category; brand:string; title:Copy; description:Copy;
  material:Copy; dimensions?: string; variants:Variant[];
};
const c = (ru:string,de:string):Copy => ({ru,de});
// Lens colors describe the matching variant's supplier photo, not frame finishes or UV certification.
const lensColors=[c("Серый","Grau"),c("Фиолетовый","Violett"),c("Коричневый","Braun"),c("Серый","Grau"),c("Разноцветный","Mehrfarbig"),c("Синий","Blau"),c("Голубой","Hellblau"),c("Разноцветный","Mehrfarbig"),c("Голубой","Hellblau"),c("Голубой","Hellblau"),c("Разноцветный","Mehrfarbig"),c("Коричневый","Braun"),c("Серый","Grau")];
const photo = (name:string) => `/assets/jewelry-preview/${name}.jpg`;
// Published retail amounts before the storefront's VAT cutover. No supplier costs here.
const retail:Record<string,number>={
  "0297408-118":1875,
  "0297408-188":1875,
  "0297648-188":1488,
  "66838-241203":893,
  "66838-241204":1030,
  "66838-241205":875,
  "66838-241206":893,
  "66838-241207":875,
  "66838-241208":1030,
  "66838-241209":875,
  "66838-241210":1030,
  "66838-241211":1030,
  "66838-241212":1030,
  "66838-241213":1030,
  "66838-241214":893,
  "66838-241215":893,
  "0512173-051":938,
  "0512173-011":938,
  "0512787-551":3238,
  "0512787-051":3238,
  "0512787-011":3238,
  "0512787-311":3238,
  "0606444-312":988,
  "0606444-512":988,
  "0255256-185 16":1125,
  "0255256-185 17":1125,
  "0255256-185 18":1125,
  "0296756-187":1563,
  "0296756-117":1563,
  "0219834-501":2488,
  "0255359-182":1488,
  "0255360-182":1488,
  "0296625-188":1238,
  "0297367-188":1238,
  "0219781-183":1238,
  "0512911-537":438,
  "0512911-507":438,
};
const v = (sku:string, option:Copy, color:Copy, files:string[], extra?:Pick<Variant,"ringSize"|"gtin">):Variant => {
  const retailBaseCents=retail[sku];
  if(!Number.isInteger(retailBaseCents)||retailBaseCents<=0)throw new Error("Missing retail amount: "+sku);
  return {sku,option,color,photos:files.map(photo),retailBaseCents,...extra};
};
export const styles:Style[] = [
  {id:"75769", category:"earrings",brand:"lumé",title:c("Геометрические серьги-кольца","Geometrische Creolen"),
    description:c("Серьги-кольца из нержавеющей стали с геометрическим силуэтом и вставкой из циркона. В комплекте одна пара.","Creolen aus Edelstahl in geometrischer Form mit Zirkon. Ein Paar pro Packung."),
    material:c("Нержавеющая сталь, циркон","Edelstahl, Zirkon"),dimensions:"1,8 × 0,7 × 2",
    variants:[v("0297408-118",c("Серебристые","Silberfarben"),c("Серебристый","Silberfarben"),["silver"],{gtin:"8721199273830"}),
      v("0297408-188",c("Золотистые","Goldfarben"),c("Золотистый","Goldfarben"),["gold","gold-packaging"],{gtin:"8721199273823"})]},
  {id:"66838",category:"sunglasses",brand:"Yehwang",title:c("Солнцезащитные очки в металлической оправе","Sonnenbrille mit Metallfassung"),
    description:c("Солнцезащитные очки с закруглённой металлической оправой и двойной перемычкой. Цвет линз и отделка оправы зависят от выбранного варианта.","Sonnenbrille mit abgerundeter Metallfassung und Doppelsteg. Glasfarbe und Gestellfinish variieren je nach Ausführung."),
    material:c("Металл","Metall"),
    variants:lensColors.map((tone,i)=>
      v(`66838-${241203+i}`,c(`${i+1} · ${lensColors[i].ru}`,`${i+1} · ${lensColors[i].de}`),tone,[`frame${i+1}`]))},
  {id:"80909",category:"earrings",brand:"Yehwang",title:c("Серьги-кольца из стали","Creolen aus Edelstahl"),
    description:c("Золотистые серьги-кольца из нержавеющей стали. Тонкую дугу украшают небольшие шарики. В комплекте одна пара.","Goldfarbene Edelstahl-Creolen mit kleinen Kugeln entlang des schmalen Rings. Ein Paar pro Packung."),
    material:c("Нержавеющая сталь","Edelstahl"),dimensions:"6 × 0,5 × 2",
    variants:[v("0297648-188",c("Золотистые","Goldfarben"),c("Золотистый","Goldfarben"),["hoops","hoops-packaging"],{gtin:"8721199280050"})]},
  {id:"16392",category:"cosmeticBags",brand:"Yehwang",title:c("Большая косметичка","Große Kosmetiktasche"),
    description:c("Большая косметичка из искусственной кожи для макияжа и дорожных принадлежностей. Состав: 95 % полиуретан, 5 % металл.","Große Kosmetiktasche aus Kunstleder für Make-up und Reiseutensilien. Zusammensetzung: 95 % Polyurethan, 5 % Metall."),
    material:c("Полиуретан, металл","Polyurethan, Metall"),dimensions:"23 × 11,5 × 10,5",
    variants:[v("0512173-051",c("Белая","Weiß"),c("Белый","Weiß"),["pouch-white"],{gtin:"8720994063196"}),v("0512173-011",c("Чёрная","Schwarz"),c("Чёрный","Schwarz"),["pouch-black"],{gtin:"8720994063202"})]},
  {id:"49996",category:"bags",brand:"Yehwang",title:c("Сумка с заклёпками","Handtasche mit Nieten"),
    description:c("Сумка с заклёпками и бахромой, застёгивается на молнию. Один ремень. Состав: 90 % полиуретан, 10 % металл.","Tasche mit Nieten, Fransen, Reißverschluss und einem Riemen. Zusammensetzung: 90 % Polyurethan, 10 % Metall."),
    material:c("Полиуретан, металл","Polyurethan, Metall"),dimensions:"34 × 4 × 26",
    variants:[
      v("0512787-551",c("Тёмно-коричневая","Dunkelbraun"),c("Тёмно-коричневый","Dunkelbraun"),["bag-brown"],{gtin:"8721199108965"}),
      v("0512787-051",c("Кремовая","Cremefarben"),c("Кремовый","Cremefarben"),["bag-cream","bag-cream-angle","bag-cream-worn","bag-cream-front"],{gtin:"8721199044904"}),
      v("0512787-011",c("Чёрная","Schwarz"),c("Чёрный","Schwarz"),["bag-black","bag-black-worn","bag-black-full"],{gtin:"8721199039894"}),
      v("0512787-311",c("Бордовая","Weinrot"),c("Бордовый","Weinrot"),["bag-wine"],{gtin:"8721199039900"})]},
  {id:"77554",category:"scarves",brand:"Yehwang",title:c("Платок с узором пейсли","Tuch mit Paisleymuster"),
    description:c("Квадратный платок с узорами пейсли и в горошек, с бахромой по краям. Размер: 70 × 70 см, состав: 100 % полиэстер.","Quadratisches Tuch mit Paisley- und Punktmuster und Fransen. Maße: 70 × 70 cm, Material: 100 % Polyester."),
    material:c("Полиэстер","Polyester"),dimensions:"70 × 70",
    variants:[v("0606444-312",c("Тёмно-красный","Dunkelrot"),c("Тёмно-красный","Dunkelrot"),["scarf-red","scarf-red-tied"],{gtin:"8721199190342"}),
      v("0606444-512",c("Тёмно-коричневый","Dunkelbraun"),c("Тёмно-коричневый","Dunkelbraun"),["scarf-brown","scarf-brown-tied"],{gtin:"8721199190359"})]},
  {id:"66633",category:"rings",brand:"lumé",title:c("Кольцо с сердцем","Ring mit Herz"),
    description:c("Золотистое кольцо с сердцем из нержавеющей стали марки 304. Доступны размеры 16, 17 и 18. В комплекте одно кольцо.","Goldfarbener Ring mit Herz aus Edelstahl 304. In den Größen 16, 17 und 18. Ein Ring pro Packung."),
    material:c("Нержавеющая сталь 304","Edelstahl 304"),
    variants:["16","17","18"].map((size,i)=>v(`0255256-185 ${size}`,c(`Золотистый · ${size}`,`Goldfarben · ${size}`),c("Золотистый","Goldfarben"),["ring-heart","ring-heart-styled","ring-heart-packaging"],{ringSize:size,gtin:["8721199164107","8721199164114","8721199164121"][i]}))},
  {id:"63232",category:"bracelets",brand:"lumé",title:c("Матовый браслет из стали","Mattierter Armreif aus Edelstahl"),
    description:c("Тонкий круглый браслет из нержавеющей стали 304 с матовой поверхностью. Ширина 3 мм. В комплекте один браслет.","Schmaler, runder Armreif aus mattiertem Edelstahl 304. Breite 3 mm. Ein Armreif pro Packung."),
    material:c("Нержавеющая сталь 304","Edelstahl 304"),dimensions:"6,55 × 6,55 × 0,3",
    variants:[v("0296756-187",c("Золотистый","Goldfarben"),c("Золотистый","Goldfarben"),["bangle-gold","bangle-gold-worn","bangle-gold-packaging"],{gtin:"8721199127546"}),v("0296756-117",c("Серебристый","Silberfarben"),c("Серебристый","Silberfarben"),["bangle-silver","bangle-silver-styled"],{gtin:"8721199127553"})]},
  {id:"72837",category:"necklaces",brand:"lumé",title:c("Цепочка с подвеской","Halskette mit Anhänger"),
    description:c("Золотистая цепочка из нержавеющей стали с подвеской и пресноводным жемчугом. В комплекте одна цепочка с подвеской.","Goldfarbene Halskette aus Edelstahl mit Anhänger und Süßwasserperlen. Eine Kette mit Anhänger pro Packung."),
    material:c("Нержавеющая сталь, пресноводный жемчуг","Edelstahl, Süßwasserperlen"),
    variants:[v("0219834-501",c("Золотистый","Goldfarben"),c("Золотистый","Goldfarben"),["pendant-necklace","pendant-necklace-styled","pendant-necklace-packaging"],{gtin:"8721199161243"})]},

  {id:"73923",category:"brooches",brand:"lumé",title:c("Золотистая брошь со стразами","Goldfarbene Brosche mit Strass"),
    description:c("Брошь из нержавеющей стали со стразами. В оформлении сочетаются округлые и каплевидные детали. В упаковке одна брошь.","Brosche aus Edelstahl mit Strass. Das Design verbindet runde und tropfenförmige Details. Eine Brosche pro Packung."),
    material:c("Нержавеющая сталь, стразы","Edelstahl, Strass"),dimensions:"8 × 1",
    variants:[v("0255359-182",c("Золотистый","Goldfarben"),c("Золотистый","Goldfarben"),["brooch-circle","brooch-circle-worn","brooch-circle-back"],{gtin:"8721199149524"})]},
  {id:"73924",category:"brooches",brand:"lumé",title:c("Брошь с животным мотивом","Brosche mit Tiermotiv"),
    description:c("Золотистая брошь с животным мотивом, из нержавеющей стали со стразами. В упаковке одна брошь.","Goldfarbene Brosche mit Tiermotiv aus Edelstahl mit Strass. Eine Brosche pro Packung."),
    material:c("Нержавеющая сталь, стразы","Edelstahl, Strass"),dimensions:"7,8 × 3",
    variants:[v("0255360-182",c("Золотистый","Goldfarben"),c("Золотистый","Goldfarben"),["brooch-animal","brooch-animal-worn","brooch-animal-worn-detail","brooch-animal-styled","brooch-animal-back"],{gtin:"8721199149531"})]},
  {id:"62850",category:"earrings",brand:"lumé",title:c("Серьги с морскими ракушками","Ohrhänger mit Muscheln"),
    description:c("Золотистые подвесные серьги из нержавеющей стали с морскими ракушками. В упаковке одна пара.","Goldfarbene Ohrhänger aus Edelstahl mit Meeresmuscheln. Ein Paar pro Packung."),
    material:c("Нержавеющая сталь, морские ракушки","Edelstahl, Meeresmuscheln"),dimensions:"7,6 × 2,2 × 2",
    variants:[v("0296625-188",c("Золотистые","Goldfarben"),c("Золотистый","Goldfarben"),["earrings-shell","earrings-shell-worn","earrings-shell-packaging"],{gtin:"8721199101843"})]},
  {id:"73862",category:"earrings",brand:"lumé",title:c("Овальные серьги со стразами","Ovale Ohrhänger mit Strass"),
    description:c("Золотистые овальные серьги из нержавеющей стали со стразами. В упаковке одна пара.","Goldfarbene ovale Ohrhänger aus Edelstahl mit Strass. Ein Paar pro Packung."),
    material:c("Нержавеющая сталь, стразы","Edelstahl, Strass"),dimensions:"2,8 × 1,5 × 2",
    variants:[v("0297367-188",c("Золотистые","Goldfarben"),c("Золотистый","Goldfarben"),["earrings-ellipse","earrings-ellipse-packaging"],{gtin:"8721199218299"})]},


  {id:"68417",category:"anklets",brand:"Yehwang",title:c("Многослойный браслет на ногу","Mehrreihiges Fußkettchen"),
    description:c("Золотистый браслет на ногу из нержавеющей стали. Несколько тонких цепочек собраны в одно украшение. В упаковке один браслет.",
      "Goldfarbenes Fußkettchen aus Edelstahl. Mehrere feine Ketten bilden ein Schmuckstück. Ein Fußkettchen pro Packung."),
    material:c("Нержавеющая сталь","Edelstahl"),dimensions:"22 + 5 + 2",
    variants:[v("0219781-183",c("Золотистый","Goldfarben"),c("Золотистый","Goldfarben"),["anklet","anklet-extra"],{gtin:"8720994073775"})]},
  {id:"59550",category:"hairAccessories",brand:"Yehwang",title:c("Заколка-краб с леопардовым узором","Haarklammer mit Leopardenmuster"),
    description:c("Акриловая заколка-краб с леопардовым рисунком. Два оттенка: хаки и кофейно-коричневый. В упаковке одна заколка.",
      "Haarklammer aus Acryl mit Leopardenmuster in Khaki oder Kaffeebraun. Eine Haarklammer pro Packung."),
    material:c("Акрил","Acryl"),dimensions:"7,6 × 4,2",
    variants:[v("0512911-537",c("Хаки","Khaki"),c("Хаки","Khaki"),["clip-khaki","clip-khaki-worn"],{gtin:"8721199029444"}),
      v("0512911-507",c("Кофейно-коричневая","Kaffeebraun"),c("Кофейно-коричневый","Kaffeebraun"),["clip-coffee","clip-coffee-front"],{gtin:"8721199029451"})]},

  ...verifiedYehwangBatch1,
  ...verifiedYehwangBatch2,
  ...verifiedYehwangBatch3,
  ...verifiedYehwangBatch4,
  ...verifiedYehwangBatch5,
  ...verifiedYehwangBatch6,
  ...verifiedYehwangBatch7,
  ...verifiedYehwangBatch8,
  ...verifiedYehwangBatch9,
  ...verifiedYehwangBatch10,
];
export type PublicJewelryStyle = Style;
// These rows contain customer-facing information only: no wholesale prices, stock or checkout.
// Owner's current scope: hold other accessories in source without exposing
// cards, search results, recommendations or direct detail routes.
export const publicJewelryStyles = styles.filter(({category})=>category==="cosmeticBags"||departmentOfJewelry(category)==="jewelry");
export function accessoryPrice(cents:number, locale:Locale, at:number) {
  return Intl.NumberFormat(locale === "ru" ? "ru-RU" : "de-DE",{style:"currency",currency:"EUR"}).format(catalogGrossPrice(cents / 100,at));
}
export { matchStyleVariants } from "./jewelry-lookbook-filter";
