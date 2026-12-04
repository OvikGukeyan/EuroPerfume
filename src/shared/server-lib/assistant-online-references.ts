import {bottlePicture} from '../lib/assistant-bottle-photos';
import {bottleBrand,bottleColor,bottleLanguage,type BottleLanguage,type BottleOption} from '../lib/assistant-bottle-reference';
import {guideFragrance,type OnlineFragranceReference} from '../lib/assistant-guided-selection';
import {contains,fold,norm,type Answer,type Fragrance,type Label,type Language,type RecommendationPage} from '../lib/store-assistant';

const site='https://www.dolcegabbana.com';
const collection=site+'/en-us/beauty/light-blue/';
const ortoSite='https://ortoparisi.com';
const ortoCollection=ortoSite+'/collections/fragrances';
// Official brand navigation, verified against the collection on 2026-12-04.
// Used only as a last-known snapshot if the maker site is unavailable.
const ortoKnown=['bergamask','boccanera','brutus','cuoium','megamare','risvelium','seminalis','stercus','terroni','viride'];
const aliases=[
 ['Orto Parisi','orto parisi','ortoparisi','orto parizi','орто париси','орто паризи','ортопариси','орто парисси'],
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
const safeBrandName=(name:string)=>name.length>=4&&name.length<60&&/^[\p{L} &’'\-.]+$/u.test(name);
const ruToLat:Record<string,string>={а:'a',б:'b',в:'v',г:'g',д:'d',е:'e',ж:'zh',з:'z',и:'i',й:'i',к:'k',л:'l',м:'m',н:'n',о:'o',п:'p',р:'r',с:'s',т:'t',у:'u',ф:'f',х:'h',ц:'ts',ч:'ch',ш:'sh',щ:'sch',ъ:'',ы:'y',ь:'',э:'e',ю:'yu',я:'ya'};
const latin=(s:string)=>fold(s).replace(/[а-я]/gu,ch=>ruToLat[ch]??ch);
const compact=(s:string)=>latin(s).replaceAll(' ','');
const descriptor=/\b(?:i used to wear|i wore|i remember|used to|used|to wear|perfume|fragrance|the brand|brand|by|from|of|bottle|fruher hatte ich|ich hatte|ich trug|ich erinnere mich an|parfum|marke|flakon|von)\b/gu;
const descriptorRu=/(?:^| )(?:я его носил[а]?|носил[а]?|я пользовал[асься]+|пользовал[асься]+|у меня был[оиа]?|помню только|помню|мне кажется|кажется|вроде бы|вроде|это|марка|бренд|духи|парфюм|флакон|от)(?= |$)/gu;
const clearClue=(q:string)=>q.replace(descriptor,' ').replace(descriptorRu,' ').replace(/ +/gu,' ').trim();
function distance(a:string,b:string):number{
 const d=Array.from({length:a.length+1},(_,i)=>[i]);
 for(let j=1;j<=b.length;j++)d[0][j]=j;
 for(let i=1;i<=a.length;i++)for(let j=1;j<=b.length;j++){
  d[i][j]=Math.min(d[i-1][j]+1,d[i][j-1]+1,d[i-1][j-1]+Number(a[i-1]!==b[j-1]));
  if(i>1&&j>1&&a[i-1]===b[j-2]&&a[i-2]===b[j-1])d[i][j]=Math.min(d[i][j],d[i-2][j-2]+1);
 }
 return d[a.length][b.length];
}
export function findReferenceBrands(q:string,data:Fragrance[]):string[]{
 const brands=new Map(aliases.map(([name,...tokens])=>[name,[name,...tokens]]));
 const canonical=new Set([...brands.values()].flat().map(compact));
 for(const b of new Set(data.map(row=>row.brand)))if(safeBrandName(b)&&!canonical.has(compact(b)))brands.set(b,[b]);
 const compactClue=compact(clearClue(q));
 const exact=Array.from(brands,([name,tokens])=>({name,score:Math.max(...tokens.filter(token=>contains(q,fold(token))||compact(token)===compactClue).map(token=>fold(token).length),0)}))
  .filter(x=>x.score).sort((a,b)=>b.score-a.score);
 if(exact.length)return exact.filter(x=>x.score===exact[0].score).map(x=>x.name).slice(0,4);
 const direct=bottleBrand(q);
 if(direct)return [direct];
 if(compactClue.length<5||compactClue.length>50)return [];
 const fuzzy=Array.from(brands,([name,tokens])=>({name,score:Math.min(...tokens.flatMap(token=>{
  const normalized=compact(token),limit=Math.min(2,Math.floor(normalized.length/5));
  if(!limit||Math.abs(normalized.length-compactClue.length)>limit)return [];
  const cost=distance(compactClue,normalized);
  return cost<=limit?[cost]:[];
 })),prefix:tokens.some(token=>{const key=compact(token);return key.startsWith(compactClue)&&key.length-compactClue.length>=2;})}))
 .filter(x=>Number.isFinite(x.score)||x.prefix).sort((a,b)=>a.score-b.score);
 if(!fuzzy.length)return [];
 if(!Number.isFinite(fuzzy[0].score))return fuzzy.length>=2?fuzzy.slice(0,4).map(x=>x.name):[];
 return fuzzy.filter(x=>x.score===fuzzy[0].score).slice(0,4).map(x=>x.name);
}
const safeFragranceBrand=(q:string,data:Fragrance[])=>{const brands=findReferenceBrands(q,data);return brands.length===1?brands[0]:undefined;};
const shopping=/^(?:(?:а |und |and )?(?:у вас есть|есть ли|купить|детали |какие ноты|habt ihr|gibt es|welche noten|do you have|can i buy|is .* available|how much|what are the notes))/u;
const sensitive=/(?:@|https?:|www\.|(?:\+?\d[ ()-]?){5,}|(?:^|\s)(?:заказ|трек|order|tracking|bestellnummer|lieferadresse|email|адрес|телефон|password|passwort|пароль)(?:\s|$))/iu;
const colorTerms={blue:'blue',black:'black',green:'green',red:'red',pink:'pink',white:'white'};
type Flow={stage?:string;occasion?:'daily'|'evening'|'gift';intensity?:'light'|'pronounced';limit?:string;exclusions?:string;bottleBrand?:string;bottleLanguage?:BottleLanguage;variantKeys?:string[];key?:string};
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
function ortoFormat(slug:string):BottleOption{
 return {key:'op'+slug,name:'Orto Parisi '+slug[0].toUpperCase()+slug.slice(1),variant:'Parfum',makerUrl:ortoSite+'/products/'+slug};
}
export function parseOfficialOrtoParisi(html:string):BottleOption[]{
 // Parse only the maker's dedicated fragrance menu, not all links in the page
 // (also includes fashion accessories and gift sets).
 const menu=Array.from(html.matchAll(/<ul\b[^>]{0,300}>[\s\n]*<li>\s*<a\s+href="\/collections\/fragrances"[^>]{0,300}>[^<]{0,100}<\/a>\s*<\/li>([\s\S]{10,5500}?)<\/ul>/gu),x=>x[1])[0];
 const names=new Set<string>();
 for(const match of (menu??'').matchAll(/href="\/products\/([a-z]{3,24})"[^>]{0,220}>\s*([a-z]{3,24})\s*<\/a>/giu)){
  if(match[1]===match[2].toLowerCase())names.add(match[1]);
 }
 return [...names].slice(0,12).map(ortoFormat);
}
async function readOrto(fetcher:typeof fetch){
 try{
  const fresh=parseOfficialOrtoParisi(await download(ortoCollection,fetcher,1_000_000));
  if(fresh.length)return fresh;
 }catch{ /* previously verified official links remain usable as references */ }
 return ortoKnown.map(ortoFormat);
}
function ortoProfile(row:BottleOption,data:Fragrance[]):OnlineFragranceReference{
 const same=data.filter(item=>compact(item.brand)==='ortoparisi'&&compact(item.name.replace(/^Orto Parisi /iu,''))===row.key.slice(2));
 const exact=same.filter(x=>!x.concentration||/^(?:extrait(?: de parfum)?|parfum)$/iu.test(x.concentration));
 const profile=exact.length===1?exact[0]:null;
 return {key:row.key,name:row.name,variant:row.variant,notes:profile?.notes??[],families:profile?.families??[],ids:same.map(item=>item.id)};
}
const readDolce=async(fetcher:typeof fetch)=>parseOfficialLightBlue(await download(collection,fetcher));
const tx=(lang:BottleLanguage,ru:string,de:string,en:string)=>lang==='en'?en:lang==='de'?de:ru;
const format=({key,name,variant,image,photoCredit,photoSource,makerUrl}:Listing):BottleOption=>({key,name,variant,image,photoCredit,photoSource,makerUrl});
const lSupported=(x:unknown):x is BottleLanguage=>x==='ru'||x==='de'||x==='en';
const onlineKey=(s:string|undefined)=>typeof s==='string'&&/^(?:odg[a-z0-9]{5,24}|op[a-z]{3,24})$/u.test(s)?s:undefined;
const knownState=(answer:Answer,previous:Flow,lang:BottleLanguage,brand:string,opts:BottleOption[])=>{
 // Preserve validated consultation filters originating from the existing guide.
 const candidate=context(answer.followup);
 const limit=[candidate.limit,previous.limit].find(x=>typeof x==='string'&&x.length<=70)??'';
 const occasion=[candidate.occasion,previous.occasion].find(x=>x==='daily'||x==='evening'||x==='gift');
 const intensity=[candidate.intensity,previous.intensity].find(x=>x==='light'||x==='pronounced');
 const exclusions=[candidate.exclusions,previous.exclusions].find(x=>typeof x==='string'&&x.length<=90);
  const state={stage:opts.length?'reference-bottle':'recent',bottleBrand:brand,bottleLanguage:lang,
   limit,...exclusions&&{exclusions},...(opts.length?{variantKeys:opts.map(x=>x.key)}:{retried:true}),
   ...occasion&&{occasion},...intensity&&{intensity}};
 return '@duft:'+JSON.stringify(state);
};
export async function onlineFragranceGuide(question:string,language:Language,data:Fragrance[],previous?:string,page?:RecommendationPage,fetcher:typeof fetch=fetch):Promise<Answer>{
 const old=context(previous),q=fold(question),baseline=guideFragrance(question,language,data,previous,page);
 // Never request an external reference for a storefront/order question. Opaque
 // store action markers are not part of shopper text and remain internal.
 if(shopping.test(q)||(!question.startsWith('@')&&sensitive.test(question)))return baseline;
 const requestedBrand=sensitive.test(question)?undefined:safeFragranceBrand(q,data);
 const selection=question.startsWith('@reference-bottle:')?onlineKey(question.slice(18)):undefined;
 const savedKey=['direction','consult','reference-liked'].includes(old.stage??'')?onlineKey(old.key):undefined;
 const savedBrand=savedKey?.startsWith('op')?'Orto Parisi':'Dolce&Gabbana';
 const changedBrand=Boolean(savedKey&&requestedBrand&&requestedBrand!==savedBrand&&!shopping.test(q));
 const remembered=changedBrand?undefined:savedKey;
 const key=(selection&&old.stage==='reference-bottle'&&Array.isArray(old.variantKeys)&&old.variantKeys.includes(selection))?selection:remembered;
 if(key){
  const isOrto=key.startsWith('op');
  try{
   if(isOrto){
    // A selected ID is resolved from the verified maker catalog, not from user text.
    const row=(await readOrto(fetcher)).find(x=>x.key===key);
    if(row)return guideFragrance(question,language,data,previous,page,ortoProfile(row,data));
   }else{
    const row=(await readDolce(fetcher)).find(x=>x.key===key);
    if(row){
     const same=data.filter(item=>norm(item.brand)===norm('Dolce&Gabbana')&&norm(item.name)===norm(row.name.replace(/^Dolce&Gabbana /u,''))).map(item=>item.id);
     let ref:OnlineFragranceReference;
     try{ref=parseOfficialProfile(await download(row.url,fetcher),row);}catch{ref=parseOfficialProfile('',row);}
     ref.ids=same;
     return guideFragrance(question,language,data,previous,page,ref);
    }
   }
  }catch{ /* source temporarily inaccessible */ }
  if(selection)return {text:tx(lSupported(old.bottleLanguage)?old.bottleLanguage:language,
   'Сейчас не получилось перепроверить этот флакон. Напишите, что вам нравилось в аромате, и я продолжу подбор.',
   'Der Flakon lässt sich gerade nicht nachprüfen. Welche Duftnote gefiel Ihnen?',
   'I could not recheck this bottle right now. Tell me which note you liked and I’ll continue.'),replyPrompt:true,followup:knownState(baseline,old,language,isOrto?'Orto Parisi':'Dolce&Gabbana',[])};
  return baseline;
 }
 const ortoBrandOnly=requestedBrand==='Orto Parisi'&&compact(clearClue(q)).length<=12;
 if(page||(!changedBrand&&!ortoBrandOnly&&(baseline.bottleOptions?.length||baseline.cards?.length||baseline.catalogOptions?.length))||
   shopping.test(q)||sensitive.test(question)||question.startsWith('@')||
   (old.stage&&!changedBrand&&!['audience','pref','recent','clarify','reference-catalog','reference-bottle','consult'].includes(old.stage)))return baseline;
 const statedBrands=findReferenceBrands(q,data);
 const lang=/\b(?:i used to|i wore|i remember|perfume by|the brand)\b/u.test(q)?'en':bottleLanguage(q,language);
 if(statedBrands.length>1&&old.stage){
  return {text:tx(lang,'Узнаёте название бренда? Если ни один не подходит, напишите, что ещё помните.',
   'Erkennen Sie eine dieser Marken? Wenn keine passt, nennen Sie ein anderes Merkmal.',
   'Do you recognize any of these brands? If not, tell me anything else you remember.'),
   choices:statedBrands,replyPrompt:true,followup:knownState(baseline,old,lang,'',[])};
 }
 const statedBrand=statedBrands[0];
 const rememberedBrand=typeof old.bottleBrand==='string'&&old.bottleBrand.length<=60?safeFragranceBrand(fold(old.bottleBrand),data):undefined;
 const brand=statedBrand??rememberedBrand;
 if(!brand)return baseline;
 const color=bottleColor(q),lightBlue=/(?:^| )(?:light blue|лайт блю|лаит блю|лайт блу|лаит блу)(?: |$)/u.test(q);
 if(brand==='Orto Parisi'&&(statedBrand||(['recent','reference-bottle'].includes(old.stage??'')&&q.length>=5&&q.length<=70))){
  const found=await readOrto(fetcher);
  const clue=compact(clearClue(q));
  const candidates=found.filter(row=>clue.includes(row.key.slice(2))||
   (clue.length>=5&&distance(clue,row.key.slice(2))<=1));
  const options=candidates.length?candidates:statedBrand?found:[];
  const localized=statedBrand?lang:lSupported(old.bottleLanguage)?old.bottleLanguage:lang;
  // Retain every maker variant that fits the existing API continuation bound.
  while(options.length>10||(options.length>1&&knownState(baseline,old,localized,brand,options).length>450))options.pop();
  if(options.length)return {text:tx(localized,
   'Orto Parisi — это бренд. Узнаёте один из этих ароматов? Фото флакона можно открыть на сайте бренда. Это ориентиры для подбора, не предложения магазина.',
   'Orto Parisi ist die Marke. Erkennen Sie einen dieser Düfte? Das Flakonfoto finden Sie beim Hersteller. Die Liste dient zur Orientierung und ist kein Shop-Angebot.',
   'Orto Parisi is the brand. Do you recognize one of these fragrances? Bottle photos are on the maker’s site. These are references, not shop listings.'),
   bottleOptions:options,bottleLanguage:localized,replyPrompt:true,followup:knownState(baseline,old,localized,brand,options)};
 }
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
  if(statedBrand&&['audience','recent','pref','reference-bottle','reference-catalog','clarify','consult'].includes(old.stage??'')&&clearClue(q).split(' ').length<=5
    &&(!baseline.catalogOptions?.length&&!baseline.cards?.length)){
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
