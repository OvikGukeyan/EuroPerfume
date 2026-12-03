import {test} from 'node:test';
import {strict as a} from 'node:assert';
import {findCatalogNames,isCatalogFreeText,lookupCatalogName} from '../src/shared/lib/assistant-name-search';

const sample=[
 {id:1,name:'Rosso Pompei',brand:'Tiziana Terenzi',concentration:'EXTRAIT'},
 {id:2,name:'Fleur Narcotique',brand:'Ex Nihilo',concentration:'EAU_DE_PARFUM'},
 {id:3,name:'Not A Perfume',brand:'Juliette Has A Gun',concentration:'EAU_DE_PARFUM'},
];
test('no product suggestions while typing that the name is forgotten',()=>{
 for(const text of ['Не','Не по','Не помн','Не помню','Я не помн','Ну, не помню название','Какие ноты у не помню','weiß ich ni','ich weiß nich','keine Ahnung','без ванили']){
  a.equal(isCatalogFreeText(text),true,text);
  a.deepEqual(findCatalogNames(text,sample,{typeahead:true}),[],text);
  a.deepEqual(lookupCatalogName(text,sample,true).options,[],text);
 }
});
test('autocomplete still recognizes product names, including legitimate English negatives',()=>{
 for(const [text,ids] of [['Rosso Pomp',[1]],['Fleur Narcotic',[2]],['Not A Perfume',[3]],['Not',[3]],['fl',[2]]] as const){
  a.deepEqual(findCatalogNames(text,sample,{typeahead:true}).map(x=>x.id),ids,text);
 }
 a.equal(isCatalogFreeText('не помню, но вроде флёр наркотик'),false);
});
