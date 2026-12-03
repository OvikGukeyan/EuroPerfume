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
