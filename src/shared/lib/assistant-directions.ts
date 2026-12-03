import type {Fragrance, Label, Language} from './store-assistant';

const key=(s:string)=>s.toLowerCase().replace(/ß/g,'ss').replace(/ё/g,'е').normalize('NFD')
  .replace(/[\u0300-\u036f]/g,'').replace(/[^\p{L}\p{N}]+/gu,' ').trim();
const includes=(list:Label[],terms:readonly string[])=>list.some(l=>[l.ru,l.de].some(s=>terms.includes(key(s))));
type Definition={id:string;ru:string;de:string;families?:string[];notes?:string[];gourmand?:true};
const drinks=['ром','белый ром','темный ром','rum','weisser rum','dunkler rum','коньяк','cognac','виски','whisky','whiskey','бурбон','bourbon whiskey','красное вино','rotwein','белое вино','weisswein','вино','wein','шампанское','champagner','бренди','brandy','ликер','likor','амаретто','amaretto','джин','gin','текила','tequila','водка','wodka','vodka','пиво','bier','портвейн','portwein'];
const definitions:Definition[]=[
  {id:'floral',ru:'Цветочные',de:'Blumig',families:['цветочные','blumig','floral']},
  {id:'woody',ru:'Древесные',de:'Holzig',families:['древесные','holzig','woody']},
  {id:'citrus',ru:'Цитрусовые',de:'Zitrisch',families:['цитрусовые','zitrus','zitrisch','citrus']},
  {id:'sweet',ru:'Сладкие',de:'Süß',families:['сладкие','suss','sweet']},
  {id:'boozy',ru:'Алкогольные ноты',de:'Alkoholische Duftnoten',
    notes:drinks},
  {id:'leather',ru:'Кожаные',de:'Ledrig',families:['кожаные','ledrig','leder','leather']},
  {id:'gourmand',ru:'Гурманские',de:'Gourmand',families:['гурманские','gourmand']},
  {id:'fruity',ru:'Фруктовые',de:'Fruchtig',families:['фруктовые','fruchtig','fruity']},
  {id:'amber',ru:'Амбровые',de:'Amber',families:['амбровые','amber']},
  {id:'oriental',ru:'Восточные',de:'Orientalisch',families:['восточные','orientalisch','oriental']},
  {id:'spicy',ru:'Пряные',de:'Würzig',families:['пряные','wurzig','wurzige','spicy']},
  {id:'fresh',ru:'Свежие',de:'Frisch',families:['свежие','frisch','fresh']},
  {id:'musk',ru:'Мускусные',de:'Moschus',families:['мускусные','moschus','musky']},
  {id:'green',ru:'Зелёные',de:'Grün',families:['зеленые','grun','gruner','green']},
  {id:'chypre',ru:'Шипровые',de:'Chypre',families:['шипровые','chypre']},
  {id:'fougere',ru:'Фужерные',de:'Fougère',families:['фужерные','fougere']},
  {id:'aquatic',ru:'Водные',de:'Aquatisch',families:['водный','водные','акватические','aquatisch','aquatic']},
  {id:'aldehydic',ru:'Альдегидные',de:'Aldehydisch',families:['альдегидный','альдегидные','aldehydisch']},
  {id:'herbal',ru:'Травяные',de:'Kräuter',families:['травяные','krauter','herbal']},
  {id:'aromatic',ru:'Ароматические',de:'Aromatisch',families:['ароматические','aromatisch','aromatische','aromatic']},
  {id:'g-vanilla',ru:'Ваниль и крем',de:'Vanille und Creme',gourmand:true,notes:['ваниль','бурбонская ваниль','vanille','bourbon vanille','bourbonvanille','молочные ноты','молоко','milch','milchige noten','milchnoten','сливки','sahne','крем брюле','creme brulee','взбитые сливки','schlagsahne','печенье','keks','выпечка','geback','бисквит','biskuit']},
  {id:'g-coffee',ru:'Кофе и шоколад',de:'Kaffee und Schokolade',gourmand:true,notes:['кофе','какао','черный кофе','темный шоколад','горький шоколад','шоколад','молочный шоколад','kaffee','espresso','schwarzer kaffee','schokolade','dunkle schokolade','zartbitterschokolade','milchschokolade','kakao']},
  {id:'g-nuts',ru:'Орехи, пралине и карамель',de:'Nüsse, Praliné und Karamell',gourmand:true,notes:['миндаль','сладкий миндаль','фундук','фисташки','фисташка','пралине','карамель','тоффи','ириска','соленая карамель','mandel','susse mandel','sussmandel','haselnuss','pistazie','praline','karamell','toffee','salzkaramell','salziges karamell']},
  {id:'g-fruity',ru:'Фруктовый десерт',de:'Fruchtiges Dessert',gourmand:true,notes:['вишня','земляника','клубника','малина','слива','яблоко','персик','финики','ягоды','ананас','kirsche','erdbeere','walderdbeere','himbeere','pflaume','apfel','pfirsich','dattel','datteln','beeren','ananas']},
  {id:'g-boozy',ru:'Десерт с алкогольными нотами',de:'Dessert mit alkoholischen Duftnoten',gourmand:true,notes:drinks},
  {id:'g-spice',ru:'Десерт со специями',de:'Würziges Dessert',gourmand:true,notes:['корица','кардамон','гвоздика','шафран','имбирь','мускатный орех','zimt','kardamom','gewurznelke','nelke','safran','ingwer','muskat','muskatnuss']},
];
const byId=new Map(definitions.map(d=>[d.id,d]));
const quickIds=['citrus','floral','woody'];
export const directionMarker='@directions:';
export type Direction={id:string;label:string};
export type DirectionPicker={quick:Direction[];all:Direction[]};
export function validDirectionIds(value:unknown):value is string[]{
  return Array.isArray(value)&&value.length>0&&value.length<=definitions.length&&
    new Set(value).size===value.length&&value.every(id=>typeof id==='string'&&byId.has(id));
}
export function parseDirectionSelection(value:string):string[]|undefined{
  if(!value.startsWith(directionMarker))return;
  const ids=value.slice(directionMarker.length).split(',');
  return validDirectionIds(ids)?ids:undefined;
}
// Accent evidence reinforces a confirmed family match; it never creates one.
const woodyEvidence=['древесные ноты','сухая древесина','сандал','сандаловое дерево','кедр','виргинский кедр','атласский кедр','ветивер','гаитянский ветивер','дуб','гваяк','гваяковое дерево','пало санто','сосна','кипарис','можжевельник','уд','агаровое дерево','holzige noten','holznoten','trockenes holz','sandelholz','zedernholz','zeder','virginiazeder','atlaszeder','vetiver','haitianischer vetiver','eiche','guajakholz','palo santo','kiefer','zypresse','wacholder','oud','agarholz','woody notes','sandalwood','cedar','oak','pine','cypress','guaiac wood','agarwood'];
export function matchDirections(row:Fragrance,ids:string[],lang:Language):{id:string;label:string;strength:number}[]{
  return ids.flatMap(id=>{
    const d=byId.get(id);
    if(!d||d.gourmand&&!includes(row.families,byId.get('gourmand')!.families!))return [];
    const notes=d.notes?row.notes.filter(n=>includes([n],d.notes!)):[];
    const family=d.families&&includes(row.families,d.families);
    if(!family&&!notes.length)return [];
    const evidence=id==='woody'&&family?row.notes.filter(n=>includes([n],woodyEvidence)):notes;
    const names=[...new Set(evidence.map(n=>(n[lang]||n.ru).trim()))];
    return [{id,label:names.length?d[lang]+': '+names.join(', '):d[lang],strength:(family?4:0)+Math.min(3,names.length)}];
  });
}
export function getDirectionPicker(data:Fragrance[],lang:Language):DirectionPicker{
  const catalog=data.filter(d=>d.formats.length);
  const all=definitions.filter(d=>!d.gourmand&&catalog.some(p=>matchDirections(p,[d.id],lang).length))
    .map(d=>({id:d.id,label:d[lang]}));
  return {all,quick:[...quickIds.flatMap(id=>all.filter(d=>d.id===id)),...all.filter(d=>!quickIds.includes(d.id))].slice(0,3)};
}

export const isGourmandProfile=(id:string)=>Boolean(byId.get(id)?.gourmand);
export function getGourmandPicker(data:Fragrance[],lang:Language):DirectionPicker{
  const catalog=data.filter(d=>d.formats.length);
  const all=definitions.filter(d=>d.gourmand&&catalog.some(p=>matchDirections(p,[d.id],lang).length))
    .map(d=>({id:d.id,label:d[lang]}));
  return {all,quick:all};
}
export function gourmandProfilesFromText(question:string):string[]{
  const q=' '+question.split(/[,;.!?]/u).map(part=>key(part).replace(
    /(?:^| )(?:без|ohne|не люблю|не хочу|не|kein(?:e|en)?|nicht) .+?(?= (?:но|зато|aber|sondern) |$)/gu,' ',
  )).join(' ')+' ';
  const tests:Record<string,RegExp>={
    'g-vanilla':/ ванил| кремов| крем | сливоч| выпеч| печень| молоч| vanill| crem| sahne| milch| keks| geback/u,
    'g-coffee':/ коф[еий]| шоколад| какао| эспрессо| kaffee| schokolad| kakao| espresso/u,
    'g-nuts':/ орех| пралине| карамел| фисташ| миндал| фундук| ириск| тоффи| nuss| nussig| praline| karamell| pistaz| mandel| toffee/u,
    'g-fruity':/ фруктов| ягод| вишн| клубник| малин| сливов| землян| финик| ананас| frucht| beer| kirsch| erdbeer| himbeer| pflaum| dattel| ananas/u,
    'g-boozy':/ алкоголн| алкогольн| ром | ромов| коньяк| виски| шампан| бренди| alkoholisch| rum | cognac| whisk| champagn| brandy/u,
    'g-spice':/ прян| специ| кориц| кардамон| гвоздик| шафран| имбир| wurzig| gewurz| zimt| kardamom| nelke| safran| ingwer/u,
  };
  return Object.entries(tests).filter(([,regex])=>regex.test(q)).map(([id])=>id);
}

export type GourmandAccent='sweet'|'wood-spice'|'less-sweet';
export const hasListedSpice=(row:Fragrance)=>includes(row.families,byId.get('spicy')!.families!)||
  includes(row.notes,byId.get('g-spice')!.notes!);
export function gourmandAccentMatch(row:Fragrance,accent:GourmandAccent,lang:Language):{id:string;label:string}|undefined{
  if(accent==='less-sweet')return;
  const terms=accent==='sweet'
    ? ['карамель','тоффи','сахар','сахарный тростник','мед','пралине','соленая карамель','karamell','zucker','zuckerrohr','honig','praline','toffee','salzkaramell']
    : ['сандал','кедр','дуб','гваяк','уд','корица','кардамон','гвоздика','шафран','имбирь','sandelholz','zedernholz','zeder','eiche','guajakholz','oud','zimt','kardamom','gewurznelke','nelke','safran','ingwer'];
  const notes=[...new Set(row.notes.filter(n=>includes([n],terms)).map(n=>(n[lang]||n.ru).trim()))];
  if(!notes.length&&!(accent==='sweet'&&matchDirections(row,['sweet'],lang).length))return;
  const label=accent==='sweet'?(lang==='ru'?'Сладкие ноты':'Süße Noten'):(lang==='ru'?'Древесно-пряный акцент':'Holzig-würziger Akzent');
  return {id:'accent-'+accent,label:notes.length?label+': '+notes.join(', '):label};
}
export function readGourmandAccent(question:string):GourmandAccent|'any'|undefined{
  const q=key(question);
  if(/не притор|без лишней сладост|поменьше сладост|не (?:очень|слишком|так) сладк|nicht (?:so|zu|sehr) suss|weniger suss/u.test(q))return 'less-sweet';
  if(/древесно прян|пряный акцент|древесный акцент|holzig wurzig/u.test(q))return 'wood-spice';
  if(/^(?:сладкий|сладкое|послаще|suss)$|(?:более|заметная) сладк|по десертному слад|wirklich suss|eher suss|mehr susse/u.test(q))return 'sweet';
  if(/^(?:без разницы|любой акцент|неважно|не важно|ist mir egal|egal|beliebig)$/u.test(q))return 'any';
}

export function gourmandExplanation(question:string,lang:Language):string|undefined{
  const q=key(question);
  if(!/(?:что такое|что значит|чем отлич|в чем разниц|какие бывают|как пахн|was ist|was bedeutet|unterschied|wie riech|welche arten)/u.test(q))return;
  const profiles=gourmandProfilesFromText(question);
  const info:Record<string,Label>={
    'g-vanilla':{ru:'Ваниль даёт тёплый, мягкий оттенок; сливки или молочные ноты добавляют ощущение кремового десерта.',de:'Vanille wirkt warm und weich; Sahne oder Milchakkorde erinnern an ein cremiges Dessert.'},
    'g-coffee':{ru:'Кофейный акцент напоминает обжаренные зёрна, а какао или шоколад могут звучать горьковато или мягко, в зависимости от остальных нот.',de:'Kaffee erinnert an geröstete Bohnen. Kakao oder Schokolade können je nach weiteren Noten herb oder weich wirken.'},
    'g-nuts':{ru:'Миндаль и другие орехи дают ореховый акцент; пралине соединяет орехи и сладость, а карамель напоминает прогретый сахар.',de:'Mandeln und andere Nüsse geben einen nussigen Akzent; Praliné verbindet Nüsse mit Süße und Karamell erinnert an erhitzten Zucker.'},
    'g-fruity':{ru:'У фруктового десерта ягоды или фрукты обычно сочетаются с ванилью, карамелью или другим десертным акцентом.',de:'Ein fruchtiges Dessert kombiniert oft Früchte oder Beeren mit Vanille, Karamell oder einem anderen Dessertakkord.'},
    'g-boozy':{ru:'Ром, виски или коньяк могут напоминать десерт с ликёром. Это описание запаха, а не состава или содержания спирта.',de:'Rum, Whisky oder Cognac erinnern etwa an ein Dessert mit Likör. Das beschreibt den Duft, nicht die Zutaten oder den Alkoholgehalt.'},
    'g-spice':{ru:'Корица, кардамон и другие специи могут напоминать пряный десерт. Степень сладости зависит от всей композиции.',de:'Zimt, Kardamom oder andere Gewürze können an ein würziges Dessert erinnern. Wie süß es wirkt, hängt von der ganzen Komposition ab.'},
  };
  if(profiles.length)return profiles.slice(0,2).map(p=>info[p][lang]).join(' ');
  return lang==='ru'?'Гурманские ароматы напоминают еду или напитки, например ванильный десерт, кофе, орехи или коньяк. «Сладкий» описывает впечатление: не каждый сладкий аромат гурманский, и кофейный гурманский может быть горьковатым.':'Gourmand-Düfte erinnern an Essen oder Getränke, zum Beispiel an Vanilledessert, Kaffee, Nüsse oder Cognac. „Süß“ beschreibt die Wirkung: Nicht jeder süße Duft ist gourmand, und ein Kaffee-Gourmand kann herb sein.';
}

export function directionCluesFromText(text:string):string[]{
  const q=' '+key(text).replace(/(?:^| )(?:без|ohne|не люблю|не нравится|не хочу|не слишком|kein(?:e|en)?) (?:нот[уаы]? |note[ns]? )?[^ ]+/gu,' ').replace(/ +/g,' ')+' ';
  const clues:[string,RegExp][]=[
    ['leather',/ (?:кожан[а-я]*|кожа|кожеи|кожу|кожи|замш[а-я]*|ledrig[\p{L}]*|lederartig[\p{L}]*|lederduft|leder|wildleder)(?: |$)/u],
    ['woody',/ (?:древесн[а-я]*|деревом|holzig[\p{L}]*|holzduft|holz)(?: |$)/u],
    ['floral',/ (?:цветоч[а-я]*|цветами|blumig[\p{L}]*|bluten)(?: |$)/u],
    ['citrus',/ (?:цитрус[а-я]*|zitrisch[\p{L}]*|zitrus[\p{L}]*)(?: |$)/u],
    ['sweet',/ (?:сладк[а-я]*|suss[\p{L}]*)(?: |$)/u],
    ['spicy',/ (?:прян[а-я]*|специями|wurzig[\p{L}]*|gewurz[\p{L}]*)(?: |$)/u],
    ['boozy',/ (?:алкогольн[а-я]*|ромом|коньяком|виски|alkoholisch[\p{L}]*|rum|cognac|whisky)(?: |$)/u],
  ];
  return clues.filter(([,pattern])=>pattern.test(q)).map(([id])=>id);
}
