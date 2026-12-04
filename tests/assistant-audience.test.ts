import {test} from 'node:test';
import {strict as a} from 'node:assert';
import {guideFragrance} from '../src/shared/lib/assistant-guided-selection';
import {type Fragrance,type Language} from '../src/shared/lib/store-assistant';

const rows:Fragrance[]=['FEMALE','MALE','UNISEX',null].flatMap((gender,idx)=>
 Array.from({length:5},(_,i)=>({id:idx*5+i+1,name:'Fixture Scent '+(idx*5+i+1),brand:'Fixture brand '+i,gender,
  concentration:null,perfumer:null,notes:[{ru:'Кедр',de:'Zeder',stage:'BASE'}],families:[{ru:'Древесные',de:'Holzig'}],tags:[],
  formats:[{kind:'decant' as const,ml:i===4?10:5,cents:1000,physicalStock:true}]})));
const ask=(q:string,l:Language,prev?:string,seenIds?:number[])=>guideFragrance(q,l,rows,prev,seenIds?{seenIds}:undefined);
for(const [lang,prefs,none] of [
 ['ru',['Женский','Мужской','Унисекс'],'Неважно'],['de',['Damenparfum','Herrenparfum','Unisex'],'Egal'],
] as const){
 test(lang+' browse the optional audience, filter exact tags, and preserve choice across pages',()=>{
  const front=ask('@consultation:audience',lang);
  a.deepEqual(front.choices,[...prefs,none]);
  for(const [idx,pick] of prefs.entries()){
   const direction=ask(pick,lang,front.followup);
   a.ok(direction.directionPicker?.all.some(d=>d.id==='woody'));
   const select=lang==='ru'?'древесный':'holzig';
   const first=ask(select,lang,direction.followup);
   const one=first.catalogOptions!.map(r=>r.id);
   a.ok(one.every(id=>id>idx*5&&id<idx*5+6));
   const second=ask(select,lang,direction.followup,first.moreRecommendationIds);
   a.ok(second.catalogOptions!.every(item=>item.id>idx*5&&item.id<idx*5+6&&!one.includes(item.id)));
  }
  const skipped=ask(none,lang,front.followup);
  a.ok(!/женские|мужские|унисекс/.test(skipped.followup!));
 });
}
test('gift and bottle shortcuts guide distinctly, user can type combined constraints',()=>{
 const gift=ask('@consultation:gift','ru');
 a.match(gift.text,/в подарок/);
 const first=ask('для женщины, древесный, 5 мл до 15 евро','ru',gift.followup);
 a.ok(first.catalogOptions!.every(item=>item.id<=4));
 const bottle=ask('@consultation:bottle','ru');
 a.match(bottle.text,/бренд, цвет флакона/);
 a.ok(ask('версачи синий','ru',bottle.followup).bottleOptions?.length);
 const audience=ask('@consultation:audience','ru');
 a.ok(ask('версачи синий','ru',audience.followup).bottleOptions?.length);
});
