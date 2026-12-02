import {test} from 'node:test';
import {strict as a} from 'node:assert';
import {faq,recommend,type Fragrance} from '../src/shared/lib/store-assistant';
const row=(id:number,name:string,brand='BDK Parfums',extra:Partial<Fragrance>={}):Fragrance=>({
  id,name,brand,perfumer:'Quentin Bisch',concentration:'EAU_DE_PARFUM',tags:[],gender:'UNISEX',
  notes:[{ru:'Инжир',de:'Feige',stage:'TOP'},{ru:'Роза',de:'Rose',stage:'HEART'}],
  families:[{ru:'Древесные',de:'Holzig'}],formats:[{kind:'decant',ml:5,cents:1500}],...extra
});
const db=[
 row(1,'Gris Charnel'),row(2,'Gris Charnel Extrait','BDK Parfums',{concentration:'EXTRAIT',notes:[{ru:'Инжир',de:'Feige',stage:'TOP'},{ru:'Ваниль',de:'Vanille',stage:'BASE'}]}),
 row(3,'Fleur du Mal','Dries Van Noten',{formats:[{kind:'decant',ml:5,cents:2050},{kind:'decant',ml:10,cents:4000}]}),
 row(4,'The Persian Gold','Attar Collection',{formats:[]}),
 row(5,'Synthetic Zero','Test Brand',{notes:[],formats:[]}),
];
const ids=(x:ReturnType<typeof recommend>)=>x.cards?.map(c=>c.id)??[];
test('RU and DE: exact size, budget and excluded note',()=>{
 a.deepEqual(ids(recommend('Древесный с инжиром без ванили 5 мл до 25 €','ru',db)),[1,3]);
 a.deepEqual(ids(recommend('Holziger Duft mit Feige ohne Vanille, 5 ml bis 20 €','de',db)),[1]);
});
test('exact product metadata; no guessing or leaking unavailable intents',()=>{
 const found=recommend('Какие ноты у Fleur du Mal?','ru',db);
 a.deepEqual(ids(found),[3]);a.equal(found.cards?.[0].pyramid?.[0].name,'Инжир');
 a.deepEqual(ids(recommend('У вас есть BDK Red Moon?','ru',db)),[]);
 a.deepEqual(ids(recommend('Есть ли Persian Gold?','ru',db)),[]);
 a.deepEqual(ids(recommend('Какие ноты у внешнего названия?','ru',db)),[]);
});
test('concentration, format and follow-up size apply to the actual option',()=>{
 a.deepEqual(ids(recommend('BDK Extrait 5 мл','ru',db)),[2]);
 a.deepEqual(ids(recommend('Оригинальный флакон BDK','ru',db)),[]);
 const initial=recommend('Fleur du Mal 5 мл','ru',db);
 const follow=recommend('А 10 мл?','ru',db,initial.followup);
 a.equal(follow.cards?.[0].formats[0].cents,4000);
 a.deepEqual(ids(recommend('Что есть от Кентена Биша?','ru',db)),[1,2,3]);
});
test('test shipments and support are simulated',()=>{
 a.match(faq('Где посылка #10027?','ru')!.text,/передачи DHL ещё нет/);
 a.match(faq('Wo ist mein Paket #10026?','de')!.text,/keine echte/);
 a.equal(faq('Написать в поддержку','ru')!.support,true);
 a.match(faq('Что с доставкой DHL?','ru')!.text,/4,95/);
});
test('confirmed stock is distinct from eligible catalog decants',()=>{
 const rows=[row(7,'Sample Violet','Test Brand',{formats:[{kind:'decant',ml:5,cents:1500,physicalStock:false}]})];
 a.deepEqual(ids(recommend('Sample Violet','ru',rows)),[7]);
 a.deepEqual(ids(recommend('Sample Violet только в наличии','ru',rows)),[]);
});
test('a short dedicated purchase query cannot fall through to unrelated catalog matches',()=>{
 const rows=db.filter(p=>p.id!==4);
 a.deepEqual(ids(recommend('Есть The Persian Gold 5 мл купить отдельно, не подарок?','ru',rows)),[]);
 a.deepEqual(ids(recommend('Есть вымышленное название 5 мл?','ru',rows)),[]);
 a.deepEqual(ids(recommend('Kann ich The Persian Gold 5 ml separat kaufen?','de',rows)),[]);
 a.deepEqual(ids(recommend('Есть Fleur du Mal 5 мл?','ru',rows)),[3]);
});
test('dispatch readiness does not fall back to unconfirmed quantities',()=>{
 const rows=db.map(r=>({...r,formats:r.formats.map(f=>({...f,physicalStock:false}))}));
 const result=recommend('Только то, что точно можно отправить: 5 мл до 25 €, инжир, без ванили','ru',rows);
 a.deepEqual(ids(result),[]);
 a.match(result.text,/подтверждённ/);
});

test('RU and DE: changing a note preference preserves the earlier size, budget and fig',()=>{
 const rows=[...db,row(6,'Expensive Fig','Test Brand',{formats:[{kind:'decant',ml:5,cents:2600}]}),
  row(7,'Large Fig','Test Brand',{formats:[{kind:'decant',ml:10,cents:1500}]}),
  row(8,'Vanilla Without Fig','Test Brand',{notes:[{ru:'Ваниль',de:'Vanille',stage:'BASE'}]})];
 for (const [lang,initial,remove,restore] of [
  ['ru','Инжир с ванилью 5 мл до 25 €','А без ванили?','Лучше с ванилью'],
  ['de','Feige mit Vanille, 5 ml bis 25 €','Lieber ohne Vanille','Lieber mit Vanille'],
 ] as const) {
  const withVanilla=recommend(initial,lang,rows);
  a.deepEqual(ids(withVanilla),[2]);
  const withoutVanilla=recommend(remove,lang,rows,withVanilla.followup);
  a.deepEqual(ids(withoutVanilla),[1,3]);
  a.deepEqual(ids(recommend(restore,lang,rows,withoutVanilla.followup)),[2]);
 }
 const initial=recommend('Инжир с ванилью 5 мл до 25 €','ru',rows);
 a.deepEqual(ids(recommend('А без vanilla?','ru',rows,initial.followup)),[1,3]);
});
