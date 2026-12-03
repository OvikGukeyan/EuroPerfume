import {test} from 'node:test';
import {strict as a} from 'node:assert';
import {guideFragrance} from '../src/shared/lib/assistant-guided-selection';
import type {Fragrance,Label} from '../src/shared/lib/store-assistant';

const wood={ru:'Древесные',de:'Holzig'}, floral={ru:'Цветочные',de:'Blumig'}, cedar={ru:'Кедр',de:'Zeder'}, rose={ru:'Роза',de:'Rose'};
const row=(id:number,name:string,brand:string,family:Label,note:Label,ml=5,cents=1500):Fragrance=>({
 id,name,brand,concentration:'EAU_DE_PARFUM',perfumer:null,gender:'UNISEX',tags:[],notes:[{...note,stage:'BASE'}],families:[family],
 formats:[{kind:'decant',ml,cents,physicalStock:true}],
});
const catalog=[
 row(1,'Fleur Narcotique','Ex Nihilo',floral,rose),
 row(2,'Solid Tree','Fixture Wood',wood,cedar),
 row(3,'Rose Drop','Fixture Floral',floral,rose,10),
 row(4,'Other Cedar','Fixture Wood',wood,cedar,5,2800),
];

for(const lang of ['ru','de'] as const){
 const ru=lang==='ru';
 const ask=(q:string,p?:string)=>guideFragrance(q,lang,catalog,p);
 test(lang+': dictated fillers give different open steering questions, then recognize notes intent and imperfect name',()=>{
  const first=ask(ru?'Ну, в общем, это, как сказать':'Also, naja, so');
  a.equal(first.replyPrompt,true);a.equal(first.support,undefined);a.equal(first.cards,undefined);
  a.match(first.text,ru?/подобрать аромат.*конкретный аромат/:/einen Duft finden.*bestimmten Duft/);
  const second=ask(ru?'ну вот':'hm ja',first.followup);
  a.equal(second.replyPrompt,true);a.notEqual(second.text,first.text);
  const third=ask(ru?'Ноты':'Noten',second.followup);
  a.equal(third.replyPrompt,true);a.match(third.text,ru?/часть названия или бренд/:/Teil des Namens oder die Marke/);
  const answer=ask(ru?'ну флер наркотик':'äh Fluer Narcotic',third.followup);
  a.deepEqual(answer.cards?.map(c=>c.id),[1]);
  a.ok(answer.cards?.[0].pyramid?.length);
 });
 test(lang+': no unrelated substitutes for unknown named perfume, but use an actual note in the next turns',()=>{
  const unknown=ask(ru?'Какие ноты у Qzzywv Fbzzss?':'Welche Noten hat Qzzywv Fbzzss?');
  a.equal(unknown.replyPrompt,true);a.equal(unknown.cards,undefined);
  const brand=ask('Fixture Wood',unknown.followup);
  a.equal(brand.cards,undefined);a.notEqual(brand.text,unknown.text);
  const clues=ask(ru?'пахло кедром':'roch nach Zeder',brand.followup);
  a.deepEqual(clues.catalogOptions?.map(c=>c.id),[2,4]);
 });
 test(lang+': spoken sizes and budgets remain explicit and limit catalog formats',()=>{
  const first=ask(ru?'Хочу аромат на работу, пять миллилитров до двадцати евро':'Ich suche einen Duft fürs Büro, fünf Milliliter bis zwanzig Euro');
  a.ok(first.directionPicker);a.match(first.followup!,/5 ml bis 20 €/);
  const selected=ask(ru?'кедр':'Zeder',first.followup);
  a.deepEqual(selected.catalogOptions?.map(c=>c.id),[2]);
 });
}

test('RU and DE: a bare order clarification is not treated as a perfume recommendation',()=>{
 for (const [lang,unclear,order,status] of [['ru','Ну вот там вопрос','Заказ','Статус'],['de','Also naja hm','Bestellung','Status']] as const){
  const first=guideFragrance(unclear,lang,catalog);
  const next=guideFragrance(order,lang,catalog,first.followup);
  a.equal(next.replyPrompt,true);a.notEqual(next.text,first.text);
  const result=guideFragrance(status,lang,catalog,next.followup);
  a.equal(result.link,'profile');a.equal(result.cards,undefined);
 }
});
