import type {Fragrance, Label, Language} from './store-assistant';

const key=(s:string)=>s.toLowerCase().replace(/ß/g,'ss').replace(/ё/g,'е').normalize('NFD')
  .replace(/[\u0300-\u036f]/g,'').replace(/[^\p{L}\p{N}]+/gu,' ').trim();
const includes=(list:Label[],terms:readonly string[])=>list.some(l=>[l.ru,l.de].some(s=>terms.includes(key(s))));
type Definition={id:string;ru:string;de:string;families?:string[];notes?:string[]};
const definitions:Definition[]=[
  {id:'floral',ru:'Цветочные',de:'Blumig',families:['цветочные','blumig','floral']},
  {id:'woody',ru:'Древесные',de:'Holzig',families:['древесные','holzig','woody']},
  {id:'citrus',ru:'Цитрусовые',de:'Zitrisch',families:['цитрусовые','zitrus','zitrisch','citrus']},
  {id:'sweet',ru:'Сладкие',de:'Süß',families:['сладкие','suss','sweet']},
  {id:'boozy',ru:'Алкогольные ноты',de:'Alkoholische Duftnoten',
    notes:['ром','белый ром','темный ром','rum','weisser rum','dunkler rum','коньяк','cognac','виски','whisky','whiskey','бурбон','bourbon whiskey','красное вино','rotwein','белое вино','weisswein','вино','wein','шампанское','champagner','бренди','brandy','ликер','likor','амаретто','amaretto','джин','gin','текила','tequila','водка','wodka','vodka','пиво','bier','портвейн','portwein']},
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
export function matchDirections(row:Fragrance,ids:string[],lang:Language):{id:string;label:string}[]{
  return ids.flatMap(id=>{
    const d=byId.get(id);
    if(!d)return [];
    const notes=d.notes?row.notes.filter(n=>includes([n],d.notes!)):[];
    const family=d.families&&includes(row.families,d.families);
    if(!family&&!notes.length)return [];
    const names=[...new Set(notes.map(n=>(n[lang]||n.ru).trim()))];
    return [{id,label:names.length?d[lang]+': '+names.join(', '):d[lang]}];
  });
}
export function getDirectionPicker(data:Fragrance[],lang:Language):DirectionPicker{
  const catalog=data.filter(d=>d.formats.length);
  const all=definitions.filter(d=>catalog.some(p=>matchDirections(p,[d.id],lang).length))
    .map(d=>({id:d.id,label:d[lang]}));
  return {all,quick:[...quickIds.flatMap(id=>all.filter(d=>d.id===id)),...all.filter(d=>!quickIds.includes(d.id))].slice(0,3)};
}
