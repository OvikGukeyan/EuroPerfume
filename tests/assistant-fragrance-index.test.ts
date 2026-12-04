import {test} from 'node:test';
import {strict as assert} from 'node:assert';
import {onlineFragranceGuide} from '../src/shared/server-lib/assistant-online-references';
import {indexClue,lookupIndexTitles,lookupOnlyHouse} from '../src/shared/server-lib/assistant-fragrance-index';

const recent='@duft:{"stage":"recent","limit":""}';
const lookup='@duft:{"stage":"name","target":"details","limit":""}';
const offline:typeof fetch=async()=>{throw new Error('Public query text must not be sent to a third party');};
const ask=(q:string,l:'ru'|'de'='ru',previous?:string)=>onlineFragranceGuide(q,l,[],previous,undefined,offline);
test('house alone does not fall through to an ask for the brand',async()=>{
 for(const [q,lang] of [['килиан','ru'],['Киллиан','ru'],['Kilian','de'],['Ich trug früher Kilian','de'],['I used to wear Kilian','ru']] as const){
  const answer=await ask(q,lang,recent);
  assert.match(answer.text,/Kilian Paris/);
  assert.ok(answer.choices?.some(x=>x.startsWith("Angels' Share")),q);
  assert.ok(!answer.cards?.length);
  assert.match(answer.text,/Scento/);
 }
 assert.deepEqual(lookupOnlyHouse('каяли',[]),['Kayali']);
 assert.deepEqual(lookupOnlyHouse('киллиан',[]),['Kilian Paris']);
 const answer=await ask('Килиан','ru',lookup);
 const paged=await ask('Ещё ароматы этого бренда','ru',answer.followup);
 assert.ok(paged.choices?.every(c=>c==='Ещё ароматы этого бренда'||!answer.choices?.includes(c)));
});
test('fragrance alone works in Cyrillic, German phrasing, English and common typos',async()=>{
 for(const [q,lang] of [['энджелс шер','ru'],['Доля ангелов','ru'],['Angels Share','de'],['Ich hatte früher Angels Share','de'],['I used to wear Angels Share','ru'],['Angels Shrae','ru']] as const){
  const answer=await ask(q,lang,recent);
  assert.match(JSON.stringify(answer),/Angels' Share/,q);
  assert.match(JSON.stringify(answer),/Kilian Paris/,q);
  assert.equal(answer.cards,undefined);
 }
 assert.ok(lookupIndexTitles(indexClue('ваниль 28')).some(x=>x.brand==='Kayali'));
 assert.ok(lookupIndexTitles(indexClue('Ваниль 82')).every(x=>!x.name.includes('28')));
});
test('picking a brand result and a fragrance does not invent a stock or note claim',async()=>{
 const brand=await ask('килиан','ru',recent);
 const label=brand.choices?.find(x=>x.startsWith("Angels' Share"));
 assert.ok(label);
 const result=await ask(label,'ru',brand.followup);
 assert.equal(result.cards,undefined);
 assert.match(result.text,/Kilian Paris Angels' Share.*Что вам в нём нравилось/);
 const plain=await ask('I used to wear Amouage','ru',recent);
 assert.match(plain.text,/Amouage is the house/);
 assert.ok(plain.choices?.length);
});
test('do not turn a preference, sensitive text, or negation into a guessed title',async()=>{
 for(const q of ['не помню','ваниль','frisch','не хочу кожу','килиан name@example.com','мой заказ Kilian']) {
  const x=await ask(q,'ru',recent);
  assert.equal(x.referenceSource,undefined,q);
 }
});
test('spoken hesitation around a standalone brand or title leaves the name intact',async()=>{
 for(const [q,expect] of [
  ['Амуаж',/Amouage/],
  ['я не знаю ну допустим я пользовался вроде бы Амуаж точно не знаю',/Amouage/],
  ['я не знаю я раньше пользовалась как бы доля ангелов точно не помню',/Angels' Share/],
  ['мэйсон кривелли',/Maison Crivelli/],
  ['Инитио',/Initio/],
 ] as const){
  const ans=await ask(q,'ru',recent);
  assert.match(JSON.stringify(ans),expect,q);
 }
});
