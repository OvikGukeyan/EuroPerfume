import {compareBrandProducts,isOrderableBrandDecant,hasDefaultBrandOrder} from '../src/shared/lib/brand-listing-order';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { publicBottle, withBottleOptions, fragranceName } from '../src/shared/lib/full-bottle';
import { cataloguePrice } from '../src/shared/lib/catalogue-price';
import { canOrderQuantity } from '../src/shared/lib/orderability';

// Existing examples assert the pre-VAT amounts; pin their clock so the release date cannot break them.
const beforeVat = Date.parse('2026-12-30T12:00:00Z');
const row=(id:number,ml:number,price:number)=>({id,volume:String(ml),price,imageUrl:[`https://example.com/${id}.png`],stockPieces:0,available:true,allowBackorder:true});
test('bottle-only canonical SKU remains selectable together with its child; IDs and photos survive',()=>{
 const parent={...row(656,100,125.5),name:'Gran Ballo · Originalflakon 100 ml',productGroupId:31,fullBottles:[row(657,30,60)]};
 const p=withBottleOptions(parent);
 assert.equal(p.name,'Gran Ballo');
 assert.deepEqual(p.bottles.map(b=>[b.id,b.ml,b.image]),[[657,30,'https://example.com/657.png'],[656,100,'https://example.com/656.png']]);
 assert.equal(p.price,125.5);
 assert.equal(cataloguePrice({...p,productGroup:{onTap:false}},false,beforeVat).effective,60);
});
test('Guidance general card uses decant price; bottle section never uses decant price',()=>{
 const p={price:5,available:true,productGroup:{onTap:true},bottles:[publicBottle(row(586,100,350)),publicBottle(row(800,50,200))]};
 assert.equal(cataloguePrice(p,false,beforeVat).effective,11);
 assert.equal(cataloguePrice(p,true,beforeVat).effective,200);
 assert.equal(cataloguePrice(p,true,beforeVat).bottle?.id,800);
});
test('zero-stock supplier volume stays visible and orderable',()=>{
 const b=row(599,125,250);assert.equal(publicBottle(b).available,true);
 assert.equal(canOrderQuantity({...b,bottleParentId:598},1),true);
 assert.equal(canOrderQuantity({...b,bottleParentId:598},1,42),false);
});
test('minimum reflects each actual promotion without changing base price',()=>{
 const a={...publicBottle(row(1,50,100)),discountPrice:90};
 const b={...publicBottle(row(2,100,150)),discountPrice:80};
 const result=cataloguePrice({price:100,available:true,productGroup:{onTap:false},bottles:[a,b]},false,beforeVat);
 assert.equal(result.bottle?.id,2);assert.equal(result.effective,80);assert.equal(result.regular,150);
});
test('version names are preserved, only explicit imported size suffix is removed',()=>{
 assert.equal(fragranceName('Guidance 46 · Originalflakon 100 ml'),'Guidance 46');
 assert.equal(fragranceName('Layton Exclusif'),'Layton Exclusif');
});

test('tile volume and litre price follow the priced bottle, including promotions',()=>{
 const small=publicBottle(row(1,50,154.85));
 const large={...publicBottle(row(2,100,200)),discountPrice:130};
 const product={price:5,available:true,productGroup:{onTap:true},bottles:[small,large]};
 const decant=cataloguePrice(product,false,beforeVat);
 assert.equal(decant.volumeMl,2);
 assert.equal(decant.pricePerLitre,5500);
 const bottle=cataloguePrice(product,true,beforeVat);
 assert.equal(bottle.bottle?.id,2);
 assert.equal(bottle.volumeMl,100);
 assert.equal(bottle.pricePerLitre,1300);
 const standalone=cataloguePrice({...product,productGroup:{onTap:false},bottles:[small]},false,beforeVat);
 assert.equal(standalone.volumeMl,50);
 assert.equal(standalone.pricePerLitre,3097);
});

const brandFixture=(id:number,day:number,onTap:boolean,available=true)=>({id,createdAt:new Date(Date.UTC(2026,10,day)),available,bottleParentId:null,stockPieces:0,stockMl:0,productGroup:{onTap}});
test('brand listing gives available decants precedence and sorts both groups newest first',()=>{
 const enabledUntracked=brandFixture(30,1,true);
 const unavailableDecant=brandFixture(29,27,true,false);
 const bottle=brandFixture(28,28,false);
 const equalTimeNewer=brandFixture(31,1,true);
 assert.equal(isOrderableBrandDecant(enabledUntracked),true);
 assert.equal(isOrderableBrandDecant(unavailableDecant),false);
 assert.equal(isOrderableBrandDecant({...enabledUntracked,saleBottleOnly:true}),false);
 const rows=[bottle,enabledUntracked,unavailableDecant,equalTimeNewer];
 assert.deepEqual([...rows].sort((a,b)=>compareBrandProducts(a,b)).map(x=>x.id),[31,30,28,29]);
 assert.deepEqual([...rows].sort((a,b)=>compareBrandProducts(a,b,true)).map(x=>x.id),[28,29,31,30]);
});
test('default brand priority is applied prior to the page boundary; manual sorting wins',()=>{
 const rows=[...Array.from({length:27},(_,i)=>brandFixture(i+10,27,false)),brandFixture(1,1,true),brandFixture(2,2,true)];
 const all=[...rows].sort((a,b)=>compareBrandProducts(a,b));
 assert.deepEqual(all.slice(0,24).slice(0,2).map(x=>x.id),[2,1]);
 assert.equal(all.slice(24).some(isOrderableBrandDecant),false);
 assert.equal(new Set(all.map(x=>x.id)).size,rows.length);
 assert.equal(hasDefaultBrandOrder([221],{}),true);
 assert.equal(hasDefaultBrandOrder([221,170],{}),true);
 assert.equal(hasDefaultBrandOrder([221],{price:'asc'}),false);
 assert.equal(hasDefaultBrandOrder([221],{name:'asc'}),false);
 assert.equal(hasDefaultBrandOrder(undefined,{}),false);
});
