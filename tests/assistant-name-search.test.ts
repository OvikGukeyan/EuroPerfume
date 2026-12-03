import {test} from 'node:test';
import {strict as a} from 'node:assert';
import {findCatalogNames} from '../src/shared/lib/assistant-name-search';
import {guideFragrance} from '../src/shared/lib/assistant-guided-selection';
import {recommend,type Fragrance} from '../src/shared/lib/store-assistant';

const row=(id:number,name:string,brand:string,extra:Partial<Fragrance>={}):Fragrance=>({
  id,name,brand,concentration:'EAU_DE_PARFUM',perfumer:'Quentin Bisch',gender:'UNISEX',tags:[],
  notes:[{ru:'Бергамот',de:'Bergamotte',stage:'TOP'}],families:[{ru:'Цветочные',de:'Blumig'}],
  formats:[{kind:'decant',ml:5,cents:1500,physicalStock:false}],...extra,
});
const rows=[row(450,'Fleur Narcotique','Ex Nihilo'),row(451,'Narcotic Venus','Nasomatto'),
  row(709,'Fleur du Mal','Dries Van Noten'),row(800,'Secret Narcotique','Test',{formats:[]})];

test('catalog lookup handles Cyrillic, common spelling and multiple typos',()=>{
  for(const [language,input] of [
    ['ru','Какие ноты у флер наркотик'],['ru','флёр наркоти'],['ru','Какие ноты у fleur narcotic'],
    ['de','Welche Noten hat Fluer Narctique'],['de','Gibt es Fleur Narkotike'],
  ] as const){
    const answer=guideFragrance(input,language,rows);
    a.deepEqual(answer.cards?.map(c=>c.id),[450],input);
    a.equal(answer.cards?.[0].pyramid?.[0].name,language==='ru'?'Бергамот':'Bergamotte');
  }
});
test('partial name offers actual alternatives and catalog ID selection opens that exact card',()=>{
  const results=guideFragrance('Какие ноты у наркотик какой-нибудь','ru',rows);
  a.deepEqual(results.catalogOptions?.map(c=>c.id),[450,451]);
  a.equal(results.cards,undefined);
  a.deepEqual(Object.keys(results.catalogOptions![0]).sort(),['brand','concentration','id','name']);
  const chosen=guideFragrance('@catalog-item:451','ru',rows,results.followup);
  a.deepEqual(chosen.cards?.map(c=>c.id),[451]);
  a.equal(chosen.cards?.[0].perfumer,'Quentin Bisch');
  a.equal(guideFragrance('@catalog-item:800','ru',rows).cards,undefined);
});
test('filter requests are not converted into unverified availability or unrelated matches',()=>{
  a.equal(recommend('Есть ли Fleur Narcotic 5 мл только в наличии','ru',rows).cards,undefined);
  a.equal(recommend('Есть ли Fleur Narcotic 10 мл','ru',rows).cards,undefined);
  a.equal(recommend('Какие ноты у Qzzywv Fbzzss','ru',rows).cards,undefined);
  const partial=guideFragrance('Какие ноты у наркотик 5 мл','ru',rows);
  a.deepEqual(guideFragrance('@catalog-item:450','ru',rows,partial.followup).cards?.[0].formats.map(f=>f.ml),[5]);
});
test('typing supports two-letter prefixes, accents, correct spellings and misspellings',()=>{
  for(const [input,ids] of [
    ['fl',[450,709]],['фл',[450,709]],['fleur',[450,709]],['fleur narcotique',[450]],
    ['fleur narq',[450]],['флер наркотик',[450]],['zx',[]],
  ] as const){
    a.deepEqual(findCatalogNames(input,rows.filter(r=>r.formats.length),{typeahead:true}).map(r=>r.id).sort(),[...ids],input);
  }
});
