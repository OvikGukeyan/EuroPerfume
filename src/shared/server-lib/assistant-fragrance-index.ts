import snapshot from './data/assistant-scento-index.json';
import {fold,contains,type Fragrance} from '../lib/store-assistant';
import {isCatalogFreeText,lookupCatalogName,type CatalogName} from '../lib/assistant-name-search';

export const indexSource='https://www.scento.com/perfume-database';
const versions:Record<string,string>={'eau-de-parfum':'Eau de Parfum','eau-de-toilette':'Eau de Toilette','eau-de-cologne':'Eau de Cologne',extrait:'Extrait de Parfum',parfum:'Parfum',elixir:'Elixir'};
const cyr='абвгдежзийклмнопрстуфхцчшщъыьэюя';
const lat=['a','b','v','g','d','e','zh','z','i','i','k','l','m','n','o','p','r','s','t','u','f','h','ts','ch','sh','sch','','y','','e','yu','ya'];
const phonetic=(input:string)=>fold(input).replace(/[а-я]/gu,ch=>lat[cyr.indexOf(ch)]??ch)
 .replace(/qu|ck/gu,'k').replace(/ph/gu,'f').replace(/c(?=[aou])/gu,'k').replace(/(.)\1+/gu,'$1');
const compact=(v:string)=>phonetic(v).replaceAll(' ','');
const titleAliases:Record<string,string[]>={
 'angels share':['энджелс шер','энджелс шэр','ангелс шер','доля ангелов','anteil der engel'],
 'love don t be shy':['лав донт би шай','лав донт би шаи','love dont be shy'],
 'good girl gone bad':['гуд герл гон бэд','гуд гёрл гон бэд','гуд герл гон бад'],
 'baccarat rouge 540':['баккара руж 540','бакара руж 540','баккарат руж 540'],
 'fleur narcotique':['флер наркотик','флёр наркотик','fleur narcotic'],
 'vanilla 28':['ваниль 28','ванилла 28','ванила 28','vanille 28'],
};
export const fragranceHouseAliases:Record<string,string[]> = {
 'Kilian Paris':['Kilian','By Kilian','Kilian Hennessy','Килиан','Киллиан','Килиян','Бай Килиан','Килиан Париж','Килиан Парис','Килиан Хеннесси'],
 Kayali:['Каяли','Кайали','Каялы','Кайяли','Кайали Парфюм'],
 'Orto Parisi':['Орто Париси','Орто Паризи'],
 'Yves Saint Laurent':['YSL','Ив Сен Лоран','Ив Сен Лоран Париж'],
 'Dolce & Gabbana':['Dolce and Gabbana','Dolce und Gabbana','D&G','Дольче Габбана','Дольче Габана','Дольче и Габбана'],
 'Maison Francis Kurkdjian':['MFK','Франсис Куркджян','Мезон Франсис Куркджян','Франсис Куркджан'],
 'Jean-Paul Gaultier':['JPG','Жан Поль Готье','Жан-Поль Готье'],
 'Parfums de Marly':['PDM','Парфюмс де Марли','Парфамс де Марли','Парфюм де Марли'],
 Chanel:['Шанель','Шанел'], Dior:['Диор','Кристиан Диор','Christian Dior'], Guerlain:['Герлен'], Hermès:['Эрмес','Гермес'],
 Versace:['Версаче','Версачи'], Xerjoff:['Ксерджофф','Ксерджоф','Зержофф','Ксерджов'],
 Amouage:['Амуаж','Амоаж','Амуажж','Амуаж Парфюм'], Initio:['Инитио','Инишо','Инитио Парфам Приве'],
 Byredo:['Байредо','Биредо','Байрэдо'], Creed:['Крид','Креед'], Diptyque:['Диптик','Дипти́к','Диптик Париж'],
 Nishane:['Нишане','Нишанэ'], Montale:['Монталь','Монтале'], Mancera:['Мансера','Манцера'],
 'Maison Crivelli':['Мезон Кривелли','Мэзон Кривелли','Мейсон Кривелли','Кривелли'],
 'Frédéric Malle':['Фредерик Маль','Фредерик Малль','Фредерик Малл'],
 'Maison Margiela':['Мезон Маржела','Мейсон Маржела','Мартин Маржела','Маржела'],
 'Matière Première':['Матьер Премьер','Матер Премьер','Матерь Премьер'],
 'Clive Christian':['Клайв Кристиан','Клайв Кристьян'], 'BDK Parfums':['BDK','БДК'],
 'Penhaligon’s':['Пенхалигонс','Пенхалигон'], 'Acqua di Parma':['Аква ди Парма','Аква де Парма'],
 'Attar Collection':['Atar Collection','Аттар Коллекшн','Атар Коллекшен','Аттар Коллекшен'],
 'Giardini di Toscana':['Джардини ди Тоскана','Джардини де Тоскана'],
 'Gritti':['Гритти','Грити'], 'Sospiro':['Соспиро','Соспира'], 'Tiziana Terenzi':['Тициана Теренци','Тициана Терензи'],
 'Dries Van Noten':['Дрис ван Нотен','Дриз ван Нотен'], 'Nasomatto':['Назоматто','Насоматто'],
 'Etat Libre d’Orange':['Этат Либр Доранж','Этат Либр д Оранж'],
 'Le Labo':['Ле Лабо'], 'Jo Malone London':['Jo Malone','Джо Малон'], 'Ex Nihilo':['Экс Нихило','Экс Нило','Экс Нихилло'],
};
type Rows=[string,number,string,string][];
export type IndexRecord={brand:string;name:string;version:string;key:string};
const records:IndexRecord[]=(snapshot.fragrances as Rows).map(([key,house,name,type])=>({brand:snapshot.houses[house],name,key,version:versions[type]??''}))
 .filter(row=>!(row.brand==='Versace'&&row.name==='Dylan Blue'&&row.version==='Eau de Toilette'));
// The short Scento record is a duplicate of Pour Homme. The distinct edition
// from the official Versace profile must not be hidden by that duplicate.
records.push({brand:'Versace',name:'Dylan Blue Pour Femme',version:'Eau de Parfum',key:'d8c517fb120b'});
const canonicalHouses=[...new Set([...snapshot.houses,...Object.keys(fragranceHouseAliases)])];
const aliasesOf=(name:string)=>[name,...fragranceHouseAliases[name]??[]];
const exactHouse=new Map(canonicalHouses.flatMap(name=>aliasesOf(name).map(alias=>[compact(alias),name])));
export const sameFragranceHouse=(a:string,b:string)=>(exactHouse.get(compact(a))??compact(a))===(exactHouse.get(compact(b))??compact(b));
export const indexHouseItems=(name:string)=>records.filter(r=>sameFragranceHouse(r.brand,name));
const numberKey=(s:string)=>fold(s).match(/\b\d+\b/gu)?.join(' ')??'';
const ordinary=new Set(fold('ром ваниль роза кожа дерево кофе жасмин мята мускус пачули инжир цветы сахар кожа свежесть цитрус сандал ирис amber rose leather vanilla coffee flower jasmine mint musk fig citrus iris sandalwood freshness vanille leder jasmin kaffee rose holz moschus frisch woody floral sweet').split(' '));
const edits=(a:string,b:string)=>{
 const d=Array.from({length:a.length+1},(_,i)=>[i]);
 for(let j=1;j<=b.length;j++)d[0][j]=j;
 for(let i=1;i<=a.length;i++)for(let j=1;j<=b.length;j++){
  d[i][j]=Math.min(d[i-1][j]+1,d[i][j-1]+1,d[i-1][j-1]+Number(a[i-1]!==b[j-1]));
  if(i>1&&j>1&&a[i-1]===b[j-2]&&a[i-2]===b[j-1])d[i][j]=Math.min(d[i][j],d[i-2][j-2]+1);
 }
 return d[a.length][b.length];
};
// Only the entity phrase is matched. Never send open text to the provider.
export function indexClue(value:string):string{
 return fold(value).replace(/^(?:(?:ну|вроде бы|вроде|кажется|я помню|помню только|помню|это|марка|бренд|духи|парфюм|аромат|ароматы|название|от|(?:(?:я )?(?:раньше )?)пользовал(?:ся|ась)|я раньше носил[а]?|носил[а]?|какие ноты у|какие ноты|расскажи про|найти аромат|у вас есть|есть ли|что есть у|сколько стоит|цена|i used to wear|i wore|i remember|i think it was|i think|the perfume was|the brand was|the brand|the perfume|brand|perfume|fragrance|by|what are the notes of|do you have|how much is|welche noten hat|welche dufte gibt es von|welche dufte von|habt ihr|gibt es|wie viel kostet|was kostet|ich trug fruher|ich trug|ich hatte fruher|fruher hatte ich|ich hatte|ich erinnere mich an|ich glaube es war|ich glaube|es war|marke|markenduft|parfum|duft|von) +)+/u,'')
  .replace(/ +(?:perfume|fragrance|duft|marke|духи|парфюм|аромат|пожалуйста|please|bitte)$/u,'').trim();
}
// Clean recognition fillers only near a name/memory statement. Keep all
// other words, including negation, color, numbers and concentration.
export function spokenIndexClue(value:string):string{
 const full=fold(value);
 const memory=/(?:^| )(?:я не знаю|я точно не помню|не помню название|не могу вспомнить название|(?:я )?(?:раньше )?(?:пользовался|пользовалась|носил|носила)|i (?:used to wear|used|wore)|ich (?:trug|hatte|habe getragen))(?: |$)/u;
 if(full.split(' ').length<4||!memory.test(full))return indexClue(value);
 const noTail=full.replace(/(?: +(?:ну )?(?:я )?(?:точно не знаю|не знаю|не помню|точно не помню|i m not sure|i can t remember|not sure|ich weis nicht genau|bin nicht sicher))+$/u,'');
 let clue=noTail;
 for(let i=0;i<5;i++){
  const next=clue.replace(/^(?:(?:я (?:точно )?не знаю|я точно не помню|не помню название|не могу вспомнить название|ну допустим|ну|допустим|так|может быть|вроде бы|вроде|как бы|скорее всего|я не уверен[а]?|это был[аио]?|слушайте|i don t know|i am not sure|maybe|kind of|i think it was|i think|ich weis nicht|also|vielleicht) +)+/u,'');
  const cleaned=indexClue(next);
  if(cleaned===clue)break;
  clue=cleaned;
 }
 return clue;
}
export function lookupOnlyHouse(clue:string,data:Fragrance[]):string[]{
 if(!clue||ordinary.has(clue)||isCatalogFreeText(clue))return [];
 const key=compact(clue);
 if(!key||key.length>52)return [];
 const names=[...canonicalHouses,...new Set(data.map(row=>row.brand))].filter(name=>compact(name).length>=2&&name.length<60);
 const known=exactHouse.get(key)??names.find(name=>compact(name)===key);
 if(known)return [known];
 if(key.length<4||clue.split(' ').length>4)return [];
 const candidates=names.flatMap(name=>{
  const best=Math.min(...aliasesOf(name).map(v=>{
   const a=compact(v),limit=a.length>=8?2:a.length>=5?1:0;
   if(a.startsWith(key)&&a.length-key.length<=3)return 3;
   if(!limit||key[0]!==a[0]||Math.abs(key.length-a.length)>limit)return Infinity;
   const cost=edits(key,a);
   return cost<=limit?cost:Infinity;
  }));
  return Number.isFinite(best)?[{name,best}]:[];
 }).sort((a,b)=>a.best-b.best);
 return [...new Set(candidates.filter(x=>x.best===candidates[0]?.best).map(x=>exactHouse.get(compact(x.name))??x.name))].slice(0,4);
}
export function inferredHousePrefix(clue:string,data:Fragrance[]):{brand:string;title:string}|undefined{
 const parts=clue.split(' ');
 for(let size=Math.min(parts.length-1,5);size>=1;size--){
  const front=parts.slice(0,size).join(' '),tail=parts.slice(size).join(' ');
  const key=compact(front);
  if(!key)continue;
  const brand=exactHouse.get(key)??data.find(r=>compact(r.brand)===key)?.brand;
  if(brand)return {brand,title:tail};
 }
 return undefined;
}
const indexRows:CatalogName[]=records.map((r,i)=>({id:i,name:r.name,brand:r.brand,concentration:r.version||null}));
const knownTitles=new Map<string,number[]>();
for(const row of indexRows){
 const a=fold(row.name);
 for(const key of new Set([a,compact(a),...(titleAliases[a]??[]).flatMap(x=>[fold(x),compact(x)])])){
  knownTitles.set(key,[...(knownTitles.get(key)??[]),row.id]);
 }
}
export function lookupIndexTitles(value:string,brand?:string,exactOnly=false):IndexRecord[]{
 let clue=value.replace(/ e d [pt]$/u,m=>m.replaceAll(' ','').replace(/^e/u,' e'));
 const type=/(?:^| )(eau de parfum|eau de toilette|eau de cologne|edp|edt|edc|extrait(?: de parfum)?|parfum)$/u.exec(clue);
 if(type)clue=clue.slice(0,type.index).trim();
 if(clue.length<3||clue.length>100||isCatalogFreeText(clue)||(!brand&&ordinary.has(clue)))return [];
 const rows=brand?indexRows.filter(r=>sameFragranceHouse(brand,r.brand)):indexRows;
 const version=({edp:'eau de parfum',edt:'eau de toilette',edc:'eau de cologne',extrait:'extrait de parfum'} as Record<string,string>)[type?.[1]??'']??type?.[1];
 const eligible=(r:CatalogName)=> (!brand||sameFragranceHouse(brand,r.brand))&&(!version||fold(r.concentration??'')===version);
 const direct=[...new Set([...(knownTitles.get(clue)??[]),...(knownTitles.get(compact(clue))??[])])].map(i=>indexRows[i]).filter(eligible);
 if(direct.length||exactOnly)return direct.slice(0,6).map(r=>records[r.id]);
 // Fuzzy results must keep an explicitly remembered number (28, 33, 540, ...)
 // and a minimum likeness to the whole title. Only use looser prefix lookup
 // when the house is known; do not match an arbitrary word anywhere.
 const found=lookupCatalogName(clue,rows,false).options.filter(eligible).filter(r=>{
  if(numberKey(clue)&&numberKey(r.name)!==numberKey(clue))return false;
  const a=compact(clue),b=compact(r.name),limit=b.length>=13?3:b.length>=7?2:b.length>=5?1:0;
  if(!a||!b||a[0]!==b[0])return false;
  return (a.length>=5&&Math.abs(a.length-b.length)<=limit&&edits(a,b)<=limit)||
   Boolean(brand&&a.length>=4&&contains(fold(r.name),clue));
 });
 return found.slice(0,6).map(r=>records[r.id]);
}
export function isExactIndexTitle(clue:string,item:IndexRecord){
 const name=fold(item.name);
 const noVersion=clue.replace(/ (?:eau de parfum|eau de toilette|eau de cologne|edp|edt|edc|extrait(?: de parfum)?|parfum)$/u,'');
 return [name,...titleAliases[name]??[]].some(known=>compact(known)===compact(noVersion));
}
export const labelIndexItem=(item:IndexRecord)=>item.name+' · '+item.brand+(item.version?' · '+item.version:'');
export function indexChoice(value:string){
 const key=fold(value);
 return value.includes(' · ')?records.find(x=>fold(labelIndexItem(x))===key):undefined;
}
export const recordFromKey=(key:string)=>records.find(x=>'si'+x.key===key);
export function catalogRowsForReference(item:IndexRecord,data:Fragrance[]):Fragrance[]{
 return data.filter(r=>r.formats.length>0&&sameFragranceHouse(r.brand,item.brand)&&
  (compact(r.name)===compact(item.name)||compact(r.name)===compact(item.brand+item.name))&&
  (!item.version||fold(r.concentration??'')===fold(item.version)));
}

// In longer dictated text, try only small windows after a clear name/memory
// cue, and require an exact indexed spelling or verified alias in each window.
export function embeddedExactIndexTitles(question:string,data:Fragrance[]):IndexRecord[]{
 const text=fold(question);
 if(text.length<80)return [];
 const anchors=Array.from(text.matchAll(/(?:^| )(?:на флаконе (?:было )?написано|назывался|называлась|название (?:было|вроде)|это был[аио]?|я (?:носил[а]?|пользовал(?:ся|ась))|i (?:used to wear|wore)|it was called|the bottle (?:said|read)|(?:ich trug|ich hatte)|der duft hiess|auf dem flakon stand)(?= )/gu)).slice(-8);
 for(const anchor of anchors.reverse()){
  const tail=text.slice((anchor.index??0)+anchor[0].length).trim();
  const words=indexClue(tail).split(' ').slice(0,8);
  for(let n=words.length;n>0;n--){
   const clue=words.slice(0,n).join(' ');
   const prefix=inferredHousePrefix(clue,data);
   const name=prefix?.title??clue;
   const hit=lookupIndexTitles(name,prefix?.brand,true).filter(row=>isExactIndexTitle(name,row));
   if(hit.length)return hit;
  }
 }
 return [];
}
