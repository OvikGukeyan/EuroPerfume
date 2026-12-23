import type {BottleLanguage,BottleOption} from './assistant-bottle-reference';
import {gourmandAccentMatch,hasListedSpice,matchDirections,type DirectionPicker,type GourmandAccent} from './assistant-directions';
import {checkoutFaq} from './assistant-checkout-faq';
import {catalogName,lookupCatalogName,type CatalogName} from './assistant-name-search';
import type {PersianGoldGiftState} from './persian-gold-gift';
import type {MontaleGiftState} from './montale-gift';
export type Language = 'ru' | 'de';
export type Label = Record<Language, string>;
export type Format = {ml: number; cents: number; kind: 'decant' | 'bottle'; physicalStock?: boolean; purchaseProductId?: number};
export type Fragrance = {
  id: number; name: string; brand: string; perfumer: string | null;
  concentration: string | null; tags: Label[]; gender: string | null;
  notes: (Label & {stage: string})[]; families: Label[]; formats: Format[]; image?:string;
};
export type Card = Omit<Fragrance, 'gender' | 'tags' | 'formats' | 'notes' | 'families' | 'image'> & {
  formats: Format[]; matches: string[]; pyramid?: {name: string; stage: string}[]; group?: string[];
  detail?:{description:string;image?:string;priceOpen?:boolean};
};
export type Answer = {text: string; cards?: Card[]; followup?: string; link?: string; support?: boolean; choices?: string[]; catalogOptions?: CatalogName[]; consultationChoices?:boolean; replyPrompt?: boolean; directionPicker?: DirectionPicker; referenceSource?: string; bottleOptions?:BottleOption[]; bottleLanguage?:BottleLanguage; moreRecommendationIds?: number[]};
export const fold = (s: string) => s.toLowerCase().replace(/ß/g,'ss').replace(/ё/g,'е').normalize('NFD')
  .replace(/[\u0300-\u036f]/g,'').replace(/[^\p{L}\p{N}]+/gu,' ').trim();
const stem = (s:string) => s.replace(/(?<=[а-я]{4})(иями|ями|ами|ого|ому|ыми|ими|ый|ий|ая|ое|ые|ый|ом|ой|ою|ую|ей|ью|ий|ые|и|ы|у|е|а|я|о)$/u,'');
export const norm = (s:string) => fold(s).split(' ').map(stem).join(' ');
export const contains = (q:string,s:string) => !!s && (' '+q+' ').includes(' '+s+' ');
const terms = [
  ['тубероза','туберозу','туберозой','туберозы','tuberose'],
  ['инжир','инжиром','инжира','фига','feige','fig','figs'],
  ['ваниль','ванили','ванилью','vanille','vanilla'],
  ['ирис','ириса','ирисом','iris','orris'],
  ['жасмин','жасмином','жасмина','jasmin','jasmine'],
  ['мускус','мускуса','мускусом','moschus','musk'],
  ['бергамот','бергамота','бергамотом','bergamotte','bergamot'],
  ['роза','розы','розой','розу','rose','rosen'],
  ['пачули','patchouli','patschuli'],
  ['персик','персиком','персика','pfirsich','peach'],
  ['ветивер','ветивером','ветивера','vetiver'],
  ['сандал','сандалом','сандала','sandelholz','sandalwood'],
  ['уд','уда','удом','oud','agarholz','agarwood'],
  ['амброксан','амброксаном','ambroxan'],
  ['апельсин','orange','sweet orange'],
  ['апельсиновый цвет','цветок апельсина','цветы апельсина','флердоранж','orangenblute','orangenbluten','orange blossom'],
  ['кофе','kaffee','coffee','black coffee'],
  ['лаванда','лавандой','lavendel','lavender'],
  ['кедр','кедром','cedar','cedarwood','zeder','zedernholz'],
  ['амбра','амбровый','амбровые','amber','amberig','ambrig','ambernoten'],
  ['бобы тонка','тонка','tonkabohne','tonkabohnen','tonka bean'],
  ['мандарин','mandarine','mandarin'],
  ['элеми','elemi'],
  ['белые цветы','weisse bluten','white flowers'],
  ['древесные','древесный','древесная','древесное','древесных','древесной','holzig','holzige','holziges','woody'],
  ['цветочные','цветочный','цветочная','цветочную','цветочное','цветочных','blumig','blumige','blumiges','floral'],
  ['фруктовые','фруктовый','фруктовая','фруктовое','фруктовых','fruchtig','fruchtige','fruity'],
  ['цитрусовые','цитрусовый','цитрусовая','цитрусовых','zitrisch','zitrische','citrus'],
  ['гурманские','гурманский','гурманский','gourmand','gourmandig'],
  ['восточные','восточный','восточных','orientalisch','oriental','orientalische'],
  ['кожаные','кожаный','кожаная','leder','ledrig','leather'],
  ['фужерные','фужерный','фужерных','fougere'],
  ['акватические','акватический','aquatisch','aquatic'],
  ['пряный','пряная','пряное','пряные','пряных','wurzig','wurzige','wurziges','spicy'],
  ['сладкий','сладкая','сладкое','сладкие','suss','susse','sweet'],
].map(l => l.map(norm));
const nameAliases: Record<string,string[]> = {
  'bdk parfums':['бдк','bdk'], 'tom ford':['том форд'],
  'amouage':['амуаж','амуа́ж'], 'byredo':['байредо','биредо'], 'nishane':['нишане'],
  'kilian (by kilian)':['килиан','киллиан','киллиана','by kilian','kilian'],
  'frederic malle':['фредерик маль','фредерик малль'], 'guerlain':['герлен','герлана'],
  'xerjoff':['ксерджофф','ксерджов'], 'creed':['крид'], 'diptyque':['диптик'],
  'initio':['инитио'], 'nasomatto':['насоматто'], 'maison francis kurkdjian':['мфк','куркджан','mfk'],
  'memo paris':['мемо','memo'], 'attar collection':['аттар','атар','attar'],
  'clive christian':['клайв кристиан','клайв кристин'], 'dries van noten':['дрис ван нотен'],
  'quentin bisch':['кентен биш','кентена биша','квентин биш','квентина биша'],
  'francis kurkdjian':['франсис куркджан','франсиса куркджана'],
  'alberto morillas':['альберто морильяс','альберто морильяса'],
  'dominique ropion':['доминик ропьон','доминика ропьона'],
  'delphine jelk':['дельфин джелк','дельфины джелк'],
  'geza schoen':['геза шён','гезы шёна','geza schon'],
  'good girl gone bad':['гуд герл гон бэд','гуд герл гон бед'],
  'gris charnel':['гри шарнель','гри шарнел'],
  'fleur du mal':['флер дю маль','флёр дю маль'],
  'the persian gold':['персиан голд','persian gold'],
};
export const aliases = (s:string) => [norm(s), ...(nameAliases[fold(s)] ?? nameAliases[s.toLowerCase()] ?? []).map(norm)];
export const scentAliases = (l: Label) => {
  const keys = [l.ru,l.de].map(norm).filter(Boolean);
  return [...new Set(keys.flatMap(k => terms.find(t=>t.includes(k)) ?? [k]))];
};
const negative = /(?:^| )(?:без|ohne|without|не хочу|не люблю|не нравил[а-я]*|не нравит[а-я]*|mag nicht|mochte nicht|don t like|didn t like|kein(?:e|en)?|not|no) (?:нот[уаы]? |нотк[иу]? |note[ns]? )?$/u;
// Follow-ups append to the query; the most recent mention wins across aliases.
const lastScentMention = (q:string, keys:string[]) => {
  const padded = ' '+q+' ';
  let latest: {term:string; end:number; exclude:boolean} | undefined;
  for (const term of keys) {
    const i = padded.lastIndexOf(' '+term+' ');
    const end = i+term.length;
    if (i<0 || (latest && (end<latest.end || (end===latest.end && term.length<=latest.term.length)))) continue;
    latest = {term,end,exclude:negative.test(padded.slice(0,i).trimEnd()+' ')};
  }
  return latest;
};
// Keep only known catalog exclusions, not the shopper's arbitrary text or identity.
export function rememberScentExclusions(previous:string,question:string,data:Fragrance[],lang:Language):string {
  const spiceText=fold(question).replace(/(?:^| )(?:не прян[а-я]*|nicht wurzig)(?= |$)/gu,lang==='ru'?' без пряных ':' ohne würzig ');
  const q=norm([previous,spiceText].filter(Boolean).join(' '));
  if(!/(?:^| )(?:без|ohne|without|не хочу|не люблю|не нравил[а-я]*|не нравит[а-я]*|mag nicht|mochte nicht|don t like|didn t like|kein(?:e|en)?|not|no) /u.test(q))return '';
  const exclusions=new Map<number,string>();
  for(const label of [{ru:'Пряные',de:'Würzig'},...data.flatMap(r=>[...r.notes,...r.families])]){
    const last=lastScentMention(q,scentAliases(label));
    if(last?.exclude&&!exclusions.has(last.end))exclusions.set(last.end,(lang==='ru'?'без ':'ohne ')+(label[lang]||label.ru).trim());
  }
  const picked:string[]=[];
  let size=0;
  for(const [,value] of [...exclusions].sort(([a],[b])=>b-a)){
    if(size+value.length+1>90)break;
    picked.unshift(value);size+=value.length+1;
  }
  return picked.join(' ');
}
const ru = (lang:Language,a:string,b:string) => lang==='ru'?a:b;
const noMatch = (lang:Language):Answer => ({text:ru(lang,'По этим условиям сейчас нет доступных совпадений в нашем каталоге. Могу поискать в нашем каталоге, если изменить объём, бюджет или одну из нот.','Aktuell ist kein passender Duft in unserem Sortiment verfügbar. Wir können mit einer anderen Größe, einem anderen Budget oder einer anderen Duftnote weitersuchen.')});
const unsure = (lang:Language):Answer => ({text:ru(lang,'Не хочу гадать. Напиши название, бренд или парфюмера, либо укажи 1–2 ноты, объём и бюджет. Если вопрос не о подборе, могу показать, как обратиться в поддержку.','Ich möchte nicht raten. Nenne mir einen Duft, eine Marke oder einen Parfümeur, oder beschreibe 1–2 Noten, Größe und Budget. Bei anderen Fragen helfe ich dir, den Support zu erreichen.'),support:true});
const scentKey = (note:Label) => [norm(note.ru), norm(note.de)].join('|');
const priceIntent=/(?:^| )(?:цен[ауые]|ценник|стоимость|сколько(?: .{0,42})? стоит|preis(?:e)?|kostet|wie viel|price|cost)(?: |$)/u;
const priceOnly=/^(?:(?:а |и |а вот |und )?(?:цена|какая цена|сколько стоит|сколько он стоит|стоимость|preis|wie viel kostet er|wie viel kostet das|price|how much))$/u;
const detailCard=(r:Fragrance,lang:Language,priceOpen:boolean):Required<Pick<Card,'pyramid'|'group'|'detail'>>=>{
  const label=(n:Label)=>(n[lang]||n.ru).trim();
  const group=[...new Set(r.families.map(label).filter(Boolean))];
  const pyramid=r.notes.flatMap(n=>label(n)?[{name:label(n),stage:n.stage}]:[]);
  const list=new Intl.ListFormat(lang==='ru'?'ru-RU':'de-DE',{type:'conjunction'});
  const describe=(stage:string)=>{
    const notes=[...new Set(pyramid.filter(n=>n.stage===stage).map(n=>n.name))].slice(0,2);
    return notes.length?list.format(notes.map(n=>lang==='ru'?n.toLocaleLowerCase('ru-RU'):n)):'';
  };
  const top=describe('TOP'),heart=describe('HEART'),base=describe('BASE');
  // Only derive text from the storefront's own family and pyramid entries.
  const character=group.length?ru(lang,`Направление: ${group.join(', ').toLocaleLowerCase('ru-RU')}.`,`Duftrichtung: ${group.join(', ')}.`):'';
  const segments=[top&&ru(lang,`в начале ${top}`,`im Auftakt ${top}`),heart&&ru(lang,`в сердце ${heart}`,`im Herzen ${heart}`),
    base&&ru(lang,`в базе ${base}`,`in der Basis ${base}`)].filter(Boolean);
  const notes=segments.length?ru(lang,`По нотам: ${segments.join('; ')}.`,`Die Noten: ${segments.join('; ')}.`):pyramid.length
    ?ru(lang,`Ноты: ${list.format(pyramid.slice(0,3).map(n=>n.name.toLocaleLowerCase('ru-RU')))}.`,`Duftnoten: ${list.format(pyramid.slice(0,3).map(n=>n.name))}.`)
    :ru(lang,'Ноты в карточке пока не указаны.','In der Duftkarte sind noch keine Noten hinterlegt.');
  return {pyramid,group,detail:{description:[character,notes].filter(Boolean).join(' '),...r.image&&{image:r.image},...priceOpen&&{priceOpen:true}}};
};

export function faq(q0:string,lang:Language,giftState?:PersianGoldGiftState, live=false, montaleState?:MontaleGiftState): Answer | null {
  const rules=checkoutFaq(q0,lang,giftState,montaleState);
  if(rules)return rules;
  const q=fold(q0);
  const a=(x:string,y:string,path?:string):Answer=>({text:ru(lang,x,y),...(path?{link:path}:{})});
  if (/(?:посылк|трек|где мо[йия] заказ|статус заказ|отслед|bestellstatus|sendungsverfolg|mein paket|wo (?:ist|bleibt) (?:meine|die) bestellung|wann kommt meine bestellung|where (?:is|s) my order|tracking)/u.test(q)) {
    if(live)return a('Статус заказа можно посмотреть после входа: «Личный кабинет» → «Мои заказы». Не вводи номер заказа или email в чат.','Den Status findest du nach dem Login unter „Mein Konto“ → „Meine Bestellungen“. Gib keine Bestellnummer oder E-Mail im Chat ein.','profile');
    if (contains(q,'10026')) return a('Тестовый заказ №10026: посылка передана DHL и находится в пути. Это демонстрация, не реальный заказ.','Testbestellung Nr. 10026: an DHL übergeben und unterwegs. Dies ist keine echte Bestellung.');
    if (contains(q,'10027')) return a('Тестовый заказ №10027: этикетка создана, но передачи DHL ещё нет. Это демонстрация, не реальный заказ.','Testbestellung Nr. 10027: Versandetikett erstellt, aber noch nicht an DHL übergeben. Dies ist keine echte Bestellung.');
    return a('Это тест: реальные заказы не открываются. Для примера спроси «Где посылка #10026?» или «Где посылка #10027?». На витрине данные будут доступны только владельцу заказа после входа.','Diese Vorschau zeigt keine echten Bestellungen. Frage zum Test: „Wo ist mein Paket #10026?“ oder „Wo ist mein Paket #10027?“. Im Shop bleiben Daten auf das berechtigte Kundenkonto beschränkt.');
  }
  if (/(?:возврат|вернуть|отказ от|widerruf|ruckgab|retoure|return policy)/u.test(q)) return a('Условия зависят от товара и ситуации. Смотри действующие правила и форму на сайте. По повреждению или ошибке в заказе можно обратиться в поддержку.','Die Bedingungen hängen vom Produkt und vom Einzelfall ab. Siehe die aktuelle Widerrufsbelehrung und das Formular; bei falscher oder beschädigter Ware hilft der Support.','return-and-exchange');
  if (/(?:поврежд|разбит|протек|не тот товар|beschadigt|defekt|falscher artikel|позвать|поддержк|написать вам|связаться|kontakt|support|mitarbeiter)/u.test(q)) return {...(live?a('С этим поможет команда магазина. Перейди в «Наша команда», чтобы открыть почту.','Unser Team hilft dir dabei. Über „Unser Team“ kannst du eine E-Mail schreiben.'):a('С этим поможет команда магазина. В тесте можно проверить окно обращения; письмо не отправится.','Unser Team hilft hierbei. In der Vorschau kannst du das Kontaktfenster testen; es wird keine E-Mail gesendet.')),support:true};
  if (/(?:балл|punkte|loyalty)/u.test(q)) return a('За 1 € подходящих товаров начисляется 5 баллов после оплаты и отправки. 100 баллов = 1 € скидки. Списать можно до 20% стоимости подходящих товаров после промокода. Доставка и товары по акции не участвуют.','Pro 1 € qualifizierten Warenwert erhältst du nach Zahlung und Versand 5 Punkte. 100 Punkte = 1 € Rabatt. Einlösen kannst du bis zu 20 % des qualifizierten Warenwerts nach Gutschein. Versand und Aktionsartikel zählen nicht.','profile');
  if (/(?:aroma box|discovery|аромабокс|арома бокс|duftbox)/u.test(q)) return a('Discovery Box помогает попробовать 8 ароматов по 2 мл. Это подборка EURO PERFUME, не набор пробников от производителя.','Mit der Discovery Box probierst du 8 Düfte à 2 ml. Sie wird von EURO PERFUME zusammengestellt und ist kein Set des Herstellers.','/discovery/index.html');
  if (/(?:доставк|versand|lieferung|shipping)/u.test(q)) return a('Доставка по Германии стоит 4,95 €, от 100 € товаров до промокода и баллов бесплатна. По другим странам ЕС условия уточняй при оформлении. Точный срок не обещаю.','In Deutschland kostet der Versand 4,95 €. Ab 100 € Warenwert vor Gutschein und Punkten ist er kostenlos. Für andere EU-Länder gelten die Angaben im Checkout.','delivery-and-payment');
  if (/(?:оплат|zahlungs|bezahlen|payment|rechnung|счет)/u.test(q)) return a('Условия и способы оплаты смотри в разделе «Доставка и оплата». Для конкретного заказа ориентируйся на инструкции в письме магазина.','Die Zahlungsarten stehen unter „Lieferung und Zahlung“. Für eine konkrete Bestellung gelten die Hinweise in deiner Bestell-E-Mail.','delivery-and-payment');
  if (/(?:чем отличается отливант|что такое отливант|was ist eine abfullung|unterschied.{0,30}abfullung)/u.test(q)) return a('Отливант — небольшое количество аромата в отдельном атомайзере EURO PERFUME. Оригинальный флакон — упаковка производителя. Доступные форматы отмечены на карточке.','Eine Abfüllung ist eine kleine Menge Duft im separaten EURO-PERFUME-Zerstäuber. Der Originalflakon ist die Verpackung des Herstellers. Die verfügbaren Formate stehen am Produkt.');
  return null;
}

export const requiresConfirmedStock=(text:string)=>/(?:точно в налич|только в налич|на складе|точно можно отправить|можно сразу отправить|готов[а-я]* к отправке|подтвержденн[а-я]* остат|sofort verfugbar|bestand bestatigt|sofort lieferbar|sofort versandfertig|physisch auf lager|tatsachlich auf lager)/u.test(fold(text));
export const recommendationPageSize=3;
export const recommendationBrowseLimit=24;
export type RecommendationPage={seenIds:number[]};
export function nextRecommendationCursor(ids:number[],seen:readonly number[],totalRemaining:number){
  const next=[...new Set([...seen,...ids])];
  return ids.length&&totalRemaining>ids.length&&next.length<recommendationBrowseLimit?next:undefined;
}
export type Similarity = {notes:Label[]; families:Label[]; excludeIds:number[]};
export type FragranceAudience='women'|'men'|'unisex';
const audiencePhrase=/(?:^| )(женск[а-я]*|для (?:женщин[а-я]*|девуш[а-я]*|нее)|damenduft|damenparfum|fur frauen|fur sie|for women|for her|мужск[а-я]*|для (?:мужчин[а-я]*|парня|него)|herrenduft|herrenparfum|fur manner|fur ihn|for men|for him|унисекс|unisex(?: duft)?)(?= |$)/gu;
export function fragranceAudience(input:string):FragranceAudience|undefined{
 const last=[...fold(input).matchAll(audiencePhrase)].at(-1)?.[1];
 if(!last)return;
 if(/унисекс|unisex/u.test(last))return 'unisex';
 if(/женск|женщин|девуш|нее|damen|frauen|sie|women|her/u.test(last)&&!/^herren/u.test(last))return 'women';
 return 'men';
}
export const audienceFilterWord:Record<FragranceAudience,string>={women:'женские',men:'мужские',unisex:'унисекс'};
export function matchesFragranceAudience(item:Fragrance,audience?:FragranceAudience):boolean{
 if(!audience)return true;
 const label=fold(item.gender??'');
 return audience==='women'?/^(?:female|women|woman|femme)$/u.test(label):
  audience==='men'?/^(?:male|men|man|homme)$/u.test(label):label==='unisex';
}

export function recommend(input:string,lang:Language,data:Fragrance[],previous?:string,similarity?:Similarity,directionIds?:string[],gourmandAccent?:GourmandAccent,page?:RecommendationPage): Answer {
  const current=fold(input);
  const pickedId=input.match(/^@catalog-item:(\d{1,10})$/u)?.[1];
  const selectedProduct=pickedId?data.find(r=>r.id===Number(pickedId)&&r.formats.length):undefined;
  if(pickedId&&!selectedProduct)return {text:ru(lang,'Этой карточки больше нет в каталоге. Введите название ещё раз.','Dieser Duft steht nicht mehr im Katalog. Gib den Namen bitte erneut ein.'),replyPrompt:true};
  const choiceQuery=previous?.startsWith('@catalog-name:')?previous.slice(14):'';
  const q0=selectedProduct?[selectedProduct.name,choiceQuery].filter(Boolean).join(' '):(previous && !previous.startsWith('@catalog-name:') && (/^(а |и |тогда |лучше |только |теперь |а$|und |statt |lieber |nur |дешевле|без |ohne |\d+\s*(ml|мл)|до \d|bis \d)/u.test(current)||priceOnly.test(current)))?previous+' '+input:input;
  const q=norm(q0);
  const raw=fold(q0);
  const priceOpen=priceIntent.test(raw);
  const wantsPyramid=/(?:пирамид|какие ноты|ноты у|какой парфюмер|кто создал|wer hat|duftpyramide|kopfnoten|welche noten|what notes)/u.test(current);
  const numeric=[...q0.matchAll(/(\d{1,4})\s*(мл|ml|milliliter|миллилитров)(?![\p{L}\p{N}])/giu)].at(-1)?.[1];
  const budget=[...q0.matchAll(/(?:до|бюджет|не дороже|bis(?: zu)?|unter|unterhalb|up to|max(?:imal)?|under)\s*(\d{1,5}(?:[.,]\d{1,2})?)\s*(?:€|евро|eur|euro|(?=$))/giu)].at(-1)?.[1]
    ?? [...q0.matchAll(/(\d{1,5}(?:[.,]\d{1,2})?)\s*(?:€|евро|eur|euro)/giu)].at(-1)?.[1];
  const max=budget?Math.round(Number(budget.replace(',','.'))*100):Infinity;
  const ml=numeric?Number(numeric):null;
  const formatHits=[...raw.matchAll(/(?:оригинальн[а-я]* флакон|полноразмер[а-я]*|полный флакон|originalflakon|full bottle|отливант[а-я]*|пробник[а-я]*|abfullung[en]*|duftprobe[ns]*|decant)/gu)];
  const kind=formatHits.length ? (/отливант|пробник|abfullung|duftprobe|decant/.test(formatHits.at(-1)![0])?'decant':'bottle') : null;
  const concentration= /\b(extrait|parfum extrait)\b|экстракт/u.test(raw)?'extrait':/\b(eau de toilette|edt)\b/u.test(raw)?'toilette':/\b(eau de parfum|edp)\b/u.test(raw)?'eau de parfum':null;
  const gender=fragranceAudience(raw);
  const confirmedOnly=requiresConfirmedStock(raw);
  const fragrances=data.filter(r=>r.formats.length);
  const brandMatch=[...new Set(data.map(r=>r.brand))].flatMap(b=>aliases(b).filter(k=>contains(q,k)).map(k=>({b,k}))).sort((a,b)=>b.k.length-a.k.length)[0]?.b;
  const perfumerMatch=[...new Set(data.map(r=>r.perfumer).filter((s):s is string=>Boolean(s)))].flatMap(p=>p.split(/[,;·/&]+/).flatMap(one=>aliases(one).filter(k=>contains(q,k)).map(k=>({p:one,k})))).sort((a,b)=>b.k.length-a.k.length)[0]?.p;
  const exactNames=data.flatMap(r=>aliases(r.name).filter(s=>s.length>=3&&contains(q,s)).map(s=>({r,s}))).sort((a,b)=>b.s.length-a.s.length);
  const exact=exactNames[0];
  const noteMap = new Map<string,{key:string;labels:Label;type:'note'|'family'|'tag';term:string;exclude:boolean}>();
  for (const [type,list] of [['note',data.flatMap(r=>r.notes)],['family',data.flatMap(r=>r.families)],['tag',data.flatMap(r=>r.tags)]] as const) {
    for(const l of list) {
      const mention=lastScentMention(q,scentAliases(l).filter(k=>!exact?.s.includes(k)));
      if(mention) {
        const key=scentKey(l);
        const tkey=type+'|'+key;
        if(!noteMap.has(tkey)) noteMap.set(tkey,{key,labels:l,type,term:mention.term,exclude:mention.exclude});
      }
    }
  }
  const spiceExclusion=lastScentMention(q,scentAliases({ru:'Пряные',de:'Würzig'}))?.exclude;
  // Prefer family over an identically spelled grouping; otherwise use the exact catalog term.
  const filters=[...noteMap.values()].filter(x=>x.type!=='tag'||![...noteMap.values()].some(y=>y.type==='family'&&x.term===y.term));
  const unknownPerfumer=!perfumerMatch && !exact && /(?:парфюмер[а-я]* |kreiert von |parfumeur |parfumer |perfumer )/u.test(raw);
  const availabilityQuestion=/(?:^(?:есть|имеется) |есть ли|у вас есть|в наличии ли|купить отдельно|habt ihr|gibt es|separat kaufen|einzeln kaufen|is .*available|do you have)/u.test(raw);
  // The guided details/catalog modes are explicitly about a name. Ordinary
  // recommendation requests still use note/family filters, not near-spellings.
  const enabledNameSearch=!directionIds?.length&&!similarity&&!perfumerMatch&&!exact&&
    (wantsPyramid||(availabilityQuestion&&!filters.length)||(!filters.length&&!gender&&!kind&&!confirmedOnly));
  const resolveName=enabledNameSearch
    ?lookupCatalogName(q0,(brandMatch?fragrances.filter(r=>r.brand===brandMatch):fragrances).map(catalogName),true)
    :undefined;
  if(selectedProduct||resolveName?.options.length){
    const hits=selectedProduct?[catalogName(selectedProduct)]:resolveName!.options;
    const matchedFormats=(id:number)=>fragrances.find(r=>r.id===id)!.formats
      .filter(o=>(!kind||o.kind===kind)&&(!ml||o.ml===ml)&&o.cents<=max&&(!confirmedOnly||o.physicalStock===true))
      .sort((a,b)=>a.cents-b.cents||a.ml-b.ml);
    const available=hits.filter(o=>(!concentration||fold(o.concentration??'').includes(concentration))&&matchedFormats(o.id).length>0);
    if(!available.length){
      return {text:ru(lang,confirmedOnly?'Совпадение по названию есть, но подтвердить нужный остаток не могу.':'Нашёл совпадение по названию, но не по запрошенному объёму, формату или бюджету.',
        confirmedOnly?'Der Name passt, aber der angefragte Bestand ist nicht bestätigt.':'Der Name passt, aber nicht die gewünschte Größe, Variante oder das Budget.'),
        followup:q0.slice(-450),replyPrompt:true};
    }
    if(!selectedProduct&&(!resolveName!.confident||available[0].id!==hits[0].id)){
      return {text:ru(lang,'Нашёл похожие названия в нашем каталоге. О каком аромате рассказать?','Ich habe ähnliche Namen in unserem Katalog gefunden. Welchen Duft möchtest du sehen?'),
        catalogOptions:available,followup:'@catalog-name:'+q0.slice(-400)};
    }
    const r=fragrances.find(x=>x.id===available[0].id)!;
    return {
      text:selectedProduct?ru(lang,'Вот что указано в карточке аромата.','Das steht in unserer Duftkarte.'):
        ru(lang,`Нашёл в каталоге: ${r.name} от ${r.brand}.`,`Im Katalog gefunden: ${r.name} von ${r.brand}.`),
      cards:[{...catalogName(r),perfumer:r.perfumer,formats:matchedFormats(r.id).slice(0,8),matches:[],
        ...detailCard(r,lang,priceOpen)}],
      followup:(selectedProduct?q0:`${r.name} ${q0}`).slice(-450),
    };
  }
  if(unknownPerfumer) return {...noMatch(lang),followup:q0};
  if(wantsPyramid&&!exact&&!perfumerMatch&&!filters.length)
    return {text:ru(lang,'Не нашёл такого названия в каталоге. Напишите хотя бы часть названия или бренд, и я проверю ещё раз.',
      'Ich finde diesen Namen nicht im Katalog. Nenne einen Teil des Namens oder die Marke.'),replyPrompt:true};
  if(availabilityQuestion && !exact && !perfumerMatch && !filters.length && (!brandMatch || q
    .split(' ').filter(Boolean).some(word=>!aliases(brandMatch).some(k=>k.split(' ').includes(word)) &&
    !/^(?:есть|ли|у|вас|в|налич|наличии|от|что|аромат|духи|парфюм|бренд|отливант|пробник|флакон|оригинальн|мл|ml|\d+|habt|ihr|gibt|es|auf|lager|von|duft|parfum|do|you|have|any|from|is|available|the|brand|abfullung)$/u.test(word)))) return {...noMatch(lang),followup:q0};
  if(!directionIds?.length&&!similarity&&!exact&&!brandMatch&&!perfumerMatch&&!filters.length&&!gender&&!kind&&!ml&&max===Infinity) return unsure(lang);
  if (!directionIds?.length && !exact && !brandMatch && !perfumerMatch && !filters.length && /(?:[\p{L}] с нот|с ароматом |mit duftnoten |ohne |без )/u.test(raw)) return unsure(lang);
  const compare=(target:Label[],items:Label[])=>target.filter((ref,i)=>target.findIndex(other=>scentKey(other)===scentKey(ref))===i && items.some(item=>scentAliases(ref).some(k=>scentAliases(item).includes(k))));
  const rows=fragrances
    .filter(r=>!similarity?.excludeIds.includes(r.id))
    .filter(r=>(!exact||exactNames.some(x=>x.s===exact.s&&x.r.id===r.id)) && (!brandMatch||r.brand===brandMatch)
      &&(!perfumerMatch||r.perfumer?.split(/[,;·/&]+/).some(p=>fold(p)===fold(perfumerMatch)))
      &&(!concentration||(r.concentration&&fold(r.concentration).includes(concentration)))
      &&matchesFragranceAudience(r,gender))
    .filter(r=>!spiceExclusion||!hasListedSpice(r))
    .filter(r=>filters.every(f=>{
      const list=f.type==='note'?r.notes:f.type==='family'?r.families:r.tags;
      const has=list.some(l=>scentKey(l)===f.key||scentAliases(l).includes(f.term));
      // A product with no pyramid cannot be described as definitely free of a note.
      return f.exclude?Boolean(list.length)&&!has:has;
    }))
    .map(r=>{
      const notes=similarity?compare(similarity.notes,r.notes):[];
      const families=similarity?compare(similarity.families,r.families):[];
      const directions=directionIds?matchDirections(r,directionIds,lang):[];
      const accent=gourmandAccent?gourmandAccentMatch(r,gourmandAccent,lang):undefined;
      const sweetness=gourmandAccent==='less-sweet'&&gourmandAccentMatch(r,'sweet',lang)?1:0;
      return {r,directions,accent,sweetness,relevance:directions.reduce((sum,d)=>sum+d.strength,0),related:[...notes,...families],score:3*notes.length+2*families.length+directions.length,
        formats:r.formats.filter(o=>(!kind||o.kind===kind)&&(!ml||o.ml===ml)&&o.cents<=max&&(!confirmedOnly||o.physicalStock===true)).sort((a,b)=>a.cents-b.cents||a.ml-b.ml)};
    })
    .filter(x=>x.formats.length&&(!similarity||x.score>0)&&(!directionIds?.length||x.directions.length>0)&&(!gourmandAccent||gourmandAccent==='less-sweet'||x.accent))
    .sort((a,b)=>b.score-a.score||a.sweetness-b.sweetness||b.relevance-a.relevance||a.formats[0].cents-b.formats[0].cents||a.r.id-b.r.id);
  if(!rows.length) return confirmedOnly ? {
    text:ru(lang,'По этим условиям не нашёл ароматов с подтверждённым складским остатком. Можешь уточнить наличие у команды магазина.','Zu diesen Filtern finde ich keinen Duft mit bestätigtem Lagerbestand. Unser Team kann den Bestand prüfen.'),
    followup:q0.slice(-450),support:true,
  } : {...noMatch(lang),followup:q0.slice(-450)};
  if(exact&&rows.length>1&&!directionIds?.length&&!similarity){
    return {text:ru(lang,'В каталоге несколько вариантов с этим названием. О каком рассказать?','Im Katalog gibt es mehrere Varianten mit diesem Namen. Welche meinst du?'),
      catalogOptions:rows.slice(0,7).map(({r})=>catalogName(r)),followup:'@catalog-name:'+q0.slice(-400)};
  }
  const seen=page?.seenIds??[];
  const seenIds=new Set(seen);
  const remaining=rows.filter(({r})=>!seenIds.has(r.id));
  const picked:typeof rows=[];
  const brands=new Map<string,number>();
  for(const item of data)if(seenIds.has(item.id)){
    const brand=fold(item.brand);
    brands.set(brand,(brands.get(brand)??0)+1);
  }
  const available=[...remaining];
  const represented=new Set<string>();
  while(available.length&&picked.length<Math.min(recommendationPageSize,recommendationBrowseLimit-seen.length)){
    const lead=available[0];
    const equal=available.filter(item=>item.score===lead.score&&item.sweetness===lead.sweetness&&item.relevance===lead.relevance);
    const freshDirection=(item:typeof lead)=>item.directions.some(d=>!represented.has(d.id));
    const pool=directionIds&&directionIds.length>1&&equal.some(freshDirection)?equal.filter(freshDirection):equal;
    const novelBrand=(item:typeof lead)=>brandMatch||perfumerMatch||exact?0:brands.get(fold(item.r.brand))??0;
    const item=pool.reduce((a,b)=>novelBrand(b)<novelBrand(a)?b:a);
    available.splice(available.indexOf(item),1);
    picked.push(item);
    brands.set(fold(item.r.brand),novelBrand(item)+1);
    item.directions.forEach(d=>represented.add(d.id));
  }
  const browse=!exact&&!wantsPyramid;
  const moreRecommendationIds=browse?nextRecommendationCursor(picked.map(({r})=>r.id),seen,remaining.length):undefined;
  return {
    ...(moreRecommendationIds&&{moreRecommendationIds}),
    text: directionIds?.length && !exact
     ? ru(lang,'Вот варианты из нашего каталога по выбранным направлениям. Под каждым указано, что именно совпало.','Hier sind Düfte aus unserem Katalog in den gewählten Duftrichtungen. Unter jedem steht, was genau passt.')
     : exact?ru(lang,'Нашёл этот аромат в каталоге.','Diesen Duft habe ich im Katalog gefunden.')
    :ru(lang,'Вот подходящие варианты из нашего каталога. Цены за указанный объём, без доставки.','Diese verfügbaren Düfte passen zu deiner Suche. Die Preise gelten für die angezeigte Größe, ohne Versand.'),
    cards:picked.map(({r,formats,related,directions,accent})=>({
      id:r.id,name:r.name,brand:r.brand,perfumer:r.perfumer,concentration:r.concentration,
      formats:formats.slice(0,exact?8:3),
      matches:[...new Set([...filters.filter(f=>!f.exclude).map(f=>f.labels),...related].map(l=>l[lang]||l.ru).concat(directions.map(d=>d.label),accent?[accent.label]:[]))],
      ...(exact || wantsPyramid?detailCard(r,lang,priceOpen):{})
    })),followup:q0.slice(-450)
  };
}
