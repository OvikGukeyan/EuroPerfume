import {test} from 'node:test';
import {strict as a} from 'node:assert';
import {existsSync} from 'node:fs';
import {guideFragrance} from '../src/shared/lib/assistant-guided-selection';
import {bottleLookup} from '../src/shared/lib/assistant-bottle-reference';
import type {Fragrance, Language} from '../src/shared/lib/store-assistant';

const decant=(id:number,ru:string,de:string,ml=5,cents=900,stock=true):Fragrance=>({
 id,name:'Fixture '+id,brand:'Fixture atelier',perfumer:null,concentration:null,tags:[],gender:null,
 notes:[{ru,de,stage:'TOP'}],families:[],formats:[{kind:'decant',ml,cents,physicalStock:stock}],
});
const data=[decant(1,'Мята','Minze'),decant(2,'Мята','Minze',5,2900),
 decant(3,'Мята','Minze',10),decant(4,'Мята','Minze',5,900,false),decant(5,'Кожа','Leder')];
const start=(l:Language)=>guideFragrance(l==='ru'?'Хочу аромат 5 мл до 15 евро, только то, что можно сразу отправить':'Ich suche ein Parfum 5 ml bis 15 €, nur sofort lieferbar',l,data);
for(const [query,l,want] of [
 ['версачи синий','ru','ru'],
 ['Я не помню название, раньше пользовался Versace в синем флаконе','ru','ru'],
 ['versace sini','ru','ru'],
 ['Ich hatte früher einen dunkelblauen Flakon von Versace','de','de'],
 ['blue Versace bottle','de','en'],
] as const){
 test(query+' offers verified picture choices and keeps shop constraints on selection',()=>{
  const intro=start(l);
  const recent=guideFragrance(l==='ru'?'Пока не знаю':'Weiß ich noch nicht',l,data,intro.followup);
  const visual=guideFragrance(query,l,data,recent.followup);
  a.equal(visual.bottleLanguage,want);
  a.equal(visual.bottleOptions?.length,8);
  a.equal(visual.cards,undefined);a.equal(visual.catalogOptions,undefined);a.equal(visual.referenceSource,undefined);
  a.equal(visual.bottleOptions!.filter(op=>op.image).length,2);
  a.ok(visual.bottleOptions!.filter(op=>op.image).every(op=>existsSync('public'+op.image)&&op.image?.endsWith('.webp')));
  a.ok(visual.bottleOptions!.every(op=>op.makerUrl?.startsWith('https://www.versace.com/')));
  const eros=visual.bottleOptions!.find(r=>r.name==='Versace Eros'&&r.variant==='Eau de Toilette')!;
  const selected=guideFragrance('@reference-bottle:'+eros.key,l,data,visual.followup);
  a.match(selected.text,/Versace Eros/u);
  a.equal(selected.catalogOptions,undefined);
  a.equal(selected.replyPrompt,true);
  const rec=guideFragrance(selected.choices![0],l,data,selected.followup);
  a.deepEqual(rec.catalogOptions?.map(x=>x.id),[1]);
  a.equal(selected.cards,undefined);
  a.equal(selected.referenceSource,undefined);
 });
}
test('brand in one turn and color in the next; none does not invent an identification',()=>{
 const intro=start('ru');
 const recent=guideFragrance('Пока не знаю','ru',data,intro.followup);
 const brand=guideFragrance('Был Версаче','ru',data,recent.followup);
 a.match(brand.text,/Какого цвета/u);
 const visual=guideFragrance('Синего цвета','ru',data,brand.followup);
 a.ok(visual.bottleOptions?.length);
 const none=guideFragrance('@reference-bottle:none','ru',data,visual.followup);
 a.match(none.text,/форма|форму/u);a.equal(none.catalogOptions,undefined);
 a.equal(guideFragrance('@reference-bottle:e1','ru',data,visual.followup).catalogOptions,undefined);
 a.equal(guideFragrance('@reference-bottle:e13','ru',data).catalogOptions,undefined);
});
test('other indexed brands work; stock queries and explicitly named references stay separate',()=>{
 a.equal(bottleLookup('синий Шанель','ru')?.options.length,4);
 a.equal(bottleLookup('black Dior bottle','de')?.options.length,3);
 a.equal(bottleLookup('Versace Dylan Blue','ru'),undefined);
 a.equal(bottleLookup('Versace blau EDT','de')?.options.length,5);
 for(const q of ['У вас есть синий Версаче?','Do you have Versace blue in stock?','Habt ihr Versace blau?']){
  a.equal(guideFragrance(q,'ru',data).bottleOptions,undefined);
 }
 const red=guideFragrance('Versace красный','ru',data);
 a.equal(red.bottleOptions,undefined);a.match(red.text,/Запомнил: Versace/);
});
test('a hesitant free-spoken brand and colloquial color still offer genuine references and a none path',()=>{
 const prior='@duft:{"stage":"recent","limit":""}';
 for(const phrase of ['Я не знаю, ну допустим я пользовался вроде бы, как бы Versace, вроде синя или вроде голубой. Точно не знаю.', 'раньше пользовался Версаче, вроде синя, точно не знаю']){
  const visual=guideFragrance(phrase,'ru',data,prior);
  a.equal(visual.bottleOptions?.length,8);
  a.ok(visual.bottleOptions?.every(o=>o.image||o.makerUrl));
  const declined=guideFragrance('моего аромата на фото нет','ru',data,visual.followup);
  a.match(declined.text,/часть названия, форму флакона или слово/u);
  a.equal(declined.replyPrompt,true);
  a.equal(declined.bottleOptions,undefined);
 }
});

test('verified Sauvage and Bleu de Chanel photographs are used on their pictured editions only',()=>{
 for(const [query,file] of [['синий Шанель','bleu-de-chanel-edp.webp'],['black Dior bottle','dior-sauvage-edp.webp']]){
  const choices=bottleLookup(query,'de')?.options;
  a.ok(choices?.length);
  a.deepEqual(choices.filter(x=>x.image).map(x=>[x.variant,x.image]),[['Eau de Parfum','/assistant-bottle-photos/'+file]]);
  a.ok(existsSync('public/assistant-bottle-photos/'+file));
 }
});
