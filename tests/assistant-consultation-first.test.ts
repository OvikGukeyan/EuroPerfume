import {test} from 'node:test';
import {strict as a} from 'node:assert';
import {guideFragrance} from '../src/shared/lib/assistant-guided-selection';
import type {Fragrance,Label} from '../src/shared/lib/store-assistant';

const label=(ru:string,de:string):Label=>({ru,de});
const musk=label('Мускус','Moschus'),vanilla=label('Ваниль','Vanille'),rose=label('Роза','Rose'),cedar=label('Кедр','Zeder');
const make=(id:number,name:string,family:Label,notes:Label[],cents=1500,ml=5,stock=true):Fragrance=>({
 id,name,brand:'Fixture',concentration:'EAU_DE_PARFUM',perfumer:null,gender:'UNISEX',tags:[],families:[family],
 image:'/catalog/'+id+'.webp',notes:notes.map(note=>({...note,stage:'BASE'})),formats:[{kind:'decant',cents,ml,physicalStock:stock}],
});
const floral=label('Цветочные','Blumig'),wood=label('Древесные','Holzig'),citrus=label('Цитрусовые','Zitrisch');
const rows=[
 make(1,'White Musk Floral',floral,[musk,rose]),
 make(2,'Musk Woods',wood,[musk,cedar],1700),
 make(3,'Musk Vanilla',floral,[musk,vanilla],1200),
 make(4,'Other Musk Eau',citrus,[musk,cedar],1700,10),
 make(5,'Citrus Wood',citrus,[cedar],1100),
 make(6,'Musk Archive',wood,[musk,cedar],2200,5,false),
 make(7,'No Stock Mascot',floral,[musk,rose],2200,5,false),
];
for(const lang of ['ru','de'] as const){
 const ru=lang==='ru';
 const ask=(q:string,p?:string)=>guideFragrance(q,lang,rows,p);
 test(lang+': a musk request clarifies first, then offers only three clickable names',()=>{
  const question=ask(ru?'Есть ли мускус?':'Gibt es Moschus?');
  a.equal(question.cards,undefined);a.equal(question.catalogOptions,undefined);a.equal(question.replyPrompt,true);
  a.match(question.text,ru?/чистый.*тёплый/:/sauber.*warm/);
  const shortlist=ask(ru?'Чистый и лёгкий, без ванили':'Sauber und leicht, ohne Vanille',question.followup);
  a.equal(shortlist.cards,undefined);a.equal(shortlist.consultationChoices,true);
  a.equal(shortlist.catalogOptions?.length,3);
  a.ok(shortlist.catalogOptions?.every(o=>!('formats' in o)&&!('detail' in o)&&![3,5].includes(o.id)));
  const shown=ask('@catalog-item:'+shortlist.catalogOptions![0].id,shortlist.followup);
  a.ok(shown.cards?.[0].detail?.description);a.match(shown.cards?.[0].detail?.image??'',/^\/catalog\//);
  a.equal(shown.cards?.[0].detail?.priceOpen,undefined);
  const price=ask(ru?'Какая цена?':'Preis?',shown.followup);
  a.equal(price.cards?.[0].id,shown.cards?.[0].id);a.equal(price.cards?.[0].detail?.priceOpen,true);
  const refined=ask(ru?'С кедром, 5 мл и только в наличии':'Mit Zeder, 5 ml und sofort lieferbar',shown.followup);
  a.deepEqual(refined.catalogOptions?.map(c=>c.id),[2]);
 });
 test(lang+': forgotten perfume is fine; seek notes, occasion and intensity one at a time',()=>{
  const intro=ask(ru?'Хочу аромат':'Ich suche Parfum');
  const former=ask(intro.choices!.at(-1)!,intro.followup);
  const unknown=ask(ru?'Не помню':'Ich erinnere mich nicht',former.followup);
  a.equal(unknown.replyPrompt,true);a.match(unknown.text,ru?/Какой запах/:/Welche Duftnote/);
  const unsure=ask(ru?'Не знаю':'Weiß ich nicht',unknown.followup);
  a.equal(unsure.replyPrompt,true);a.match(unsure.text,ru?/на каждый день, на вечер/:/Alltag, den Abend/);
  const use=ask(ru?'На каждый день':'Für den Alltag',unsure.followup);
  a.equal(use.replyPrompt,true);a.match(use.text,ru?/лёгкий.*заметный/:/dezent.*auffallen/);
  const varied=ask(ru?'Покажи разные':'Zeig verschiedene',use.followup);
  a.equal(varied.consultationChoices,true);a.equal(varied.cards,undefined);
  a.equal(varied.catalogOptions?.length,3);
 });
 test(lang+': intentional exact catalog lookups still show actual detail directly',()=>{
  const item=ask(ru?'Расскажи о White Musk Floral':'Welche Noten hat White Musk Floral?');
  a.equal(item.cards?.[0].id,1);a.ok(item.cards?.[0].detail);
  a.equal(item.consultationChoices,undefined);
 });
}

test('a shopper asking for musk gets a narrow question and controls any white-musk fallback',()=>{
 const first=guideFragrance('хочу мускусный аромат','ru',rows);
 a.match(first.text,/Мускус хочется/u);
 const exact=guideFragrance('чистый белый мускус','ru',rows,first.followup);
 a.match(exact.text,/белый мускус/u);
 a.equal(exact.catalogOptions,undefined);
 const broad=guideFragrance('да','ru',rows,exact.followup);
 a.ok(broad.catalogOptions?.length);
 a.match(broad.text,/не подтверждён/u);
});
