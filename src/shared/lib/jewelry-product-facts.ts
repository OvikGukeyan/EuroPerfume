import type { Locale } from "./jewelry-preview";

type Copy = Record<Locale,string>;
type Fact = readonly [Copy, Copy];
type RecordFacts = { weight?: number; unit?: "piece" | "pair"; season?: Copy; simple?: true; facts: Fact[]; highlights: Copy[] };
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
  "79780": {"weight":6.0,"unit":"piece","season":{"ru":"Всесезонный","de":"Ganzjährig"},"simple":true,"facts":[[{"ru":"Регулировка размера","de":"Größenverstellung"},{"ru":"Да","de":"Verstellbar"}]],"highlights":[{"ru":"Регулируемое золотистое кольцо из нержавеющей стали с двумя декоративными камнями. Цвет вставок на выбор.","de":"Verstellbarer goldfarbener Edelstahlring mit zwei Schmucksteinen. Die Farbe der Steine ist wählbar."}]},
  "80256": {"weight":8.8,"unit":"piece","season":{"ru":"Всесезонный","de":"Ganzjährig"},"simple":true,"facts":[[{"ru":"Регулировка размера","de":"Größenverstellung"},{"ru":"Да","de":"Verstellbar"}]],"highlights":[{"ru":"Регулируемое золотистое кольцо из нержавеющей стали с цирконами тёплого оттенка.","de":"Verstellbarer goldfarbener Edelstahlring mit warmtonigen Zirkonen."}]},
  "72356": {"weight":6.8,"unit":"piece","season":{"ru":"Всесезонный","de":"Ganzjährig"},"simple":true,"facts":[[{"ru":"Регулировка размера","de":"Größenverstellung"},{"ru":"Да","de":"Verstellbar"}]],"highlights":[{"ru":"Открытое регулируемое кольцо из нержавеющей стали с плавными завитками. Два цвета на выбор.","de":"Offener, verstellbarer Edelstahlring mit weich geschwungenen Enden. In zwei Farben erhältlich."}]},
  "71049": {"weight":5.0,"unit":"piece","season":{"ru":"Всесезонный","de":"Ganzjährig"},"simple":true,"facts":[[{"ru":"Регулировка размера","de":"Größenverstellung"},{"ru":"Да","de":"Verstellbar"}]],"highlights":[{"ru":"Открытое регулируемое кольцо из нержавеющей стали с волнистой линией и стразами.","de":"Offener, verstellbarer Edelstahlring mit geschwungener Linie und Strasssteinen."}]},
  "80277": {"weight":7.5,"unit":"piece","season":{"ru":"Всесезонный","de":"Ganzjährig"},"simple":true,"facts":[],"highlights":[{"ru":"Золотистый браслет из нержавеющей стали с прозрачной вставкой в форме сердца. Остальные украшения на фото не входят в комплект.","de":"Goldfarbener Edelstahl-Armreif mit einem klaren, herzförmigen Stein. Weitere Schmuckstücke auf dem Foto sind nicht enthalten."}]},
  "80278": {"weight":7.6,"unit":"piece","season":{"ru":"Всесезонный","de":"Ganzjährig"},"simple":true,"facts":[],"highlights":[{"ru":"Золотистый браслет из нержавеющей стали с прозрачной вставкой овальной формы. Остальные украшения на фото не входят в комплект.","de":"Goldfarbener Edelstahl-Armreif mit einem klaren, ovalen Stein. Weitere Schmuckstücke auf dem Foto sind nicht enthalten."}]},
  "76174": {"weight":12.7,"unit":"piece","season":{"ru":"Осень / зима","de":"Herbst / Winter"},"simple":true,"facts":[],"highlights":[{"ru":"Золотистый браслет из нержавеющей стали с цветными акриловыми сердечками. Четыре цвета вставок на выбор.","de":"Goldfarbenes Edelstahlarmband mit farbigen Acrylherzen. Vier Farben zur Auswahl."}]},
  "70453": {"weight":6.1,"unit":"piece","season":{"ru":"Всесезонный","de":"Ganzjährig"},"simple":true,"facts":[[{"ru":"Форма","de":"Form"},{"ru":"Звёзды","de":"Sterne"}]],"highlights":[{"ru":"Многослойная золотистая цепочка на ногу со звёздами и стразами. В комплекте один браслет.","de":"Mehrreihiges goldfarbenes Fußkettchen mit Sternen und Strasssteinen. Ein Fußkettchen pro Packung."}]},
  "74767": {"weight":18.6,"unit":"piece","season":{"ru":"Всесезонный","de":"Ganzjährig"},"simple":true,"facts":[[{"ru":"Форма","de":"Form"},{"ru":"Сердечки","de":"Herzen"}]],"highlights":[{"ru":"Золотистый браслет на ногу из нержавеющей стали со звеньями в форме сердечек. В комплекте один браслет.","de":"Goldfarbenes Fußkettchen aus Edelstahl mit herzförmigen Gliedern. Ein Fußkettchen pro Packung."}]},
  "80212": {"weight":12.3,"unit":"piece","season":{"ru":"Всесезонный","de":"Ganzjährig"},"simple":true,"facts":[[{"ru":"Форма","de":"Form"},{"ru":"Округлый квадрат","de":"Abgerundetes Quadrat"}]],"highlights":[{"ru":"Тонкая золотистая цепочка из нержавеющей стали с белым цирконом в округлой квадратной оправе.","de":"Feine goldfarbene Edelstahlkette mit weißem Zirkon in einer abgerundet-quadratischen Fassung."}]},
  "80213": {"weight":11.3,"unit":"pair","season":{"ru":"Всесезонный","de":"Ganzjährig"},"simple":true,"facts":[[{"ru":"Форма","de":"Form"},{"ru":"Квадратные подвески","de":"Quadratische Anhänger"}]],"highlights":[{"ru":"Золотистые серьги из нержавеющей стали с квадратными подвесками из циркона. Три цвета вставки на выбор. В комплекте одна пара.","de":"Goldfarbene Edelstahl-Ohrhänger mit quadratischen Zirkonanhängern. Drei Steinfarben zur Auswahl. Enthält ein Paar."}]},
  "80768": {"weight":14.6,"unit":"pair","season":{"ru":"Всесезонный","de":"Ganzjährig"},"simple":true,"facts":[[{"ru":"Форма","de":"Form"},{"ru":"Фигурная дуга","de":"Geschwungene Form"}]],"highlights":[{"ru":"Компактные серьги-кольца из нержавеющей стали с фигурной дугой и цирконом. Золотистый и серебристый варианты. В комплекте одна пара.","de":"Kompakte Creolen aus Edelstahl mit geschwungener Form und Zirkon. In Gold- und Silberfarbe erhältlich. Enthält ein Paar."}]},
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
  "51695":{"weight": 15.7, "facts": [[{"ru": "Комплектация", "de": "Lieferumfang"}, {"ru": "1 шт.", "de": "1 Stück"}]], "highlights": [{"ru": "Бусины в форме сердец на браслете длиной 18,5 см.", "de": "Herzförmige Perlen an einem 18,5 cm langen Armband."}]},
  "79750":{"weight": 10, "facts": [[{"ru": "Комплектация", "de": "Lieferumfang"}, {"ru": "1 пара", "de": "1 Paar"}]], "highlights": [{"ru": "Прямоугольные вставки в трёх оттенках.", "de": "Rechteckige Steine in drei Farbtönen."}]},
  "80211":{"weight": 9.4, "facts": [[{"ru": "Комплектация", "de": "Lieferumfang"}, {"ru": "1 пара", "de": "1 Paar"}]], "highlights": [{"ru": "Овальные вставки в трёх оттенках.", "de": "Ovale Steine in drei Farbtönen."}]},
  "80209":{"weight": 14.3, "facts": [[{"ru": "Комплектация", "de": "Lieferumfang"}, {"ru": "1 шт.", "de": "1 Stück"}]], "highlights": [{"ru": "Геометрические подвески с разноцветными вставками.", "de": "Geometrische Anhänger mit mehrfarbigen Steinen."}]},
  "80210":{"weight": 11.2, "facts": [[{"ru": "Комплектация", "de": "Lieferumfang"}, {"ru": "1 шт.", "de": "1 Stück"}]], "highlights": [{"ru": "Одиночная подвеска: выберите цвет вставки.", "de": "Ein einzelner Anhänger mit wählbarer Steinfarbe."}]},
  "71168":{"weight": 103, "facts": [[{"ru": "Комплектация", "de": "Lieferumfang"}, {"ru": "1 шт.", "de": "1 Stück"}], [{"ru": "Застёжка", "de": "Verschluss"}, {"ru": "Молния", "de": "Reißverschluss"}]], "highlights": [{"ru": "Косметичка с контрастным горошком, 100 % полиэстер.", "de": "Kosmetiktasche mit kontrastierenden Punkten, aus 100 % Polyester."}]},
  "63382":{"weight": 11.6, "facts": [[{"ru": "Комплектация", "de": "Lieferumfang"}, {"ru": "1 шт.", "de": "1 Stück"}]], "highlights": [{"ru": "Золотистая металлическая брошь с округлым силуэтом.", "de": "Goldfarbene Metallbrosche in runder Form."}]},
  "70385":{"weight": 12.06, "facts": [[{"ru": "Комплектация", "de": "Lieferumfang"}, {"ru": "1 шт.", "de": "1 Stück"}]], "highlights": [{"ru": "Брошь в форме солнца с центральной вставкой.", "de": "Sonnenförmige Brosche mit zentralem Stein."}]},
  "79396":{"weight": 8.5, "facts": [[{"ru": "Комплектация", "de": "Lieferumfang"}, {"ru": "1 шт.", "de": "1 Stück"}], [{"ru": "Регулировка размера", "de": "Größenverstellung"}, {"ru": "Нет", "de": "Nicht verstellbar"}]], "highlights": [{"ru": "Акцентное кольцо с коричневыми вставками.", "de": "Markanter Ring mit braunen Einsätzen."}]},
  "79753":{"weight": 7.6, "facts": [[{"ru": "Комплектация", "de": "Lieferumfang"}, {"ru": "1 шт.", "de": "1 Stück"}], [{"ru": "Регулировка размера", "de": "Größenverstellung"}, {"ru": "Нет", "de": "Nicht verstellbar"}]], "highlights": [{"ru": "Выразительная вставка в форме капли.", "de": "Auffälliger Stein in Tropfenform."}]},
  "80217":{"weight": 6.2, "facts": [[{"ru": "Комплектация", "de": "Lieferumfang"}, {"ru": "1 шт.", "de": "1 Stück"}], [{"ru": "Регулировка размера", "de": "Größenverstellung"}, {"ru": "Да", "de": "Verstellbar"}]], "highlights": [{"ru": "Зелёная вставка и регулируемый размер.", "de": "Grüner Stein und verstellbare Größe."}]},
  "80220":{"weight": 5.6, "facts": [[{"ru": "Комплектация", "de": "Lieferumfang"}, {"ru": "1 шт.", "de": "1 Stück"}], [{"ru": "Регулировка размера", "de": "Größenverstellung"}, {"ru": "Нет", "de": "Nicht verstellbar"}]], "highlights": [{"ru": "Яркая красная вставка в форме сердца.", "de": "Leuchtend roter Stein in Herzform."}]},
  "75695":{"weight": 163, "facts": [[{"ru": "Комплектация", "de": "Lieferumfang"}, {"ru": "1 шт.", "de": "1 Stück"}], [{"ru": "Застёжка", "de": "Verschluss"}, {"ru": "Молния", "de": "Reißverschluss"}]], "highlights": [{"ru": "Фактурная косметичка на молнии в двух цветах.", "de": "Kosmetiktasche mit strukturierter Oberfläche und Reißverschluss in zwei Farben."}]},
  "80002":{weight:16,unit:"piece",facts:[f(accent,"Прямоугольные вставки из акрила и страз","Rechteckige Einsätze aus Acryl und Strass")],highlights:[c("Три цвета вставок на выбор.","Drei Farben für die Einsätze zur Auswahl.")]},
  "75826":{weight:163,unit:"piece",facts:[f(pattern,"Полоски","Streifen"),f(closure,"Молния","Reißverschluss")],highlights:[c("Полосатая косметичка на молнии.","Gestreifte Kosmetiktasche mit Reißverschluss.")]},
  "62343":{unit:"piece",season:all,simple:true,facts:[f(pattern,"Сердце","Herz"),f(closure,"Карабин","Karabiner"),f(accent,"Эмаль и стразы","Emaille und Strass")],highlights:[c("Один шарм выбранного цвета. Другие украшения на фото показаны для примера.","Ein Charm in der gewählten Farbe. Weitere Schmuckstücke auf dem Foto sind Dekoration.")]},
  "78139":{weight:45.7,unit:"piece",season:winter,simple:true,facts:[f(form,"Колье без подвески","Kette ohne Anhänger"),f(accent,"Гранёные акриловые бусины","Facettierte Acrylperlen")],highlights:[c("Гранёные бусины с переходами цвета.","Facettierte Perlen mit Farbverläufen.")]},
  "79748":{weight:11.3,unit:"piece",season:all,simple:true,facts:[f(pattern,"Геометрический","Geometrisch"),f(accent,"Циркон","Zirkon")],highlights:[c("Подвеска из цирконов нескольких форм.","Anhänger mit Zirkonen in mehreren Formen.")]},
};

const charmSpecs:Record<string,{weight:number;dimensions:string}>={
  "0255155-002":{weight:6.01,dimensions:"1,77 × 1,28 × 2"},
  "0255155-302":{weight:4.65,dimensions:"1,85 × 1,65 × 2"},
  "0255155-182":{weight:4.87,dimensions:"1,8 × 1,3 × 2"},
};

export const jewelryHighlights = (id:string,locale:Locale):string[] => facts[id]?.highlights.map(h=>h[locale])??[];
export function jewelryProductFacts(id:string,locale:Locale,sku?:string):[string,string][] {
  const item=facts[id];
  if(!item)return [];
  const [pack,weight,season,series] = [c("Комплектация","Lieferumfang"),c("Вес по данным поставщика","Gewicht laut Lieferant"),c("Сезон","Saison"),c("Серия","Kollektion")];
  const allFacts:Fact[]=[...item.facts];
  if(item.season) allFacts.push([season,item.season]);
  if(item.simple) allFacts.push([series,c("Базовая серия","Simple Series")]);
  if(item.unit) allFacts.push([pack,item.unit==="pair"?c("1 пара","1 Paar"):c("1 шт.","1 Stück")]);
  const exact=id==="62343" && sku ? charmSpecs[sku] : undefined;
  if(exact) allFacts.push([dimensions,c(`${exact.dimensions} см`,`${exact.dimensions} cm`)]);
  const grams=exact?.weight ?? item.weight;
  if(grams!==undefined) allFacts.push([weight,c(`${grams.toLocaleString("ru-RU")} г`,`${grams.toLocaleString("de-DE")} g`)]);
  return allFacts.map(([label,value])=>[label[locale],value[locale]]);
}
