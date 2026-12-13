import test from 'node:test';
import assert from 'node:assert/strict';
import { parseAnswers, recommendFragrances as rec } from '../src/shared/lib/fragrance-quiz.ts';

const answer = { character:'clean', occasion:'daily', trail:'balanced', likes:['musk'] };
const item = (id, cents=750, kind='decant', ml=2, purchaseProductId=id) =>
  ({id,name:'Fixture '+id,brand:'Fixture',formats:[{kind,ml,cents,purchaseProductId}]});
const profile = (changes={}) => ({
  character:['clean'], occasions:['daily'], trail:'balanced', notes:['musk'], reviewedAbsent:['vanilla'], ...changes
});
const pool = new Map([
  [1,profile()], [2,profile({trail:'soft'})], [3,profile({discovery:true})], [4,profile({discovery:true})]
]);
const cards = [item(4,900,'bottle',100),item(3,875),item(2,525),item(1,650)];
test('four answers give three distinct, priced 2 ml recommendations with truthful roles', () => {
  const r = rec(answer,cards,pool);
  assert.deepEqual(r.picks.map(x => [x.id,x.role,x.ml]), [[1,'best',2],[2,'lighter',2],[3,'discovery',2]]);
  assert.equal(r.totalCents,2050);
  assert.ok(r.picks[1].reasons.includes('lighter'));
});
test('rejects malformed, oversized and unknown fields of interest', () => {
  for (const bad of [null, {}, {...answer, trail:'BEAST'}, {...answer, likes:'musk'},
    {...answer, avoids:['musk','rose','vanilla','tonka']}]) assert.equal(rec(bad,cards,pool).status,'invalid');
});
test('optional notes can be skipped; exclusions take priority over likes', () => {
  assert.equal(rec({...answer, likes:undefined},cards,pool).status,'ok');
  assert.deepEqual(parseAnswers({...answer, likes:['musk','musk'], avoids:['musk']}).likes,[]);
  assert.equal(rec({...answer, avoids:['musk']},cards,pool).status,'no-match');
});
test('a dark note profile or unknown exclusion never passes as verified absent', () => {
  const map=new Map([[1,profile()],[2,profile({reviewedAbsent:[]})],
    [3,profile({notes:['musk','vanilla']})]]);
  assert.deepEqual(rec({...answer, avoids:['vanilla']},cards,map).picks.map(x=>x.id),[1]);
});
test('never substitutes an unavailable, unpriced, unmatched SKU or the wrong volume', () => {
  for(const candidate of [item(1,0),item(1,750,'bottle',100),item(1,750,'decant',3),
    item(1,750,'decant',2,2),item(50)]) assert.equal(rec(answer,[candidate],pool).status,'no-match');
  assert.equal(rec({...answer, likes:[]},[item(1)],new Map([[1,profile({character:['woody']})]])).status,'no-match');
});
test('changing its character changes the first pick', () => {
  const catalog=[...cards,item(5)];
  const profiles=new Map([...pool,[5,profile({character:['warm'],notes:['vanilla']})]]);
  assert.equal(rec({...answer,character:'warm', likes:['vanilla']},catalog,profiles).picks[0].id,5);
});
test('never labels a matching trail as lighter', () => {
  const r=rec(answer,[item(1),item(2)],new Map([[1,profile()],[2,profile()]]));
  assert.deepEqual(r.picks.map(x=>x.role),['best','alternative']);
});
test('surprise accepts an occasion match without pretending a note match', () => {
  const r=rec({...answer,character:'surprise',likes:[]},cards,pool);
  assert.equal(r.status,'ok');
  assert.ok(!r.picks[0].reasons.includes('favorite-note'));
});
test('invalid aroma exclusions never leak through a third fallback', () => {
  const profileMap=new Map([[1,profile()],[2,profile({reviewedAbsent:[]})],[3,profile({notes:['vanilla','musk']})]]);
  assert.deepEqual(rec({...answer,avoids:['vanilla']},cards,profileMap).picks.map(p=>p.id),[1]);
});
test('unverified intensity is never presented as known', () => {
  const profileMap=new Map([[1,profile({trail:undefined})],[2,profile({trail:undefined})]]);
  assert.ok(rec(answer,[item(1),item(2)],profileMap).picks.every(p=>!p.reasons.includes('trail')&&p.role!=='lighter'));
});
