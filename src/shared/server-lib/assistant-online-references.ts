import {bottlePicture} from '../lib/assistant-bottle-photos';
import {bottleBrand,bottleColor,bottleLanguage,type BottleLanguage,type BottleOption} from '../lib/assistant-bottle-reference';
import {guideFragrance,type OnlineFragranceReference} from '../lib/assistant-guided-selection';
import {contains,fold,norm,type Answer,type Fragrance,type Label,type Language,type RecommendationPage} from '../lib/store-assistant';

const site='https://www.dolcegabbana.com';
const collection=site+'/en-us/beauty/light-blue/';
const aliases=[
 ['Dolce&Gabbana','dolce gabbana','dolce and gabbana','dolce und gabbana','дольче габана','дольче габбана','дольче и габбана','дольче и габана','долче габана','долче габбана','d&g'],
 ['Giorgio Armani','giorgio armani','armani','армани','джорджио армани'],
 ['Yves Saint Laurent','yves saint laurent','ysl','saint laurent','ив сен лоран','ив сен-лоран'],
 ['Paco Rabanne','paco rabanne','rabanne','пако рабан','рабанн','рабан'],
 ['Guerlain','guerlain','герлен'],['Gucci','gucci','гуччи'],['Prada','prada','прада'],
 ['Hermès','hermes','эрмес','эрме','гермес'],['Burberry','burberry','барберри','берберри'],
 ['Tom Ford','tom ford','том форд'],['Hugo Boss','hugo boss','boss','хуго босс','босс'],
 ['Calvin Klein','calvin klein','кельвин кляйн','кэлвин кляйн'],
 ['Lancôme','lancome','ланком'],['Giorgio Beverly Hills','giorgio beverly hills','джорджио беверли хиллз'],
 ['Carolina Herrera','carolina herrera','каролина эррера'],['Givenchy','givenchy','живанши'],
 ['Jean Paul Gaultier','jean paul gaultier','жиль поль готье','жан поль готье'],
 ['Yohji Yamamoto','yohji yamamoto','йоджи ямамото'],['Issey Miyake','issey miyake','иссей мияке'],
 ['Montblanc','montblanc','монблан'],['Narciso Rodriguez','narciso rodriguez','нарсисо родригес','нарцисо родригес'],
 ['Maison Francis Kurkdjian','maison francis kurkdjian','франсис куркджян','франсис куркджан','mfk'],
 ['Jo Malone','jo malone','джо малон'],
];
const safeFragranceBrand=(q:string,data:Fragrance[])=>aliases.find(([, ...tokens])=>tokens.some(token=>contains(q,fold(token))))?.[0]
 ??bottleBrand(q)
 ??[...new Set(data.map(row=>row.brand))].filter(b=>b.length>=4&&b.length<60&&/^[\p{L} &’'\-]+$/u.test(b)&&contains(q,fold(b))).sort((a,b)=>b.length-a.length)[0];
const shopping=/^(?:(?:а |und |and )?(?:у вас есть|есть ли|купить|детали |какие ноты|habt ihr|gibt es|welche noten|do you have|can i buy|is .* available|how much|what are the notes))/u;
const sensitive=/(?:@|https?:|www\.|(?:\+?\d[ ()-]?){5,}|(?:^|\s)(?:заказ|трек|order|tracking|bestellnummer|lieferadresse|email|адрес|телефон|password|passwort|пароль)(?:\s|$))/iu;
const colorTerms={blue:'blue',black:'black',green:'green',red:'red',pink:'pink',white:'white'};
type Flow={stage?:string;limit?:string;exclusions?:string;bottleBrand?:string;bottleLanguage?:BottleLanguage;variantKeys?:string[];key?:string};
function context(old?:string):Flow{
 if(old?.startsWith('@duft:'))try {return JSON.parse(old.slice(6))??{};} catch { /* ignore */ }
 return {};
}
const foldText=(s:string)=>s.replace(/<[^>]*>/gu,' ').replace(/&(?:amp|#38);/gu,'&').replace(/&(?:nbsp|#160);/gu,' ').replace(/&#x27;|&#39;|&apos;/gu,"'").replace(/\s+/gu,' ').trim();
const l=(ru:string,de:string):Label=>({ru,de});
const fams:Record<string,Label>={woody:l('Древесные','Holzig'),fruity:l('Фруктовые','Fruchtig'),floral:l('Цветочные','Blumig'),
 spicy:l('Пряные','Würzig'),aromatic:l('Ароматические','Aromatisch'),citrus:l('Цитрусовые','Zitrisch'),amber:l('Амбровые','Ambrig'),aquatic:l('Акватические','Aquatisch')};
const safePath=/^\/en-us\/beauty\/perfumes-for-(her|him)\/light-blue(?:-pour-homme)?\/(light-blue[a-z0-9-]*?)-(eau-de-parfum|eau-de-toilette)---([a-z0-9]{5,24})\.html$/iu;
type Listing=BottleOption&{url:string;line:string;him:boolean};
export function parseOfficialLightBlue(html:string):Listing[]{
 const seen=new Set<string>(),out:Listing[]=[];
 for(const a of html.matchAll(/\bhref="([^"<>]{1,240})"/gu)){
  const [path,gender,line,concentration,sku]=a[1].match(safePath)??[];
  if(!path||seen.has(sku.toLowerCase()))continue;
  seen.add(sku.toLowerCase());
  const him=gender==='him',edp=concentration==='eau-de-parfum';
  const display=line.split('-').map(x=>x==='in'?'in':x.charAt(0).toUpperCase()+x.slice(1)).join(' ');
  const photo=bottlePicture('dg-'+sku.toLowerCase().slice(0,6));
  out.push({key:'odg'+sku.toLowerCase(),name:'Dolce&Gabbana '+display,variant:edp?'Eau de Parfum':'Eau de Toilette',
   ...photo&&{image:photo.image,photoCredit:photo.credit,photoSource:photo.source},makerUrl:site+path,url:site+path,line,him});
  if(out.length>=8)break;
 }
 return out;
}
const officialNotes:Record<string,Label[]>={
 'vt01jm':[l('Лимон','Zitrone'),l('Яблоко','Apfel'),l('Кедр','Zeder')],
 'vt01cp':[l('Грейпфрут','Grapefruit'),l('Розмарин','Rosmarin'),l('Мускус','Moschus')],
 'vt01jg':[l('Жасминовый чай','Jasmintee'),l('Зелёное яблоко','Grüner Apfel'),l('Лонгоза','Longoza')],
 'vt01hp':[l('Чёрный перец','Schwarzer Pfeffer'),l('Инжир','Feige'),l('Пачули','Patchouli')],
};
export function parseOfficialProfile(html:string,row:Listing):OnlineFragranceReference{
 // These headings appear before the main script blob, not in INCI.
 const headings=Array.from(html.slice(0,800_000).matchAll(/<(?:h1|h2|span)\b[^>]{0,800}>\s*([a-z ]{3,55}) notes\s*<\/(?:h1|h2|span)>/giu),x=>x[1].toLowerCase().trim());
 const families=[...new Set(headings.flatMap(x=>x.split(' ')))].flatMap(x=>fams[x]?[fams[x]]:[]);
 const notes=officialNotes[row.key.slice(3,9)]??[];
 return {key:row.key,name:row.name,variant:row.variant,notes,families,ids:[]};
}
const httpHeaders={Accept:'text/html, application/json','User-Agent':'EuroPerfumeReferenceBot/1.0 (https://euro-perfume-inky.vercel.app/)'};
async function download(url:string,fetcher:typeof fetch,max=2_500_000):Promise<string>{
 const res=await fetcher(url,{headers:httpHeaders,redirect:'error',signal:AbortSignal.timeout(3400),next:{revalidate:1800}});
 if(!res.ok||!res.body||Number(res.headers.get('content-length')??0)>max)throw Error('reference-source');
 const reader=res.body.getReader(),decoder=new TextDecoder();
 let size=0,result='';
 try {
  for(;;){
   const {done,value}=await reader.read();
   if(done)return result+decoder.decode();
   size+=value.byteLength;
   if(size>max)throw Error('reference-size');
   result+=decoder.decode(value,{stream:true});
  }
 }finally{await reader.cancel().catch(()=>{});}
}
const readDolce=async(fetcher:typeof fetch)=>parseOfficialLightBlue(await download(collection,fetcher));
const tx=(lang:BottleLanguage,ru:string,de:string,en:string)=>lang==='en'?en:lang==='de'?de:ru;
const format=({key,name,variant,image,photoCredit,photoSource,makerUrl}:Listing):BottleOption=>({key,name,variant,image,photoCredit,photoSource,makerUrl});
const lSupported=(x:unknown):x is BottleLanguage=>x==='ru'||x==='de'||x==='en';
const onlineKey=(s:string|undefined)=>typeof s==='string'&&/^odg[a-z0-9]{5,24}$/u.test(s)?s:undefined;
const knownState=(answer:Answer,previous:Flow,lang:BottleLanguage,brand:string,opts:BottleOption[])=>{
 // Preserve validated consultation filters originating from the existing guide.
 const candidate=context(answer.followup);
 const limit=[candidate.limit,previous.limit].find(x=>typeof x==='string'&&x.length<=70)??'';
 const exclusions=[candidate.exclusions,previous.exclusions].find(x=>typeof x==='string'&&x.length<=90);
 return '@duft:'+JSON.stringify({stage:opts.length?'reference-bottle':'recent',bottleBrand:brand,bottleLanguage:lang,
   limit,...exclusions&&{exclusions},...(opts.length?{variantKeys:opts.map(x=>x.key)}:{retried:true})});
};
export async function onlineFragranceGuide(question:string,language:Language,data:Fragrance[],previous?:string,page?:RecommendationPage,fetcher:typeof fetch=fetch):Promise<Answer>{
 const old=context(previous),q=fold(question),baseline=guideFragrance(question,language,data,previous,page);
 const selection=question.match(/^@reference-bottle:(odg[a-z0-9]{5,24})$/u)?.[1];
 const remembered=old.stage==='direction'?onlineKey(old.key):undefined;
 if((selection&&old.stage==='reference-bottle'&&Array.isArray(old.variantKeys)&&old.variantKeys.includes(selection))||remembered){
  try{
   const row=(await readDolce(fetcher)).find(x=>x.key===(selection??remembered));
   if(row){
    const same=data.filter(item=>norm(item.brand)===norm('Dolce&Gabbana')&&norm(item.name)===norm(row.name.replace(/^Dolce&Gabbana /u,''))).map(item=>item.id);
    let ref:OnlineFragranceReference;
    try{ref=parseOfficialProfile(await download(row.url,fetcher),row);}catch{ref=parseOfficialProfile('',row);}
    ref.ids=same;
    return guideFragrance(question,language,data,previous,page,ref);
   }
  }catch{ /* source temporarily inaccessible */ }
  if(selection)return {text:tx(lSupported(old.bottleLanguage)?old.bottleLanguage:language,
   'Сейчас не получилось перепроверить этот флакон. Напишите, что вам нравилось в аромате, и я продолжу подбор.',
   'Der Flakon lässt sich gerade nicht nachprüfen. Welche Duftnote gefiel Ihnen?',
   'I could not recheck this bottle right now. Tell me which note you liked and I’ll continue.'),replyPrompt:true,followup:knownState(baseline,old,language,'Dolce&Gabbana',[])};
  return baseline;
 }
 if(page||baseline.bottleOptions?.length||baseline.cards?.length||baseline.catalogOptions?.length||
   shopping.test(q)||sensitive.test(question)||question.startsWith('@')||
   (old.stage&&!['audience','pref','recent','clarify','reference-catalog','reference-bottle','consult'].includes(old.stage)))return baseline;
 const statedBrand=safeFragranceBrand(q,data);
 const rememberedBrand=typeof old.bottleBrand==='string'&&old.bottleBrand.length<=60?safeFragranceBrand(fold(old.bottleBrand),data):undefined;
 const brand=statedBrand??rememberedBrand;
 if(!brand)return baseline;
 const color=bottleColor(q),lightBlue=/(?:^| )(?:light blue|лайт блю|лаит блю|лайт блу|лаит блу)(?: |$)/u.test(q);
 const lang=bottleLanguage(q,language);
 if(brand==='Dolce&Gabbana'&&(color==='blue'||lightBlue)){
  let found:Listing[]=[];
  try{found=await readDolce(fetcher);}catch{ /* soft fallback */ }
  const exactGender=/(?:pour homme|men s|for men|мужск[а-я]*|herren)/u.test(q)?'him':/(?:pour femme|women s|for women|женск[а-я]*|damen)/u.test(q)?'her':undefined;
  const exactEdition=/(?:capri|капри)/u.test(q)?'capri-in-love':undefined;
  const exactType=/(?:^| )(?:edp|eau de parfum)(?: |$)/u.test(q)?'Eau de Parfum':/(?:^| )(?:edt|eau de toilette)(?: |$)/u.test(q)?'Eau de Toilette':undefined;
  const options=found.filter(row=>(!exactGender||row.him===(exactGender==='him'))&&(!exactEdition||row.line.includes(exactEdition))&&(!exactType||row.variant===exactType)).map(format).sort((a,b)=>Number(Boolean(b.image))-Number(Boolean(a.image)));
  if(options.length)return {text:tx(lang,
   'На официальном сайте Dolce&Gabbana нашёл версии Light Blue. Узнаёте свой флакон? Это ориентиры, не товары нашего магазина.',
   'Auf der offiziellen Website von Dolce&Gabbana habe ich Light-Blue-Versionen gefunden. Welchen Flakon erkennen Sie wieder?',
   'I found Light Blue editions on Dolce&Gabbana’s official site. Which bottle looks familiar?'),
   bottleOptions:options,bottleLanguage:lang,followup:knownState(baseline,old,lang,brand,options)};
 }
 if(!color&&!lightBlue){
  if(statedBrand&&['recent','pref','reference-bottle'].includes(old.stage??'')&&q.split(' ').length<=5
    &&/(?:не удалось надёжно определить|nicht sicher zuordnen)/iu.test(baseline.text)){
   return {text:tx(lang,`Запомнил: ${brand}. Какого цвета или формы был флакон? Подойдёт и одно слово с этикетки.`,
     `Ich habe mir ${brand} gemerkt. Wie sah der Flakon aus? Auch ein Wort vom Etikett hilft.`,
     `I’ve noted ${brand}. What did the bottle look like? A word from the label also helps.`),
    replyPrompt:true,followup:knownState(baseline,old,lang,brand,[])};
  }
  return baseline;
 }
 // A public knowledge index provides only corroborating names, not product
 // inventory, copyrighted thumbnails or unverified scent profiles.
 let title:string|undefined;
 try{
  const args=new URLSearchParams({q:brand+' '+(color?colorTerms[color]:'light blue')+' fragrance',limit:'8'});
  const wiki=JSON.parse(await download('https://en.wikipedia.org/w/rest.php/v1/search/page?'+args,fetcher,60_000));
  if(Array.isArray(wiki.pages))for(const hit of wiki.pages){
   if(typeof hit?.title!=='string'||typeof hit.description!=='string'||hit.title.length>85||
     !/fragrance|perfume|cologne|eau de toilette/iu.test(hit.description)||
     !contains(fold(hit.description+' '+hit.title),fold(brand)))continue;
   const cleaned=foldText(hit.title).replace(/\s*\((?:fragrance|perfume|cologne)\)$/iu,'');
   const expected=color?colorTerms[color]:'blue';
   if(!contains(fold(cleaned),expected))continue;
   title=cleaned;break;
  }
 }catch{ /* still use targeted follow-up */ }
 return {text:title?tx(lang,
  `У ${brand} нашёл возможное совпадение: ${title}. Не буду угадывать версию. Помните форму флакона или ещё слово на нём?`,
  `Ein möglicher Treffer von ${brand} ist ${title}. Erinnern Sie sich an die Flakonform oder ein weiteres Wort?`,
  `One possible match from ${brand} is ${title}. Do you remember the shape or another word on the bottle?`):
  tx(lang,`Запомнил бренд ${brand} и цвет. Не нашёл надёжного совпадения. Помните форму флакона или надпись?`,
   `Marke ${brand} und Farbe sind notiert. Ich finde keinen eindeutigen Treffer. Wissen Sie noch, wie der Flakon aussah?`,
   `I’ve noted ${brand} and the color. I couldn’t verify a match. Do you remember the shape or label?`),
  replyPrompt:true,followup:knownState(baseline,old,lang,brand,[])};
}

export function adaptBottlePicker(answer:Answer,language:Language,enabled?:true|'photos'):Answer{
 if(enabled==='photos'||!answer.bottleOptions?.length)return answer;
 // Open tabs from previous deployments cannot render a reference without an
 // image. Give those tabs the names as text, and never send a drawn placeholder.
 const {bottleOptions,...rest}=answer;
 const titles=bottleOptions.map(item=>item.name+' · '+item.variant).join('; ');
 return {...rest,text:(language==='ru'?'Чтобы увидеть новый список флаконов, обновите страницу. Подходящие варианты: ':'Laden Sie die Seite neu, um die aktuelle Flakonliste zu sehen. Mögliche Varianten: ')+titles+'.',replyPrompt:true};
}
