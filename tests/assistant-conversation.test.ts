import {test} from 'node:test';
import {strict as a} from 'node:assert';
import {archiveConversation,guidedQuestion,previewTracking,fixtureEmail,type Conversation} from '../src/shared/lib/assistant-conversation';
test('exact demo number and matching email are required; no private fields are returned',()=>{
 a.deepEqual(previewTracking('#10026',' DEMO@example.com '),{number:'10026',stage:'transit'});
 a.deepEqual(previewTracking('10027',fixtureEmail),{number:'10027',stage:'label'});
 a.deepEqual(previewTracking('10028',fixtureEmail),{number:'10028',stage:'delivered'});
 a.equal(previewTracking('10026','other@example.com'),null);
 a.equal(previewTracking('10029',fixtureEmail),null);
 a.equal(previewTracking('__proto__',fixtureEmail),null);
});
test('catalog and details preserve the shopper query and locale',()=>{
 a.equal(guidedQuestion(' Fleur du Mal 5 мл ','catalog','ru'),'Есть ли Fleur du Mal 5 мл');
 a.equal(guidedQuestion('Fleur du Mal','details','de'),'Welche Noten hat Fleur du Mal');
});
test('a saved conversation includes feedback and can be reopened without duplicates',()=>{
 const row:Conversation={id:'a',date:1,query:'Fleur',entries:[{id:'m',answer:{text:'Answer'},vote:'down'}]};
 const archived=archiveConversation([{...row,entries:[]}],row);
 a.deepEqual(archived,[row]);a.equal(archived[0].entries[0].vote,'down');
});
test('combined lookup accepts names, explicit note requests, price and availability through one entry',()=>{
 a.equal(guidedQuestion('флер наркток','lookup','ru'),'Какие ноты у флер наркток');
 a.equal(guidedQuestion('Сколько стоит Contralto 5 мл?','lookup','ru'),'Какие ноты у Сколько стоит Contralto 5 мл?');
 a.equal(guidedQuestion('Есть ли Contralto 5 мл?','lookup','ru'),'Есть ли Contralto 5 мл?');
 a.equal(guidedQuestion('В наличии Contralto 5 мл?','lookup','ru'),'Есть ли Contralto 5 мл?');
 a.equal(guidedQuestion('Welche Noten hat Contralto?','lookup','de'),'Welche Noten hat Contralto?');
 a.equal(guidedQuestion('Habt ihr Contralto?','lookup','de'),'Habt ihr Contralto?');
});
