import {bottlePicture} from './assistant-bottle-photos';
import {contains,fold,type Language} from './store-assistant';
import {externalReferences} from './assistant-fragrance-references';

const brands=[
 {name:'Versace',aliases:['versace','версaче','версаче','версаси','версачи','versachi','versache','versatze']},
 {name:'Chanel',aliases:['chanel','шанель','шанел']},
 {name:'Dior',aliases:['dior','диор','диёр']},
];
const shades={
 blue:/\b(?:blue|navy|blau\w*|dunkelblau\w*|hellblau\w*|turquoise|teal|turkis\w*|siniy?|sinii|goluboy)\b|(?:^| )(?:син(?:ии|им|ем|яя|ее|его|ий|юю|его|их)|голуб[а-я]+|бирюзов[а-я]+)(?: |$)/u,
 black:/\b(?:black|schwarz\w*)\b|(?:^| )черн[а-я]+(?: |$)/u,
 red:/\b(?:red|rot(?:e[smnr]?)?)\b|(?:^| )красн[а-я]+(?: |$)/u,
 green:/\b(?:green|grun\w*)\b|(?:^| )зелен[а-я]+(?: |$)/u,
 white:/\b(?:white|weiss\w*)\b|(?:^| )бел[а-я]+(?: |$)/u,
 pink:/\b(?:pink|rosa)\b|(?:^| )розов[а-я]+(?: |$)/u,
};
export type BottleLanguage=Language|'en';
export type BottleOption={key:string;name:string;variant:string;image?:string;photoCredit?:string;photoSource?:string;makerUrl?:string};
type Search = {brand:string;color:keyof typeof shades;language:BottleLanguage;options:BottleOption[]};
const explicitVisual=/\b(?:bottle|flacon|flakon)\b|(?:^| )флакон[а-я]*(?: |$)/u;
const english=/\b(?:blue|navy|bottle|teal|black|green|pink|white|red|used to|can t remember)\b/u;
const german=/\b(?:blau\w*|dunkelblau\w*|hellblau\w*|schwarz\w*|flakon|turkis\w*|fruher|vergessen)\b/u;
export const bottleLanguage=(s:string,lang:Language):BottleLanguage=>/[а-я]/u.test(s)?'ru':german.test(s)?'de':english.test(s)?'en':lang;
export function bottleBrand(s:string){
 const q=fold(s);
 return brands.find(b=>b.aliases.some(a=>contains(q,fold(a))))?.name;
}
export const bottleColor=(s:string)=>(Object.keys(shades) as (keyof typeof shades)[]).find(color=>shades[color].test(fold(s)));
export function bottleLookup(s:string,lang:Language,rememberedBrand?:string):Search|undefined{
 const q=fold(s);
 const brand=bottleBrand(q)??brands.find(b=>b.name===rememberedBrand)?.name;
 const color=bottleColor(q);
 if(!brand||!color)return;
 // When the shopper already supplies an exact fragrance line, don't turn
 // names such as Dylan Blue or Bleu de Chanel into broad color searches.
 const knownLine=brand==='Versace'?/\b(?:dylan|eros|fraiche|jeans)\b|(?:^| )(?:д[иі]лан|эрос|ерос|фреш|джинс)(?: |$)/u.test(q):
   brand==='Chanel'?contains(q,'bleu de chanel')||contains(q,'блю де шанель'):contains(q,'sauvage')||contains(q,'соваж');
 if(knownLine&&!explicitVisual.test(q))return;
 const full=externalReferences.map((ref,i)=>({ref,key:'e'+i})).filter(({ref})=>ref.visual?.brand===brand&&ref.visual.colors.includes(color));
 const variant=contains(q,'edt')||contains(q,'eau de toilette')?'Eau de Toilette':contains(q,'edp')||contains(q,'eau de parfum')?'Eau de Parfum':undefined;
 const rows=full.filter(({ref})=>!variant||ref.variant===variant);
 const options=rows.slice(0,10).map(({ref,key}):BottleOption=>{
  const photo=bottlePicture(ref.visual!.art);
  return {key,name:ref.name,variant:ref.variant,makerUrl:ref.source,
   ...photo&&{image:photo.image,photoCredit:photo.credit,photoSource:photo.source}};
 }).sort((a,b)=>Number(Boolean(b.image))-Number(Boolean(a.image)));
 return {brand,color,language:bottleLanguage(q,lang),options};
}
