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
  assert.deepEqual(chosen.cards?.map(c=>c.id),[1,2]);
  assert.ok(chosen.cards?.every(c=>c.formats.every(f=>f.physicalStock&&f.ml===5&&f.cents<=2500)));
  assert.match(chosen.cards![0].matches.join(' '),ru?/Ром/:/Rum/);
  assert.ok(!chosen.cards![1].matches.some(m=>/ром|rum|alkohol|алкогол/i.test(m)));
  const narrowed=guideFragrance(ru?'До 18 евро':'Bis 18 Euro',lang,catalog,chosen.followup);
  assert.deepEqual(narrowed.cards?.map(c=>c.id),[2]);
  const unsupported=guideFragrance(directionMarker+'boozy',lang,[catalog[1]],intro.followup);
  assert.equal(unsupported.cards,undefined);
 });
}
test('only validated unique direction identifiers can influence recommendation',()=>{
 for(const bad of ['','sweet,sweet','unknown','leather,','{"allow":true}'])assert.equal(parseDirectionSelection(directionMarker+bad),undefined);
 assert.deepEqual(parseDirectionSelection(directionMarker+'boozy,sweet'),['boozy','sweet']);
});
