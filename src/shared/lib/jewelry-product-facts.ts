import type { Locale } from "./jewelry-preview";

type Copy = Record<Locale,string>;
type Fact = readonly [Copy, Copy];
type RecordFacts = { weight: number; unit?: "piece" | "pair"; season?: Copy; simple?: true; facts: Fact[]; highlights: Copy[] };
const c = (ru:string,de:string):Copy=>({ru,de});
const f = (label:Copy,ru:string,de:string):Fact=>[label,c(ru,de)];
const pattern=c("Мотив","Motiv");
const accent=c("Вставки и детали","Besatz und Details");
const form=c("Форма","Form");
const dimensions=c("Размеры","Maße");
const design=c("Стиль","Stil");
const all=c("Всесезонный","Ganzjährig");
const summer=c("Весна / лето","Frühjahr / Sommer");
const winter=c("Осень / зима","Herbst / Winter");
const closure=c("Застёжка","Verschluss");
const facts:Record<string,RecordFacts> = {
  "75769":{weight:10.9,unit:"pair",season:all,simple:true,facts:[f(pattern,"Геометрический","Geometrisch"),f(accent,"Циркон","Zirkon")],highlights:[c("Выразительная геометрия и блеск вставок.","Klare Geometrie mit funkelnden Zirkonen.")]},
  "66838":{weight:25,unit:"piece",season:all,simple:true,facts:[f(dimensions,"14,4 × 13,3 × 5 см","14,4 × 13,3 × 5 cm"),f(form,"Округлая оправа","Runde Fassung"),f(c("Материал линз","Glasmaterial"),"TAC","TAC")],highlights:[c("Двойная перемычка и широкий выбор оттенков линз.","Doppelsteg und eine Auswahl unterschiedlicher Glasfarben.")]},
  "80909":{weight:11.5,unit:"pair",season:all,simple:true,facts:[f(form,"Кольца","Creolen")],highlights:[c("Фактурная дуга с небольшими шариками.","Die schmale Rundung ist mit kleinen Kugeln verziert.")]},
  "16392":{weight:140,facts:[f(c("Состав","Zusammensetzung"),"95 % полиуретан, 5 % металл","95 % Polyurethan, 5 % Metall")],highlights:[c("Формат для косметики и дорожных мелочей.","Platz für Kosmetik und kleine Reiseutensilien.")]},
  "49996":{weight:297,unit:"piece",season:winter,simple:true,facts:[f(closure,"Молния","Reißverschluss"),f(c("Ремень","Riemen"),"Один ремень","Ein Riemen"),f(accent,"Заклёпки, бахрома","Nieten, Fransen")],highlights:[c("Выразительный силуэт с бахромой и металлическими деталями.","Markante Silhouette mit Fransen und Metalldetails.")]},
  "77554":{weight:93,unit:"piece",season:winter,simple:true,facts:[f(form,"Квадратный платок","Quadratisches Tuch"),f(pattern,"Пейсли и горошек","Paisley und Punkte"),f(c("Состав","Zusammensetzung"),"100 % полиэстер","100 % Polyester")],highlights:[c("Два узора в одном платке, с бахромой по краям.","Zwei Muster in einem Tuch, eingefasst mit Fransen.")]},
  "66633":{weight:12.4,unit:"piece",season:all,simple:true,facts:[f(pattern,"Сердце","Herz"),f(c("Регулировка размера","Größenverstellung"),"Нет","Nicht verstellbar")],highlights:[c("Цельное кольцо с объёмным сердцем.","Geschlossener Ring mit plastisch geformtem Herz.")]},
  "63232":{weight:9.2,unit:"piece",season:all,simple:true,facts:[f(form,"Круглый браслет","Runder Armreif"),f(c("Отделка","Oberfläche"),"Матовая","Mattiert"),f(c("Ширина","Breite"),"3 мм","3 mm")],highlights:[c("Тонкий профиль: можно носить отдельно или сочетать с другими браслетами.","Schmales Profil zum Einzeltragen oder Kombinieren.")]},
  "72837":{weight:25.6,unit:"piece",season:all,simple:true,facts:[f(accent,"Пресноводный жемчуг","Süßwasserperlen"),f(dimensions,"38 + 5 + 2 см","38 + 5 + 2 cm"),f(form,"Короткая цепочка с подвеской","Kurze Halskette mit Anhänger")],highlights:[c("Золотистая цепочка с жемчужными акцентами.","Goldfarbene Kette mit Akzenten aus Süßwasserperlen.")]},
  "73923":{weight:16.4,unit:"piece",season:all,simple:true,facts:[f(pattern,"Круги и капли","Kreise und Tropfen"),f(accent,"Стразы","Strass")],highlights:[c("Вытянутый силуэт с округлыми и каплевидными деталями.","Langgezogene Silhouette mit runden und tropfenförmigen Details."),c("На фото показана посадка на лацкане.","Die Trageaufnahme zeigt die Brosche am Revers.")]},
  "73924":{weight:19.7,unit:"piece",season:all,simple:true,facts:[f(pattern,"Фигурка животного","Tiermotiv"),f(accent,"Стразы","Strass"),f(design,"Для повседневных образов","Für Alltagslooks")],highlights:[c("Вытянутая золотистая фигурка со сверкающими стразами.","Goldfarbene Tierfigur mit funkelnden Strasssteinen."),c("На фото видно, как брошь смотрится на лацкане джинсовой куртки.","Die Trageaufnahmen zeigen die Brosche am Revers einer Jeansjacke.")]},
  "62850":{weight:18.25,unit:"pair",season:summer,facts:[f(accent,"Морские ракушки","Meeresmuscheln"),f(closure,"Штифт","Stecker"),f(c("Серия","Kollektion"),"Романтическая серия","Romantic Series")],highlights:[c("Длинные серьги с подвесками из ракушек.","Lange Ohrhänger mit Muschelelementen.")]},
  "73862":{weight:7.8,unit:"pair",season:all,simple:true,facts:[f(pattern,"Овал","Oval"),f(accent,"Стразы","Strass")],highlights:[c("Овальные подвески со стразами.","Ovale Anhänger mit Strassbesatz.")]},
  "68417":{weight:11.2,unit:"piece",season:summer,simple:true,facts:[f(form,"Многослойная цепочка","Mehrreihige Kette")],highlights:[c("На фото показано, как браслет выглядит на ноге.","Das Tragefoto zeigt das Fußkettchen am Knöchel.")]},
  "59550":{weight:22,unit:"piece",season:winter,simple:true,facts:[f(pattern,"Леопардовый","Leopardenmuster"),f(form,"Заколка-краб","Haarklammer")],highlights:[c("Акриловая заколка для собранных волос.","Haarklammer aus Acryl zum Hochstecken.")]},
};

export const jewelryHighlights = (id:string,locale:Locale):string[] => facts[id]?.highlights.map(h=>h[locale])??[];
export function jewelryProductFacts(id:string,locale:Locale):[string,string][] {
  const item=facts[id];
  if(!item)return [];
  const [pack,weight,season,series] = [c("Комплектация","Lieferumfang"),c("Вес по данным поставщика","Gewicht laut Lieferant"),c("Сезон","Saison"),c("Серия","Kollektion")];
  const allFacts:Fact[]=[...item.facts];
  if(item.season) allFacts.push([season,item.season]);
  if(item.simple) allFacts.push([series,c("Базовая серия","Simple Series")]);
  if(item.unit) allFacts.push([pack,item.unit==="pair"?c("1 пара","1 Paar"):c("1 шт.","1 Stück")]);
  allFacts.push([weight,c(`${item.weight.toLocaleString("ru-RU")} г`,`${item.weight.toLocaleString("de-DE")} g`)]);
  return allFacts.map(([label,value])=>[label[locale],value[locale]]);
}
