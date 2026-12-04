import {test} from 'node:test';
import {strict as a} from 'node:assert';
import {guideFragrance} from '../src/shared/lib/assistant-guided-selection';
import type {Fragrance,Label} from '../src/shared/lib/store-assistant';

const wood={ru:'Древесные',de:'Holzig'};
const cedar={ru:'Кедр',de:'Zeder'};
const sandal={ru:'Сандал',de:'Sandelholz'};
const vanilla={ru:'Ваниль',de:'Vanille'};
const make=(id:number,name:string,notes:Label[]):Fragrance=>({id,name,brand:'Fixture atelier',perfumer:null,concentration:'EAU_DE_PARFUM',gender:'UNISEX',tags:[],notes:notes.map(n=>({...n,stage:'BASE'})),families:[wood],formats:[{kind:'decant',ml:5,cents:1000,physicalStock:true}]});
const shop=[make(1,'Fixture Cedar',[cedar]),make(2,'Fixture Vanilla Cedar',[cedar,vanilla]),make(3,'Fixture Sandal',[sandal])];
test('a known reference asks for one meaningful clue and respects a liked note and a dislike together',()=>{
 const first=guideFragrance('Люблю Bleu de Chanel EDP','ru',shop);
 a.match(first.text,/Что вам в нём нравилось/);
 a.equal(first.replyPrompt,true);
 a.equal(first.catalogOptions,undefined);
 const retry=guideFragrance('Я носил около года','ru',shop,first.followup);
 a.match(retry.text,/сохранить или изменить/);
 const rec=guideFragrance('Мне нравился кедр, но не нравилась ваниль','ru',shop,retry.followup);
 a.deepEqual(rec.catalogOptions?.map(o=>o.id),[1]);
 a.equal(rec.cards,undefined);
 const picked=guideFragrance('@catalog-item:1','ru',shop,rec.followup);
 a.ok(picked.cards?.[0].detail);a.ok(!picked.cards[0].detail.priceOpen);
});
