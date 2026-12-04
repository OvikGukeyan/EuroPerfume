import {test} from 'node:test';
import {strict as assert} from 'node:assert';
import {findReferenceBrands,onlineFragranceGuide,parseOfficialOrtoParisi} from '../src/shared/server-lib/assistant-online-references';
import type {Fragrance,Language} from '../src/shared/lib/store-assistant';

const org='https://ortoparisi.com';
const url=org+'/collections/fragrances';
const state='@duft:'+JSON.stringify({stage:'recent',limit:'unisex'});
const data:Fragrance[]=['Maison Crivelli','Maison Crivelly','Parfums de Marly'].map((brand,id)=>({id:id+1,brand,name:'Synthetic',perfumer:null,concentration:null,tags:[],gender:null,notes:[],families:[],formats:[]}));
const fixture='<ul class="no-style"><li><a href="/collections/fragrances">SEE ALL</a></li><li><a href="/products/megamare">MEGAMARE</a></li><li><a href="/products/viride">VIRIDE</a></li><li><a href="https://invalid.example/products/brutus">BRUTUS</a></li></ul><ul><li><a href="/products/robe">ROBE</a></li></ul>';

test('official brand collection extracts only validated fragrance navigation',()=>{
 const rows=parseOfficialOrtoParisi(fixture);
 assert.deepEqual(rows.map(x=>[x.key,x.makerUrl]),[['opmegamare',org+'/products/megamare'],['opviride',org+'/products/viride']]);
 assert.equal(rows.some(x=>x.image),false);
});
test('brand colloquial, transcripts and official links in intent flow',async()=>{
 for(const [question,lang,out] of [['орто париси','ru','ru'],['мне кажется орто приси','ru','ru'],['Orto Parisi','de','de'],['I used to wear Orto Parisi','ru','en']] as const){
  const calls:string[]=[];
  const fetcher:typeof fetch=async u=>{calls.push(String(u));return new Response(fixture);};
  const answer=await onlineFragranceGuide(question,lang satisfies Language,data,state,undefined,fetcher);
  assert.deepEqual(calls,[url],question);
  assert.equal(answer.bottleLanguage,out);
  assert.deepEqual(answer.bottleOptions?.map(x=>x.key),['opmegamare','opviride']);
  assert.equal(answer.cards,undefined);
  assert.match(answer.followup??'',/"limit":"(?:unisex|унисекс)"/u);
 }
});
test('fallback still uses the verified official snapshot and persists all ten choices',async()=>{
 const answer=await onlineFragranceGuide('ортопариси','ru',data,state,undefined,async()=>new Response('unavailable',{status:503}));
 assert.equal(answer.bottleOptions?.length,10);
 assert.ok((answer.followup?.length??999)<450);
 assert.ok(answer.bottleOptions?.every(x=>x.makerUrl?.startsWith(org+'/products/')));
});
test('local brand normalization and ambiguity without external raw-text search',async()=>{
 assert.deepEqual(findReferenceBrands('парфумс де марли',data),['Parfums de Marly']);
 assert.deepEqual(findReferenceBrands('maison crivel',data),['Maison Crivelli','Maison Crivelly']);
 let calls=0;
 const fetcher:typeof fetch=async()=>{calls++;return new Response(fixture);};
 for(const text of ['где мой заказ орто париси','орто париси test@example.com','do you have Orto Parisi']){
  const answer=await onlineFragranceGuide(text,'ru',data,state,undefined,fetcher);
  assert.equal(answer.bottleOptions,undefined);
 }
 const answer=await onlineFragranceGuide('maison crivel','ru',data,state,undefined,fetcher);
 assert.deepEqual(answer.choices,['Maison Crivelli','Maison Crivelly']);
 const picked=await onlineFragranceGuide('Maison Crivelli','ru',data,answer.followup,undefined,fetcher);
 assert.match(picked.text,/Maison Crivelli.*цвета или формы/u);
 assert.equal(calls,0);
});
