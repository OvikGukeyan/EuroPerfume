const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');const vm=require('node:vm');const path=require('node:path');const mod={exports:{}};vm.runInThisContext('(function(module){'+fs.readFileSync(path.join(__dirname,'../shopify-jardin-qa/theme/assets/ep-promo-client.js'),'utf8')+'\n})')(mod);const {controller}=mod.exports;
const client='840fc3e6-d8dc-4d81-9221-5166533fca0d', token='8f18f143-2505-4afe-b95f-366abebfd507';
const at=Date.now();
const host='euro-perfume-jardin-qa.myshopify.com';
const store=()=>{const m=new Map();return {getItem:k=>m.get(k),setItem:(k,v)=>m.set(k,v)}};
const res=(body,type='application/json')=>new Response(JSON.stringify(body),{headers:{'content-type':type}});
const held={state:'held',percentage:10,token,expiresAt:new Date(at+900000).toISOString()};
test('artwork alone, wrong storefront and bad response cannot produce a reward',async()=>{
 let calls=0;
 const ctrl=controller({host:'europerfume.eu',locale:'de',storage:store(),randomId:()=>client,request:async()=>{calls++;return res({state:'ready'})}});
 assert.equal(await ctrl.check(),false);assert.equal(calls,0);assert.equal((await ctrl.catch()).state,'inactive');
 const bad=controller({host,locale:'de',storage:store(),randomId:()=>client,request:async()=>res({state:'ready'},'text/html')});assert.equal(await bad.check(),false);
});
test('a different creative or reloaded page shares the same reserved token; no client-supplied tier',async()=>{
 const mem=store(), inputs=[];
 const request=async(path,init)=>{assert.equal(path,'/apps/ep-jardin');if(init.method==='GET')return res({state:'ready'});const body=JSON.parse(init.body);inputs.push(body);return res(body.action==='claim'?{state:'awarded',percentage:10,delivery:'not_sent'}:held)};
 const make=locale=>controller({host,locale,storage:mem,randomId:()=>client,request,clock:()=>at});
 const a=make('de');assert(await a.check());assert.deepEqual(await a.catch(),{state:'held',percentage:10,expiresAt:at+900000});
 assert.equal((await a.resume()).state,'expired');assert.equal(inputs.length,1);assert(a.markLogin());
 const b=make('ru');assert(await b.check());assert.deepEqual(await b.resume(),{state:'awarded',percentage:10,delivery:'not_sent'});
 assert.deepEqual(inputs,[{action:'catch',locale:'de',clientId:client},{action:'claim',locale:'ru',clientId:client,token}]);
 assert.equal(b.stored().token,undefined);
});
test('expired reservation is never silently replaced after sign-in',async()=>{
 const mem=store();let time=at,writes=0;
 const request=async(_path,init)=>init.method==='GET'?res({state:'ready'}):(writes++,res(held));
 const c=controller({host,locale:'en',storage:mem,request,randomId:()=>client,clock:()=>time});assert(await c.check());await c.catch();assert(c.markLogin());time=at+900001;assert.equal((await c.resume()).state,'expired');assert.equal(writes,1);
});
test('double click cannot dispatch twice while request is pending',async()=>{
 let resolve,post=0;const c=controller({host,locale:'en',storage:store(),randomId:()=>client,clock:()=>at,request:async(_p,i)=>i.method==='GET'?res({state:'ready'}):(post++,new Promise(r=>resolve=r))});await c.check();const first=c.catch();assert.equal((await c.catch()).state,'inactive');resolve(res(held));assert.equal((await first).state,'held');assert.equal(post,1);
});
