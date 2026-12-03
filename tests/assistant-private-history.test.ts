import {test} from 'node:test';
import {strict as a} from 'node:assert';
import {assistantHistoryWriteSchema, mergeHistorySnapshot, sanitizeHistory} from '../src/shared/lib/assistant-private-history';
import type {Conversation} from '../src/shared/lib/assistant-conversation';

const distinct=(n:number)=>`a1234800-1c35-4f4d-8158-${String(n).padStart(12,'0')}`;
const fixture:Conversation={id:distinct(1),date:1,query:'@duft:{"stage":"recent"}',entries:[
  {id:distinct(2),user:'Флёр Наркотик 5 мл. Мой адрес: Secret Straße 1'},
  {id:distinct(3),answer:{text:'Не указывайте email demo@example.com или номер #12345. Позвоните +49 1234 56789.',link:'https://example.net',choices:['Чат с командой'],replyPrompt:true}},
]};

test('private history schema drops rich controls and masks sensitive contact markers',()=>{
  const parsed=assistantHistoryWriteSchema.parse({conversation:fixture});
  const saved=sanitizeHistory(parsed.conversation);
  a.deepEqual(saved.entries[0],{id:distinct(2),user:'Флёр Наркотик 5 мл. Мой адрес: […]'});
  a.deepEqual(saved.entries[1],{id:distinct(3),answer:{text:'Не указывайте email […] или номер #[…]. Позвоните […].',replyPrompt:true}});
  a.equal(saved.query,fixture.query);
  a.equal(sanitizeHistory({...parsed.conversation,query:'Моя почта hello@example.com'}).query,'');
});

test('rejects user-supplied owner or overlong history',()=>{
  a.equal(assistantHistoryWriteSchema.safeParse({ownerId:1,conversation:fixture}).success,false);
  a.equal(assistantHistoryWriteSchema.safeParse({conversation:{...fixture,ownerId:1}}).success,false);
  a.equal(assistantHistoryWriteSchema.safeParse({conversation:{...fixture,id:'bad'}}).success,false);
  a.equal(assistantHistoryWriteSchema.safeParse({conversation:{...fixture,entries:Array(31).fill(fixture.entries[0])}}).success,false);
});

test('late duplicate snapshots cannot rewind server time, recent messages or context',()=>{
  const initial=mergeHistorySnapshot(undefined,fixture,10);
  const added={...fixture,query:'полезный контекст',entries:[...fixture.entries,{id:distinct(4),user:'Я имею в виду 10 мл'}]};
  const latest=mergeHistorySnapshot(initial,added,20);
  a.equal(latest.date,20);
  a.equal(latest.entries.length,3);
  a.equal(mergeHistorySnapshot(latest,fixture,30),latest);
  const divergent={...fixture,query:'новая редакция',entries:[...fixture.entries,{id:distinct(5),user:'А есть 15 мл?'}]};
  const merged=mergeHistorySnapshot(latest,divergent,40);
  a.deepEqual(merged.entries.map(e=>e.id),[2,3,4,5].map(distinct));
  a.equal(merged.query,'новая редакция');
});

test('merger preserves most recent messages within database snapshot size',()=>{
  const messages=Array.from({length:30},(_,i)=>({id:distinct(i),answer:{text:'а'.repeat(2500)}}));
  const result=mergeHistorySnapshot(undefined,{...fixture,entries:messages},100);
  a.equal(result.entries.at(-1)?.id,distinct(29));
  a.ok(result.entries.length<30);
  a.ok(new TextEncoder().encode(JSON.stringify(result)).byteLength<98_304);
});

test('a late pre-trim snapshot cannot resurrect messages outside the latest window',()=>{
  const entries=Array.from({length:34},(_,i)=>({id:distinct(i),user:`Сообщение ${i}`}));
  const current={...fixture,date:40,query:'актуальный контекст',entries:entries.slice(4)};
  const stale={...fixture,date:10,query:'старый контекст',entries:entries.slice(0,30)};
  a.equal(mergeHistorySnapshot(current,stale,50),current);
});
