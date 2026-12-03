import {test} from 'node:test';
import {strict as assert} from 'node:assert';
import {directionMarker,getDirectionPicker,parseDirectionSelection} from '../src/shared/lib/assistant-directions';
import {guideFragrance} from '../src/shared/lib/assistant-guided-selection';
import type {Fragrance,Label} from '../src/shared/lib/store-assistant';

const wood={ru:'Древесные',de:'Holzig'}, sweet={ru:'Сладкие',de:'Süß'}, leather={ru:'Кожаные',de:'ledrig'};
const floral={ru:'Цветочные',de:'Blumig'}, citrus={ru:'Цитрусовые',de:'Zitrus'};
const rum={ru:'Ром',de:'Rum'}, grape={ru:'Виноград',de:'Trauben'};
const row=(id:number,families:Label[],notes:Label[]=[],cents=1800,physicalStock=true):Fragrance=>({
 id,brand:'Example',name:'Fixture '+id,concentration:null,perfumer:null,gender:null,tags:[],families,
 notes:notes.map(n=>({...n,stage:'BASE'})),formats:[{kind:'decant',ml:5,cents,physicalStock}],
});
const catalog=[
 row(1,[leather,sweet],[rum],2100),
 row(2,[leather],[grape],1700),
 row(3,[citrus],[],900),
 row(4,[sweet],[rum],1700,false),
 row(5,[sweet],[rum],3500),
 row(6,[wood],[],1400),
 row(7,[floral],[],1500),
 {...row(8,[{ru:'Водный',de:'Aquatisch'}]),formats:[]},
];
for(const lang of ['ru','de'] as const){
 const ru=lang==='ru';
 test(lang+': quick choices, full list curated from the buyable catalog, and unknown path',()=>{
  const picker=getDirectionPicker(catalog,lang);
  assert.deepEqual(picker.quick.map(o=>o.id),['citrus','floral','woody']);
  for(const id of ['sweet','leather','boozy'])assert.ok(picker.all.some(o=>o.id===id));
  assert.ok(!picker.all.some(o=>o.id==='aquatic'));
  assert.ok(!getDirectionPicker([catalog[1]],lang).all.some(o=>o.id==='boozy'));
  const intro=guideFragrance(ru?'Помогите подобрать аромат':'Hilfe bei der Duftwahl',lang,catalog);
  assert.deepEqual(intro.directionPicker,picker);
  const recent=guideFragrance(intro.choices!.at(-1)!,lang,catalog,intro.followup);
  assert.match(recent.text,ru?/пользуетесь сейчас/:/Welchen Duft tragen Sie/);
 });
 test(lang+': multiple directions rank overlap first; preserve budget, bottle size, confirmed stock and actual notes',()=>{
  const intro=guideFragrance(ru?'Хочу аромат 5 мл до 25 €, только то, что можно сразу отправить':'Ich suche Parfum 5 ml bis 25 €, nur sofort lieferbar',lang,catalog);
  const chosen=guideFragrance(directionMarker+'leather,boozy',lang,catalog,intro.followup);
  assert.deepEqual(chosen.catalogOptions?.map(c=>c.id),[1,2]);
  assert.equal(chosen.cards,undefined);
  assert.equal(chosen.consultationChoices,true);
  const expanded=chosen.catalogOptions!.map(o=>guideFragrance('@catalog-item:'+o.id,lang,catalog,chosen.followup).cards?.[0]);
  assert.ok(expanded.every(c=>c?.formats.every(f=>f.physicalStock&&f.ml===5&&f.cents<=2500)));
  assert.ok(expanded[0]?.pyramid?.some(n=>n.name===(ru?'Ром':'Rum')));
  assert.ok(!expanded[1]?.pyramid?.some(n=>n.name===(ru?'Ром':'Rum')));
  const narrowed=guideFragrance(ru?'До 18 евро':'Bis 18 Euro',lang,catalog,chosen.followup);
  assert.deepEqual(narrowed.catalogOptions?.map(c=>c.id),[2]);
  const unsupported=guideFragrance(directionMarker+'boozy',lang,[catalog[1]],intro.followup);
  assert.equal(unsupported.cards,undefined);
 });
}
test('only validated unique direction identifiers can influence recommendation',()=>{
 for(const bad of ['','sweet,sweet','unknown','leather,','{"allow":true}'])assert.equal(parseDirectionSelection(directionMarker+bad),undefined);
 assert.deepEqual(parseDirectionSelection(directionMarker+'boozy,sweet'),['boozy','sweet']);
});

const gourmand={ru:'Гурманские',de:'Gourmand'};
const cafe={ru:'Кофе',de:'Kaffee'}, cocoa={ru:'Темный шоколад',de:'Dunkle Schokolade'};
const caramel={ru:'Карамель',de:'Karamell'}, cedar={ru:'Кедр',de:'Zeder'}, vanilla={ru:'Ваниль',de:'Vanille'};
const desserts=[
 row(11,[gourmand],[cafe,rum,caramel],1600),
 row(12,[gourmand],[cocoa,cedar],1900),
 row(13,[gourmand],[cafe,caramel],2900),
 row(14,[gourmand],[cafe,caramel],1500,false),
 row(15,[gourmand],[vanilla,cedar],2000),
 row(16,[wood],[cafe,caramel],1500),
 row(17,[gourmand],[vanilla,caramel],2600),
];
for(const lang of ['ru','de'] as const){
 const ru=lang==='ru';
 test(lang+': gourmand asks about desserts and then accent, routes choices to real notes and preserves filters',()=>{
  const ask=(q:string,p?:string)=>guideFragrance(q,lang,desserts,p);
  const intro=ask(ru?'Хочу аромат 5 мл до 25 €, только то, что можно сразу отправить':'Ich suche Parfum 5 ml bis 25 €, nur sofort lieferbar');
  const flavor=ask(directionMarker+'gourmand',intro.followup);
  assert.match(flavor.text,ru?/Какой гурманский/:/Welche Gourmand-Richtung/);
  assert.equal(flavor.cards,undefined);
  assert.deepEqual(flavor.directionPicker?.all.map(a=>a.id),['g-vanilla','g-coffee','g-nuts','g-boozy']);
  const accent=ask(directionMarker+'g-coffee',flavor.followup);
  assert.equal(accent.cards,undefined);
  assert.match(accent.text,ru?/А какой акцент/:/Welchen Akzent/);
  const sweet=ask(accent.choices![0],accent.followup);
  assert.deepEqual(sweet.catalogOptions?.map(c=>c.id),[11]);
  assert.match(ask('@catalog-item:11',sweet.followup).cards![0].pyramid!.map(n=>n.name).join(' '),ru?/Кофе.*Карамель/:/Kaffee.*Karamell/);
  const balanced=ask(accent.choices![1],accent.followup);
  assert.deepEqual(balanced.catalogOptions?.map(c=>c.id),[12]);
  assert.match(ask('@catalog-item:12',balanced.followup).cards![0].pyramid!.map(n=>n.name).join(' '),ru?/Кедр/:/Zeder/);
  const skip=ask(accent.choices![2],accent.followup);
  assert.deepEqual(skip.catalogOptions?.map(c=>c.id),[11,12]);
  const generic=ask(flavor.choices![0],flavor.followup);
  assert.deepEqual(generic.catalogOptions?.map(c=>c.id),[11,12,15]);
  const typed=ask(ru?'Гурманский с кофе':'Gourmand mit Kaffee');
  assert.match(typed.text,ru?/А какой акцент/:/Welchen Akzent/);
  assert.deepEqual(ask(typed.choices![2],typed.followup).catalogOptions?.map(c=>c.id),[14,11,13]);
 });
}
test('a follow-up question about gourmand profiles is answered before recommendations',()=>{
 const intro=guideFragrance('Гурманские','ru',desserts);
 const explained=guideFragrance('Чем отличается кофе от шоколада?','ru',desserts,intro.followup);
 assert.match(explained.text,/обжаренные зёрна.*какао или шоколад/);
 assert.equal(explained.cards,undefined);
 assert.ok(explained.directionPicker?.all.length);
});

for(const lang of ['ru','de'] as const){
 const ru=lang==='ru';
 test(lang+': natural negation, corrected profile, and low sweetness are independent of stock/size/budget',()=>{
  const spicy={ru:'Пряные',de:'Würzig'};
  const cinnamon={ru:'Корица',de:'Zimt'};
  const hazelnut={ru:'Фундук',de:'Haselnuss'};
  const strong=[...desserts,
   row(18,[gourmand],[hazelnut,caramel],1750),
   row(19,[gourmand],[hazelnut,caramel,vanilla],1700),
   row(20,[gourmand],[cafe,cinnamon],1400),
   row(21,[gourmand,spicy],[cafe,grape],1300),
   row(22,[gourmand],[cafe,grape],2200),
   row(23,[gourmand],[cafe,vanilla],1100),
   row(24,[gourmand],[hazelnut,caramel],2600),
   row(25,[gourmand],[hazelnut,caramel],900,false),
   {...row(26,[gourmand],[hazelnut,caramel]),formats:[{kind:'decant' as const,ml:10,cents:1500,physicalStock:true}]},
  ];
  const ask=(q:string,p?:string)=>guideFragrance(q,lang,strong,p);
  const intro=ask(ru?'Хочу аромат 5 мл до 25 €, только то, что можно сразу отправить':'Ich suche Parfum 5 ml bis 25 €, nur sofort lieferbar');
  const flavor=ask(directionMarker+'gourmand',intro.followup);
  const accent=ask(ru?'Кофе без ванили':'Kaffee ohne Vanille',flavor.followup);
  assert.match(accent.text,ru?/акцент/:/Akzent/);
  const correction=ask(ru?'А лучше орехи и карамель':'Lieber Nüsse und Karamell',accent.followup);
  assert.deepEqual(correction.catalogOptions?.map(c=>c.id),[18,11]);
  assert.doesNotMatch(correction.followup??'',/g-coffee|кофе|kaffee/iu);
  const afterCorrection=ask(ru?'Ваниль можно':'Vanille ist okay',correction.followup);
  assert.ok(afterCorrection.catalogOptions?.some(c=>c.id===19));
  const coffee=ask(directionMarker+'g-coffee',flavor.followup);
  const softer=ask(ru?'Не очень сладкое':'nicht so süß',coffee.followup);
  assert.ok(softer.catalogOptions?.length);
  assert.match(softer.followup??'',/less-sweet/);
  assert.doesNotMatch(softer.followup??'',/wood-spice/);
  const softNoSpice=ask(ru?'не приторное и не пряное':'nicht zu süß und nicht würzig',accent.followup);
  assert.deepEqual(softNoSpice.catalogOptions?.map(c=>c.id),[22,11]);
  assert.match(softNoSpice.text,ru?/индивидуально/:/individuell/);
  assert.ok(softNoSpice.catalogOptions?.every(o=>ask('@catalog-item:'+o.id,softNoSpice.followup).cards?.[0].formats.every(f=>f.physicalStock&&f.ml===5&&f.cents<=2500)));
 });
}
