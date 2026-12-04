import {test} from 'node:test';
import {strict as a} from 'node:assert';
import {onlineFragranceGuide,parseOfficialLightBlue,adaptBottlePicker} from '../src/shared/server-lib/assistant-online-references';
import {guideFragrance} from '../src/shared/lib/assistant-guided-selection';
import type {Fragrance,Language} from '../src/shared/lib/store-assistant';

const data:Fragrance[]=[{id:7,name:'Synthetic favorite',brand:'Synthetic',perfumer:null,concentration:null,tags:[],gender:null,
 notes:[{ru:'Кедр',de:'Zeder',stage:'BASE'}],families:[{ru:'Древесные',de:'Holzig'}],formats:[{kind:'decant',ml:5,cents:1000,physicalStock:true}]}];
const edt='/en-us/beauty/perfumes-for-her/light-blue/light-blue-eau-de-toilette---VT01JMVT0009V000.html';
const edp='/en-us/beauty/perfumes-for-him/light-blue-pour-homme/light-blue-pour-homme-eau-de-parfum---newid123.html';
const fixture='<a href="'+edt+'">First</a><a href="'+edt+'">Duplicate</a><a href="'+edp+'">New</a><a href="https://invalid.example'+edp+'">Injected</a>';
const recent=(lang:Language)=>guideFragrance(lang==='ru'?'Пока не знаю':'Weiß ich noch nicht',lang,data,guideFragrance(lang==='ru'?'Подобрать аромат':'Duft finden',lang,data).followup).followup;
function harness() {
 const calls:string[]=[];
 const fetcher:typeof fetch=async (url)=>{
  calls.push(String(url));
  if(String(url).endsWith('/light-blue/'))return new Response(fixture);
  if(String(url).endsWith(edt))return new Response('<span>Woody Fruity notes</span>');
  if(String(url).startsWith('https://en.wikipedia.org/'))return new Response(JSON.stringify({pages:[
    {title:'Blue Example (fragrance)',description:'Perfume from Gucci'}, {title:'Blue Fact',description:'Non-product page'}]}));
  return new Response('missing',{status:404});
 };
 return {fetcher,calls};
}
for(const [query,lang] of [['дольче габана голубой','ru'],['Dolce & Gabbana blauer Flakon','de'],['blue Dolce Gabbana bottle','ru']] as const){
 test(query+' uses current official page and selection uses only shop data',async()=>{
  const {calls,fetcher}=harness();
  const a1=await onlineFragranceGuide(query,lang,data,recent(lang),undefined,fetcher);
  a.equal(a1.bottleOptions?.length,3);
  a.equal(a1.catalogOptions,undefined);
  a1.bottleOptions?.filter(row=>row.key.startsWith('odg')).forEach(row=>a.ok(row.makerUrl?.startsWith('https://www.dolcegabbana.com/')));
  a.ok(a1.bottleOptions?.some(row=>row.name.endsWith('Italian Love Pour Homme')));
  a.equal(a1.bottleOptions?.filter(row=>row.image).length,2);
  a.equal(calls.length,1);
  a.match(calls[0],/^https:\/\/www\.dolcegabbana\.com\//u);
  const a2=await onlineFragranceGuide('@reference-bottle:'+a1.bottleOptions![0].key,lang,data,a1.followup,undefined,fetcher);
  a.match(a2.text,/Dolce&Gabbana Light Blue/u);
  a.equal(a2.catalogOptions,undefined);
  a.equal(a2.replyPrompt,true);
  const rec=await onlineFragranceGuide(a2.choices![0],lang,data,a2.followup,undefined,fetcher);
  a.deepEqual(rec.catalogOptions?.map(x=>x.id),[7]);
  const missing=await onlineFragranceGuide('@reference-bottle:'+a1.bottleOptions![1].key,lang,data,a1.followup,undefined,fetcher);
  a.equal(missing.catalogOptions,undefined);a.equal(missing.replyPrompt,true);
 });
}
test('real URLs only, v0 clients get usable text, unrelated sensitive queries do not leave store',async()=>{
 const {calls,fetcher}=harness();
 a.equal(parseOfficialLightBlue(fixture).length,2);
 const answer=await onlineFragranceGuide('дольче габана голубой','ru',data,recent('ru'),undefined,fetcher);
 a.match(adaptBottlePicker(answer,'ru').text,/обновите страницу.*Light Blue/u);
 a.equal(adaptBottlePicker(answer,'ru',true).bottleOptions,undefined);
 const adapted=adaptBottlePicker({...answer,referenceSource:'https://example.org/source',link:'https://example.org/buy'},'ru','photos');
 a.equal(adapted.referenceSource,undefined);
 a.equal(adapted.link,undefined);
 a.equal(adapted.bottleOptions?.length,2);
 for(const item of adapted.bottleOptions??[]){
  a.equal(item.makerUrl,undefined);
  a.equal(item.photoSource,undefined);
 }
 a.equal(adapted.bottleOptions?.[0]?.image,answer.bottleOptions?.[0]?.image);
 a.equal(adapted.bottleOptions?.[0]?.photoCredit,answer.bottleOptions?.[0]?.photoCredit);
 const unrelated={text:'Справочные сведения',referenceSource:'https://www.scento.com/perfume-database'};
 a.equal(adaptBottlePicker(unrelated,'ru','photos'),unrelated);
 const previous=calls.length;
 for(const phrase of ['У вас есть Дольче Габана голубой?','дольче габана голубой, мой адрес такой','gucci blue test@example.org','gucci blue #183928']){
  await onlineFragranceGuide(phrase,'ru',data,recent('ru'),undefined,fetcher);
 }
 a.equal(calls.length,previous);
 const wiki=await onlineFragranceGuide('Гуччи синий','ru',data,recent('ru'),undefined,fetcher);
 a.match(wiki.text,/Blue Example/u);
 a.equal(new URL(calls.at(-1)!).searchParams.get('q'),'Gucci blue fragrance');
 a.equal(wiki.catalogOptions,undefined);
});

const brandy:Fragrance={...data[0],id:502,name:'Apple Brandy on the Rocks',brand:'Kilian (By Kilian)',
 notes:[{ru:'Бренди',de:'Brandy',stage:'HEART'}],families:[{ru:'Алкогольные',de:'Alkoholisch'}]};
const catalog=[...data,brandy];
const memory='Я не помню свой аромат я знаю что это был бренд Dolce & Gabbana синего цвета';
test('brand in a past memory must never fall through to the note бренди, even over another recommendation',async()=>{
 a.deepEqual(guideFragrance(memory,'ru',catalog).catalogOptions?.map(row=>row.id),[502]);
 const contexts=[
  undefined,recent('ru'),
  '@duft:{"stage":"styles","directions":["gourmand"],"limit":"5 ml"}',
  '@duft:{"stage":"name","target":"details","limit":"","indexMode":"catalog"}',
  '@duft:{"stage":"consult","limit":"","screen":"бренди","optionIds":[502]}',
  '@duft:{"stage":"direction","key":"odgvt01jmvt0009v000","limit":"","bottleLanguage":"ru"}',
 ];
 for(const previous of contexts){
  const {calls,fetcher}=harness();
  const answer=await onlineFragranceGuide(memory,'ru',catalog,previous,undefined,fetcher);
  a.equal(answer.bottleOptions?.length,3,previous);
  a.equal(answer.catalogOptions,undefined,previous);
  a.equal(answer.cards,undefined,previous);
  a.deepEqual(calls,['https://www.dolcegabbana.com/en-us/beauty/light-blue/']);
  a.ok(adaptBottlePicker(answer,'ru','photos').bottleOptions?.every(x=>!x.makerUrl&&!x.photoSource));
  if(previous?.includes('5 ml'))a.match(answer.followup??'',/"limit":"5 ml"/u);
 }
});

test('memory + house + bottle color works across languages, and not only for one house',async()=>{
 const last='@duft:{"stage":"styles","directions":["gourmand"],"limit":""}';
 for(const [phrase,ui,expected] of [
  ['Ich erinnere mich nicht an meinen Duft, ich weiss nur, die Marke war Dolce & Gabbana und der Flakon war blau','de','de'],
  ['I do not remember the fragrance name, I only know it was the brand Dolce & Gabbana in a blue bottle','de','en'],
 ] as const){
  const {fetcher}=harness();
  const answer=await onlineFragranceGuide(phrase,ui,catalog,last,undefined,fetcher);
  a.equal(answer.bottleLanguage,expected);
  a.equal(answer.bottleOptions?.length,3);
  a.equal(answer.catalogOptions,undefined);
 }
 const {fetcher,calls}=harness();
 const versace=await onlineFragranceGuide('Раньше пользовался, помню только бренд Versace и синий флакон','ru',catalog,last,undefined,fetcher);
 a.equal(versace.bottleOptions?.length,8);
 a.equal(calls.length,0);
 const gucci=await onlineFragranceGuide('Я не помню, как назывался аромат, но это был бренд Gucci в синем флаконе','ru',catalog,last,undefined,fetcher);
 a.match(gucci.text,/Gucci.*Blue Example.*форму флакона/u);
 a.equal(gucci.catalogOptions,undefined);
 a.equal(gucci.cards,undefined);
 const unknown=await onlineFragranceGuide('Не помню, это был аромат бренда Prada синего цвета','ru',catalog,last,undefined,fetcher);
 a.match(unknown.text,/Prada.*форму флакона/u);
 a.equal(unknown.catalogOptions,undefined);
 const splitBrand=await onlineFragranceGuide('Помню только, что он был синий','ru',catalog,
  '@duft:{"stage":"recent","limit":"","bottleBrand":"Dolce&Gabbana"}',undefined,fetcher);
 a.equal(splitBrand.bottleOptions?.length,3);
});

test('explicit store requests, order questions, or private details never trigger brand-color browsing',async()=>{
 const {calls,fetcher}=harness();
 for(const [q,lang] of [
  [memory+' Есть у вас в наличии?','ru'],
  ['У вас есть аромат Versace в синем флаконе?','ru'],
  ['Ich hatte einen blauen Versace-Flakon. Wie viel kostet er?','de'],
  ['I remember a blue Dolce & Gabbana bottle. Is it in stock?','de'],
  [memory+' Это мой заказ номер 12345','ru'],
 ] as const){
  const result=await onlineFragranceGuide(q,lang,catalog,recent(lang),undefined,fetcher);
  a.equal(result.bottleOptions,undefined,q);
 }
 a.equal(calls.length,0);
});

test('the find-aroma composer may wrap a remembered bottle in a notes prompt',async()=>{
 const {calls,fetcher}=harness();
 const answer=await onlineFragranceGuide('Какие ноты у '+memory,'ru',catalog,undefined,undefined,fetcher);
 a.equal(answer.bottleOptions?.length,3);
 a.equal(answer.cards,undefined);
 a.equal(answer.catalogOptions,undefined);
 a.equal(calls.length,1);
});

test('unknown memory brand + color asks for clarification instead of selling a note',async()=>{
 const {calls,fetcher}=harness();
 const q='Я не помню аромат. Это был бренд Zyrfovax в синем флаконе.';
 const answer=await onlineFragranceGuide(q,'ru',catalog,undefined,undefined,fetcher);
 a.match(answer.text,/название бренда пока не распознал/u);
 a.equal(answer.cards,undefined);
 a.equal(answer.catalogOptions,undefined);
 a.equal(calls.length,0);
});

test('visual picker discards unregistered photos and names without verified photos',async()=>{
 const {fetcher}=harness();
 const response=await onlineFragranceGuide('дольче габана голубой','ru',data,recent('ru'),undefined,fetcher);
 const visual=adaptBottlePicker(response,'ru','photos');
 a.equal(visual.bottleOptions?.length,2);
 a.ok(visual.bottleOptions?.every(x=>x.image?.startsWith('/assistant-bottle-photos/')&&!x.makerUrl));
 a.equal(JSON.parse(visual.followup!.slice(6)).variantKeys.length,2);
 a.match(visual.text,/Моего аромата нет/u);
 const noPhotos=adaptBottlePicker({...response,bottleOptions:[{key:'invalid',name:'Unverified',variant:'EDP',image:'https://example.org/no.jpg'}]},'ru','photos');
 a.equal(noPhotos.bottleOptions,undefined);
 a.equal(noPhotos.replyPrompt,true);
 a.match(noPhotos.text,/этикетке.*цвет крышки.*форму/u);
 a.match(noPhotos.followup??'',/Dolce&Gabbana/u);
});

test('original Italian Love can be selected in chat without adding notes or stock claims',async()=>{
 const {fetcher}=harness();
 const raw=await onlineFragranceGuide('дольче габана голубой','ru',data,recent('ru'),undefined,fetcher);
 const visual=adaptBottlePicker(raw,'ru','photos');
 const italian=visual.bottleOptions?.find(x=>x.name.endsWith('Italian Love Pour Homme'));
 a.ok(italian);
 const reply=await onlineFragranceGuide('@reference-bottle:'+italian.key,'ru',data,visual.followup,undefined,fetcher);
 a.match(reply.text,/Italian Love Pour Homme/u);
 a.equal(reply.cards,undefined);
 a.equal(reply.referenceSource,undefined);
});
