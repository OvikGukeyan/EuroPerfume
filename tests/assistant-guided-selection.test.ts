import {test} from 'node:test';
import {strict as a} from 'node:assert';
import {guideFragrance} from '../src/shared/lib/assistant-guided-selection';
import {type Fragrance,type Label} from '../src/shared/lib/store-assistant';
const note=(ru:string,de:string)=>({ru,de,stage:'BASE'});
const wood={ru:'Древесные',de:'Holzig'};
const citrus={ru:'Цитрусовые',de:'Zitrisch'};
const make=(id:number,name:string,notes:Fragrance['notes'],families:Label[],cost=1900,ml=5):Fragrance=>({
 id,name,notes,families,brand:'Test Brand',perfumer:null,tags:[],gender:'UNISEX',concentration:'EAU_DE_PARFUM',
 formats:[{kind:'decant',ml,cents:cost,physicalStock:false}],
});
const catalog=[
 make(1,'Synthetic Amber',[note('Сандал','Sandelholz'),note('Кедр','Zedernholz')],[wood]),
 make(2,'Synthetic Orange',[note('Апельсин','Orange')],[citrus]),
 make(3,'Synthetic Price',[note('Сандал','Sandelholz'),note('Кедр','Zeder')],[wood],2900),
 make(4,'Synthetic Large',[note('Сандал','Sandelholz')],[wood],1900,10),
 {...make(5,'Synthetic Archive',[note('Кедр','Zeder')],[wood]),formats:[]},
 make(6,'Synthetic Favorite',[note('Сандал','Sandelholz'),note('Кедр','Zedernholz')],[wood]),
];
for(const lang of ['ru','de'] as const){
 const ru=lang==='ru';
 test(lang+': natural consultation, official reference, grounded matches, then change direction',()=>{
  const ask=(q:string,p?:string)=>guideFragrance(q,lang,catalog,p);
  const intro=ask(ru?'Хочу аромат, не знаю какой. 5 мл до 25 евро':'Ich suche ein Parfum, 5 ml bis 25 €');
  a.match(intro.text,ru?/Что вам обычно нравится/:/Was mögen Sie/);a.equal(intro.support,undefined);
  const recent=ask(intro.choices!.at(-1)!,intro.followup);
  a.match(recent.text,ru?/пользуетесь сейчас/:/Welchen Duft tragen Sie/);
  const known=ask(ru?'Раньше пользовался Bleu de Chanel EDP':'Ich trage Bleu de Chanel EDP',recent.followup);
  a.match(known.text,ru?/в том же направлении/:/derselben Richtung/);
  a.match(known.referenceSource!,/^https:\/\/www\.chanel\.com/);
  a.equal(known.cards,undefined);
  const same=ask(known.choices![0],known.followup);
  a.deepEqual(same.catalogOptions?.map(c=>c.id),[1,6]);a.ok(same.consultationChoices);
  const different=ask(known.choices![1],same.followup);
  a.match(different.text,ru?/другое направление/:/andere Richtung/);
  const chosen=ask(different.choices![0],different.followup);
  a.deepEqual(chosen.catalogOptions?.map(c=>c.id),[2]);
 });
}
test('unknown refs and unverified editions neither invent notes nor recommend external products',()=>{
 const recent=guideFragrance('Не знаю','ru',catalog,guideFragrance('Хочу аромат','ru',catalog).followup);
 for(const q of ['No Such 123','YSL Libre Intense']){
  const unknown=guideFragrance(q,'ru',catalog,recent.followup);
  a.match(unknown.text,/надёжно/);a.equal(unknown.cards,undefined);a.equal(unknown.referenceSource,undefined);
 }
 const dior=guideFragrance('Dior Sauvage','ru',catalog,recent.followup);
 a.equal(dior.choices?.length,3);a.equal(dior.referenceSource,undefined);
 const edt=guideFragrance('EDT','ru',catalog,dior.followup);
 a.match(edt.text,/Амброксан/);a.match(edt.referenceSource!,/sauvage-eau-de-toilette/);
});
test('an in-catalog favorite is not recommended to itself; exact checks still work',()=>{
 const recent=guideFragrance('Люблю Synthetic Favorite','ru',catalog);
 const same=guideFragrance('В том же направлении, 5 мл до 25 евро','ru',catalog,recent.followup);
 a.deepEqual(same.catalogOptions?.map(c=>c.id),[1]);
 a.deepEqual(guideFragrance('Есть ли Synthetic Favorite?','ru',catalog).cards?.map(c=>c.id),[6]);
});
for(const lang of ['ru','de'] as const){
 const ru=lang==='ru';
 test(lang+': confirmed dispatch survives both consultation paths and excludes unconfirmed stock',()=>{
  const inStock=(item:Fragrance):Fragrance=>({...item,formats:item.formats.map(f=>({...f,physicalStock:true}))});
  const sample=[...catalog,inStock({...catalog[0],id:8,name:'Synthetic Confirmed Wood'}),inStock({...catalog[1],id:9,name:'Synthetic Confirmed Citrus'})];
  const ask=(q:string,p?:string,data=sample)=>guideFragrance(q,lang,data,p);
  const intro=ask(ru?'Хочу аромат, только то, что можно сразу отправить. 5 мл до 25 €':'Ich suche ein Parfum, nur sofort lieferbar. 5 ml bis 25 €');
  const recent=ask(intro.choices!.at(-1)!,intro.followup);
  const reference=ask('Bleu de Chanel EDP',recent.followup);
  const same=ask(reference.choices![0],reference.followup);
  a.deepEqual(same.catalogOptions?.map(c=>c.id),[8]);
  const missing=ask(reference.choices![0],reference.followup,catalog);
  a.equal(missing.cards,undefined);
  a.match(missing.text,ru?/подтверждённым складским остатком/:/bestätigtem Lagerbestand/);
  const other=ask(reference.choices![1],reference.followup);
  a.deepEqual(ask(other.choices![0],other.followup).catalogOptions?.map(c=>c.id),[9]);
  a.equal(ask(other.choices![0],other.followup,catalog).cards,undefined);
 });
}
test('Bleu de Chanel requires the exact edition and can identify a directly stated version',()=>{
 const intro=guideFragrance('Хочу аромат','ru',catalog);
 const recent=guideFragrance('Не знаю','ru',catalog,intro.followup);
 const line=guideFragrance('Bleu de Chanel','ru',catalog,recent.followup);
 a.equal(line.referenceSource,undefined);
 a.deepEqual(new Set(line.choices),new Set(['Eau de Toilette','Eau de Parfum','Parfum','L’Exclusif']));
 for(const [variant,sku] of [['EDT','107460'],['EDP','107360'],['Parfum','107180'],['L’Exclusif','107220']] as const){
  const picked=guideFragrance(variant,'ru',catalog,line.followup);
  const exact=guideFragrance('Bleu de Chanel '+variant,'ru',catalog,recent.followup);
  a.ok(picked.referenceSource?.includes(sku),variant);
  a.equal(exact.referenceSource,picked.referenceSource,variant);
  a.equal(exact.cards,undefined);
 }
});
