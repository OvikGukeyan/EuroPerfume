import {test} from 'node:test';
import {strict as assert} from 'node:assert';
import {guideFragrance} from '../src/shared/lib/assistant-guided-selection';
import type {Fragrance,Label} from '../src/shared/lib/store-assistant';

const leather={ru:'Кожаные',de:'Ledrig'}, floral={ru:'Цветочные',de:'Blumig'}, woody={ru:'Древесные',de:'Holzig'};
const suede={ru:'Замша',de:'Wildleder'}, cedar={ru:'Кедр',de:'Zeder'}, vanilla={ru:'Ваниль',de:'Vanille'};
const product=(id:number,families:Label[],notes:Label[],cents=1600,stock=true,ml=5):Fragrance=>({
 id,name:'Fixture Leather '+id,brand:'Fixture',perfumer:null,concentration:null,tags:[],gender:null,families,
 notes:notes.map(n=>({...n,stage:'BASE'})),formats:[{kind:'decant',cents,ml,physicalStock:stock}],
});
const catalog=[
 product(1,[leather],[suede,cedar]),
 product(2,[leather],[suede,vanilla],1500),
 product(3,[leather],[cedar],1900,false),
 product(4,[leather],[cedar],1600,true,10),
 product(5,[leather],[cedar],2700),
 product(6,[woody],[cedar]),
 product(7,[floral],[vanilla]),
];
for(const lang of ['ru','de'] as const){
 const ru=lang==='ru';
 test(lang+': open former-fragrance question can receive a restart, late skin cue and repeat without another name prompt',()=>{
  const ask=(q:string,p?:string)=>guideFragrance(q,lang,catalog,p);
  const first=ask(ru?'Хочу аромат, 5 мл до 25 евро, без ванили, только то что можно сразу отправить':'Ich suche Parfum, 5 ml bis 25 €, ohne Vanille, nur sofort lieferbar');
  assert.ok(first.directionPicker);assert.equal(first.replyPrompt,undefined);
  const open=ask(first.choices!.at(-1)!,first.followup);
  assert.ok(open.replyPrompt);
  assert.match(open.text,ru?/Каким ароматом/:/Welchen Duft/);
  const again=ask(ru?'Помогите подобрать аромат':'Hilfe bei der Duftwahl',open.followup);
  assert.ok(again.directionPicker);
  assert.doesNotMatch(again.text,ru?/определить этот аромат/:/kann ich nicht sicher zuordnen/);
  const clue=ask(ru?'я не помню название ,вроде кожаное':'Ich weiß den Namen nicht mehr, es roch nach Leder',again.followup);
  assert.match(clue.text,ru?/Название не обязательно.*Кожаный/:/Der Name ist nicht nötig.*Ledrig/);
  assert.deepEqual(clue.catalogOptions?.map(c=>c.id),[1]);
  assert.ok(clue.catalogOptions?.every(o=>ask('@catalog-item:'+o.id,clue.followup).cards?.[0].formats.every(f=>f.cents<=2500&&f.ml===5&&f.physicalStock)));
  const repeated=ask(ru?'кожа нравилась':'Leder gefiel mir',clue.followup);
  assert.doesNotMatch(repeated.text,ru?/название|определить этот аромат/u:/name|zuordnen/i);
  assert.deepEqual(repeated.catalogOptions?.map(c=>c.id),[1]);
  assert.notEqual(repeated.text,clue.text);
 });
 test(lang+': two unrecognized names lead to an alternate next step; a clue remains usable',()=>{
  const ask=(q:string,p?:string)=>guideFragrance(q,lang,catalog,p);
  const start=ask(ru?'Помогите подобрать аромат':'Hilfe bei der Duftwahl');
  const open=ask(start.choices!.at(-1)!,start.followup);
  const one=ask('Unknown Perfume ABC',open.followup);
  const two=ask('Unknown Perfume XYZ',one.followup);
  assert.ok(one.replyPrompt);assert.ok(two.directionPicker);
  assert.doesNotMatch(two.text,ru?/Не удалось надёжно/:/nicht sicher zuordnen/);
  const clue=ask(ru?'пахло кожей':'hat nach Leder gerochen',two.followup);
  assert.ok(clue.catalogOptions?.length);
  assert.ok(clue.catalogOptions?.every(o=>ask('@catalog-item:'+o.id,clue.followup).cards?.[0].group?.includes(ru?'Кожаные':'Ledrig')));
 });
}
