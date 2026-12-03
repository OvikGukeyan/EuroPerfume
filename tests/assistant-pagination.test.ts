import {test} from 'node:test';
import {strict as a} from 'node:assert';
import {guideFragrance} from '../src/shared/lib/assistant-guided-selection';
import {recommend,type Fragrance,type Label} from '../src/shared/lib/store-assistant';

const wood={ru:'Древесные',de:'Holzig'}, floral={ru:'Цветочные',de:'Blumig'}, leather={ru:'Кожаные',de:'Ledrig'};
const clean={ru:'Кедр',de:'Zeder'}, vanilla={ru:'Ваниль',de:'Vanille'};
function row(id:number,brand:string,families:Label[],note:Label=clean,physicalStock=true,ml=5,cents=1800):Fragrance{
 return {id,name:'Sample '+id,brand,concentration:'EAU_DE_PARFUM',perfumer:null,gender:null,tags:[],families,
  notes:[{...note,stage:'BASE'}],formats:[{kind:'decant',ml,cents,physicalStock}]};
}
const catalog=[
 row(1,'Brand A',[wood]),row(2,'Brand A',[wood]),row(3,'Brand A',[wood]),
 row(4,'Brand B',[wood]),row(5,'Brand C',[wood]),row(6,'Brand D',[wood]),row(7,'Brand D',[wood,leather]),
 row(8,'Brand E',[floral]),row(9,'Brand A',[floral]),row(10,'Brand A',[floral]),row(11,'Brand B',[floral]),
 row(12,'Brand K',[wood],vanilla),row(13,'Brand L',[wood],clean,false),
 row(14,'Brand N',[wood],clean,true,3),row(15,'Brand M',[wood],clean,true,5,2800),
 row(16,'Brand N',[leather]),row(17,'Brand J',[wood,leather]),
];
for(const lang of ['ru','de'] as const){
 const ru=lang==='ru';
 test(lang+': paginates three relevant options with diverse brands and no leaks or duplicates',()=>{
  const question=ru?'Хочу аромат 5 мл до 25 €, только то, что можно сразу отправить, без ванили':
   'Ich suche Parfum 5 ml bis 25 €, nur sofort lieferbar, ohne Vanille';
  const first=guideFragrance(question,lang,catalog);
  const direction='@directions:woody';
  const next=(seenIds?:number[])=>guideFragrance(direction,lang,catalog,first.followup,seenIds?{seenIds}:undefined);
  const page1=next();a.equal(page1.catalogOptions?.length,3);a.equal(new Set(page1.catalogOptions?.map(i=>i.brand)).size,3);
  a.ok(page1.catalogOptions?.every(i=>i.match===(ru?'Древесные: Кедр':'Holzig: Zeder')&&!('formats' in i)));
  a.doesNotMatch(page1.text,/Zustand|Preise|Цены|€/u);
  const page2=next(page1.moreRecommendationIds!);
  const page3=next(page2.moreRecommendationIds!);
  a.deepEqual([...page1.catalogOptions!,...page2.catalogOptions!,...page3.catalogOptions!].map(o=>o.id).sort((a,b)=>a-b),[1,2,3,4,5,6,7,17]);
  a.equal(page3.moreRecommendationIds,undefined);
  const f1=guideFragrance('@directions:floral',lang,catalog,first.followup);
  const f2=guideFragrance('@directions:floral',lang,catalog,first.followup,{seenIds:f1.moreRecommendationIds!});
  a.deepEqual([...f1.catalogOptions!,...f2.catalogOptions!].map(o=>o.id).sort((x,y)=>x-y),[8,9,10,11]);
  const m1=guideFragrance('@directions:woody,leather',lang,catalog,first.followup);
  const m2=guideFragrance('@directions:woody,leather',lang,catalog,first.followup,{seenIds:m1.moreRecommendationIds!});
  a.deepEqual(m1.catalogOptions!.slice(0,2).map(o=>o.id),[7,17]);
  a.ok(m2.catalogOptions?.every(x=>!m1.moreRecommendationIds?.includes(x.id)));
  const no=guideFragrance('@directions:citrus',lang,catalog,first.followup);
  a.equal(no.moreRecommendationIds,undefined);a.equal(no.catalogOptions,undefined);
  const exact=guideFragrance(ru?'Какие ноты у Sample 1?':'Welche Noten hat Sample 1?',lang,catalog);
  a.equal(exact.moreRecommendationIds,undefined);a.ok(exact.cards?.[0].detail);a.equal(exact.cards?.[0].detail?.priceOpen,undefined);
 });
}
test('pagination stops at a hard cursor cap even with a large matching pool',()=>{
 const rows=Array.from({length:50},(_,i)=>row(i+1,'Brand '+(i%4),[wood]));
 let seenIds:number[]=[];
 for(let i=0;i<8;i++){
  const page=recommend('Древесные','ru',rows,undefined,undefined,['woody'],undefined,{seenIds});
  a.equal(page.cards?.length,3);a.ok(page.cards?.every(card=>!seenIds.includes(card.id)));
  a.equal(Boolean(page.moreRecommendationIds),i<7);
  seenIds=page.moreRecommendationIds??[];
 }
});

test('clear woody notes beat a cheaper generic family match; incidental cedar does not fill the list',()=>{
 const assertive=row(2,'Brand B',[wood]);
 assertive.notes.push({ru:'Ветивер',de:'Vetiver',stage:'BASE'});
 const familyOnly=row(1,'Brand A',[wood],{ru:'Шерсть',de:'Wolle'},true,5,800);
 const incidental=row(3,'Brand C',[floral]);
 const page=recommend('','ru',[familyOnly,incidental,assertive],undefined,undefined,['woody']);
 a.deepEqual(page.cards?.map(item=>item.id),[2,1]);
 a.match(page.cards?.[0].matches.join(' ')??'',/Кедр, Ветивер/);
});
