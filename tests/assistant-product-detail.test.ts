import {test} from 'node:test';
import {strict as a} from 'node:assert';
import {guideFragrance} from '../src/shared/lib/assistant-guided-selection';
import {recommend,type Fragrance} from '../src/shared/lib/store-assistant';

const row=(id:number,name:string,brand:string,extra:Partial<Fragrance>={}):Fragrance=>({
 id,name,brand,concentration:'EAU_DE_PARFUM',perfumer:null,gender:'UNISEX',tags:[],
 notes:[{ru:'Гвоздика',de:'Nelke',stage:'TOP'},{ru:'Ландыш',de:'Maiglöckchen',stage:'HEART'},
  {ru:'Мускус',de:'Moschus',stage:'BASE'}],families:[{ru:'Древесные',de:'Holzig'}],
 formats:[{kind:'decant',ml:5,cents:1500,physicalStock:true}],...extra,
});
const catalog=[
 row(1,'Contralto','Sospiro Perfumes',{image:'/catalog/contralto.webp'}),
 row(2,'Vibrato','Sospiro Perfumes'),
 row(3,'Fleur Narcotique','Ex Nihilo'),
 row(4,'Narcotic Venus','Nasomatto'),
 row(5,'Unlisted Narcotic','Unknown',{formats:[]}),
];

test('catalog check and free speech open the sole Contralto match without asking to confirm',()=>{
 for(const phrase of ['Есть ли Со спира контральто','Есть ли с первой контральто','Со спира контральто',
  'с первой контральто','ну это со спира контральто','Есть ли Sospiro Contralto','Sospiro Contralto']){
  const result=guideFragrance(phrase,'ru',catalog);
  a.deepEqual(result.cards?.map(c=>c.id),[1],phrase);
  a.equal(result.catalogOptions,undefined,phrase);
  a.equal(result.replyPrompt,undefined,phrase);
  a.ok(result.text.length);
  const c=result.cards?.[0];
  a.equal(c?.detail?.image,'/catalog/contralto.webp');
  a.equal(c?.detail?.priceOpen,undefined);
  a.match(c?.detail?.description??'',/гвоздика.*ландыш.*мускус/);
  a.deepEqual(c?.pyramid,[{name:'Гвоздика',stage:'TOP'},{name:'Ландыш',stage:'HEART'},{name:'Мускус',stage:'BASE'}]);
 }
});
test('price opens only on explicit request; ordinary product details have their own description',()=>{
 const start=guideFragrance('Какие ноты у Sospiro Contralto','ru',catalog);
 a.equal(start.cards?.[0].detail?.priceOpen,undefined);
 const follow=guideFragrance('Какая цена?', 'ru',catalog,start.followup);
 a.equal(follow.cards?.[0].detail?.priceOpen,true);
 a.equal(follow.cards?.[0].formats[0].cents,1500);
 a.equal(guideFragrance('Сколько стоит Со спира контральто','ru',catalog).cards?.[0].detail?.priceOpen,true);
 const german=guideFragrance('Was kostet Sospiro Contralto','de',catalog);
 a.match(german.cards?.[0].detail?.description??'',/Nelke.*Maiglöckchen.*Moschus/);
 a.equal(german.cards?.[0].detail?.priceOpen,true);
 a.equal(guideFragrance('Sospiro Contralto до 20 евро','ru',catalog).cards?.[0].detail?.priceOpen,undefined);
});
test('ambiguous short and duplicate exact names require a choice among public catalog records',()=>{
 const fragment=guideFragrance('наркотик какой-нибудь','ru',catalog);
 a.deepEqual(fragment.catalogOptions?.map(c=>c.id),[3,4]);
 a.equal(fragment.cards,undefined);
 const chosen=guideFragrance('@catalog-item:4','ru',catalog,fragment.followup);
 a.deepEqual(chosen.cards?.map(c=>c.id),[4]);
 a.ok(chosen.cards?.[0].detail?.description);
 a.equal(chosen.cards?.[0].detail?.image,undefined);
 const editions=[...catalog,row(6,'Contralto','Sospiro Perfumes',{concentration:'EXTRAIT'})];
 a.deepEqual(guideFragrance('Contralto','ru',editions).catalogOptions?.map(c=>c.id),[1,6]);
 a.deepEqual(guideFragrance('Contralto Extrait','ru',editions).cards?.map(c=>c.id),[6]);
});
test('a matched name never overrides an unavailable format or confirmed stock filter',()=>{
 const rows=[row(1,'Contralto','Sospiro Perfumes',{formats:[{kind:'decant',ml:5,cents:1500,physicalStock:false}]})];
 a.equal(recommend('Есть ли Со спира контральто 10 мл','ru',rows).cards,undefined);
 a.equal(recommend('Есть ли с первой контральто 5 мл только в наличии','ru',rows).cards,undefined);
 a.equal(recommend('Есть ли неизвестный аромат','ru',rows).cards,undefined);
});

test('ambiguous lookup keeps all reliable matches rather than truncating to seven',()=>{
 const rows=Array.from({length:10},(_,i)=>row(10+i,'Fleur '+['Aube','Bleue','Ciel','Douce','Etoile','Froide','Glace','Hiver','Iris','Jasmin'][i],'Test'));
 const result=guideFragrance('Какие ноты у Fleur','ru',rows);
 a.equal(result.catalogOptions?.length,10);
 a.equal(result.cards,undefined);
});

test('guided recommendations reuse fuzzy catalog matching for the familiar fragrance',()=>{
 const intro=guideFragrance('Помогите подобрать аромат','ru',catalog);
 const recent=guideFragrance('Пока не знаю','ru',catalog,intro.followup);
 const exact=guideFragrance('Со спира контральто','ru',catalog,recent.followup);
 a.match(exact.text,/в том же направлении/u);
 a.match(exact.followup??'',/"key":"p1"/u);
 const options=guideFragrance('наркотик какой-нибудь','ru',catalog,recent.followup);
 a.deepEqual(options.catalogOptions?.map(c=>c.id),[3,4]);
 a.match(guideFragrance('@catalog-item:4','ru',catalog,options.followup).followup??'',/"key":"p4"/u);
});
