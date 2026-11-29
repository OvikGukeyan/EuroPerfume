import assert from "node:assert/strict";
import test from "node:test";
import { existsSync } from "node:fs";
import { matchStyleVariants, publicJewelryStyles, styles } from "../src/shared/lib/jewelry-preview";
const blank={q:"",category:"",size:"",material:"",color:"",max:""};
test("each listed SKU has a local supplier image and no SKU is published twice in the preview",()=>{
  const variants=styles.flatMap(s=>s.variants);
  assert.equal(variants.length,136);
  assert.equal(new Set(variants.map(v=>v.sku)).size,136);
  for(const v of variants) for(const image of v.photos) assert(existsSync("public"+image),image);
});
test("combined filters match individual SKUs, not disjoint traits in the same style",()=>{
  const style=styles.find(s=>s.id==="66838")!;
  assert.equal(matchStyleVariants(style,"de",{...blank,q:"Brille",color:"Violett",max:"10,29",at:0}).length,0);
  assert.deepEqual(matchStyleVariants(style,"de",{...blank,category:"sunglasses",material:"Metall",color:"Violett",max:"10,30",at:0}).map(v=>v.sku),["66838-241204"]);
  assert.equal(matchStyleVariants(style,"ru",{...blank,category:"rings"}).length,0);
  assert.equal(matchStyleVariants(style,"ru",{...blank,q:"66838-241204"})[0].retailBaseCents,1030);
});

test("public data includes only jewelry and cosmetic bags with consumer prices",async()=>{
  const {publicJewelryStyles}=await import("../src/shared/lib/jewelry-preview");
  assert.equal(publicJewelryStyles.length,60);
  assert.equal(publicJewelryStyles.flatMap(s=>s.variants).length,115);
  for (const s of publicJewelryStyles) for (const v of s.variants) {
    assert.ok(Object.keys(v).every(k=>["color","option","photos","sku","gtin","ringSize","retailBaseCents"].includes(k)));
    assert.ok(Number.isInteger(v.retailBaseCents)&&v.retailBaseCents>0);
  }
});

test("facets come from matching SKUs, split real materials, and never offer numbered colors",async()=>{
  const {jewelryFilterOptions}=await import("../src/shared/lib/jewelry-lookbook-filter");
  const {publicJewelryStyles}=await import("../src/shared/lib/jewelry-preview");
  const earrings=jewelryFilterOptions(publicJewelryStyles.filter(s=>!s.variants[0].photos[0].includes("/yw-")),"de",{...blank,category:"earrings"});
  assert.deepEqual(earrings.material,["Edelstahl","Meeresmuscheln","Strass","Zirkon"]);
  assert.deepEqual(earrings.color,["Goldfarben","Silberfarben"]);
  const narrowed=jewelryFilterOptions(publicJewelryStyles.filter(s=>!s.variants[0].photos[0].includes("/yw-")),"de",{...blank,category:"earrings",color:"Silberfarben"});
  assert.deepEqual(narrowed.size,["1,8 × 0,7 × 2"]);
  const glasses=jewelryFilterOptions(styles,"de",{...blank,category:"sunglasses"});
  assert.ok(glasses.color.includes("Violett"));
  assert.ok(!glasses.color.some(s=>s.includes("Variante")));
  assert.deepEqual(glasses.size,[]);
});

test("galleries use distinct variant photos without duplicating the hoop cover",()=>{
  const single=styles.find(s=>s.id==="80909")!.variants[0];
  assert.equal(single.photos.length,2);
  assert.equal(new Set(single.photos).size,single.photos.length);
  const geometric=styles.find(s=>s.id==="75769")!.variants;
  assert.equal(geometric.find(v=>v.sku==="0297408-118")!.photos.length,1);
  assert.ok(geometric.find(v=>v.sku==="0297408-188")!.photos.some(x=>x.includes("gold-packaging")));
});

test("real filter groups support any selected color but combine different groups on a matching SKU",()=>{
  const style=styles.find(s=>s.id==="66838")!;
  const ids=matchStyleVariants(style,"de",{...blank,category:"sunglasses",color:["Violett","Braun"],material:["Metall"]}).map(v=>v.sku);
  assert.deepEqual(ids,["66838-241204","66838-241205","66838-241214"]);
  assert.equal(matchStyleVariants(style,"de",{...blank,category:"sunglasses",color:["Violett","Braun"],material:["Edelstahl"]}).length,0);
});

test("category facets only show dimensions that distinguish items",async()=>{
  const {visibleJewelryFacets}=await import("../src/shared/lib/jewelry-lookbook-filter");
  const {publicJewelryStyles}=await import("../src/shared/lib/jewelry-preview");
  for(const category of ["sunglasses","bags","scarves"]) {
    assert.deepEqual(visibleJewelryFacets(styles,"ru",{...blank,category}),["color"]);
  }
  assert.deepEqual(visibleJewelryFacets(publicJewelryStyles,"de",{...blank,category:"earrings"}),["color","material","size"]);
  assert.deepEqual(visibleJewelryFacets(publicJewelryStyles,"de",{...blank,category:"cosmeticBags"}),["color","material","size"]);
});

test("catalog URL round-trip preserves category, query and multiple filters without SKU or pricing",async()=>{
  const {readJewelryFilters,jewelryFilterQuery}=await import("../src/shared/lib/jewelry-filter-url");
  const input={category:"sunglasses",q:"очки",color:["Фиолетовый","Коричневый","Баклажан","Фиолетовый"],sku:"66838-241204",max:"99",return:"https://example.org"};
  const parsed=readJewelryFilters(input,styles,"ru");
  const saved=jewelryFilterQuery(parsed);
  assert.deepEqual(saved,{category:"sunglasses",q:"очки",color:["Фиолетовый","Коричневый"]});
  assert.deepEqual(readJewelryFilters(saved,styles,"ru"),parsed);
  const style=styles.find(s=>s.id==="66838")!;
  assert.equal(matchStyleVariants(style,"ru",parsed)[0].sku,"66838-241204");
});

test("departments partition the full lookbook, keep filters scoped and round-trip on back links", async()=>{
  const {publicJewelryStyles}=await import("../src/shared/lib/jewelry-preview");
  const {readJewelryFilters,jewelryFilterQuery}=await import("../src/shared/lib/jewelry-filter-url");
  const all=readJewelryFilters({},publicJewelryStyles,"de");
  const cards=(f:typeof all)=>publicJewelryStyles.filter(s=>matchStyleVariants(s,"de",f).length).map(s=>s.id);
  const jewelry=readJewelryFilters({section:"jewelry"},publicJewelryStyles,"de");
  const accessories=readJewelryFilters({section:"accessories"},publicJewelryStyles,"de");
  assert.deepEqual(cards(all).slice(0,11),["75769","80909","16392","66633","63232","72837","73923","73924","62850","73862","68417"]);
  assert.deepEqual(cards(jewelry).slice(0,10),["75769","80909","66633","63232","72837","73923","73924","62850","73862","68417"]);
  assert.deepEqual(cards(accessories).sort(),["16392","71168","75695","75826"]);
  const selected=readJewelryFilters({section:"accessories",category:"cosmeticBags",color:["Weiß","Unsichtbar"]},publicJewelryStyles,"de");
  assert.deepEqual(jewelryFilterQuery(selected),{section:"accessories",category:"cosmeticBags",color:["Weiß"]});
  assert.deepEqual(cards(readJewelryFilters(jewelryFilterQuery(selected),publicJewelryStyles,"de")),["16392","71168"]);
  assert.deepEqual(cards(readJewelryFilters({section:"jewelry",category:"sunglasses"},publicJewelryStyles,"de")),cards(jewelry));
  assert.equal(readJewelryFilters({section:"foreign"},publicJewelryStyles,"ru").section,"");
});

test("ring size 17 preserves exact SKU and consumer pricing follows the Berlin VAT change",async()=>{
  const {publicJewelryStyles,accessoryPrice}=await import("../src/shared/lib/jewelry-preview");
  const {readJewelryFilters,jewelryFilterQuery}=await import("../src/shared/lib/jewelry-filter-url");
  const {visibleJewelryFacets}=await import("../src/shared/lib/jewelry-lookbook-filter");
  const state=readJewelryFilters({category:"rings",ringSize:"17"},publicJewelryStyles,"de");
  const ring=publicJewelryStyles.find(s=>s.id==="66633")!;
  assert.deepEqual(jewelryFilterQuery(state),{category:"rings",ringSize:["17"]});
  assert.deepEqual(visibleJewelryFacets(publicJewelryStyles,"de",state),["color","material","size","ringSize"]);
  const [picked]=matchStyleVariants(ring,"de",state);
  assert.equal(picked.sku,"0255256-185 17");
  assert.equal(picked.gtin,"8721199164114");
  assert.match(accessoryPrice(picked.retailBaseCents,"de",Date.parse("2026-12-31T22:59:59Z")),/11,25/);
  assert.match(accessoryPrice(picked.retailBaseCents,"de",Date.parse("2026-12-31T23:00:00Z")),/13,39/);
});

test("all known grey studio packshots share the white-background treatment, not lifestyle photos",async()=>{
  const {jewelryPhotoTone}=await import("../src/shared/lib/jewelry-photo-tone");
  for(const name of ["ring-heart","bangle-gold","bangle-silver","pendant-necklace","brooch-circle","brooch-animal","earrings-shell","earrings-ellipse","silver","gold","gold-packaging"]){
    assert.match(jewelryPhotoTone("/assets/jewelry-preview/"+name+".jpg"),/brightness/);
  }
  assert.equal(jewelryPhotoTone("/assets/jewelry-preview/bag-black-worn.jpg"),"");
  assert.equal(jewelryPhotoTone("/assets/jewelry-preview/pouch-white.jpg"),"");
  assert.equal(Math.min(255,Math.round(239*1.068)),255);
});


test("new categories retain their exact vendor variants and consumer prices",async()=>{
  const {publicJewelryStyles,accessoryPrice}=await import("../src/shared/lib/jewelry-preview");
  const clip=styles.find(s=>s.id==="59550")!;
  assert(!publicJewelryStyles.includes(clip));
  const anklet=publicJewelryStyles.find(s=>s.id==="68417")!;
  assert.equal(clip.category,"hairAccessories");
  assert.equal(anklet.category,"anklets");
  assert.deepEqual(clip.variants.map(v=>[v.gtin,v.retailBaseCents,v.photos[0]?.split("/").pop()]),[
    ["8721199029444",438,"clip-khaki.jpg"],
    ["8721199029451",438,"clip-coffee.jpg"],
  ]);
  assert.deepEqual(anklet.variants.map(v=>[v.gtin,v.retailBaseCents]),[["8720994073775",1238]]);
  assert.match(accessoryPrice(438,"de",Date.parse("2026-12-31T23:00:00Z")),/5,21/);
  assert.match(accessoryPrice(1238,"de",Date.parse("2026-12-31T23:00:00Z")),/14,73/);
});


test("every published style has verified bilingual facts and descriptive highlights",async()=>{
  const {jewelryProductFacts,jewelryHighlights}=await import("../src/shared/lib/jewelry-product-facts");
  for(const row of styles)for(const locale of ["ru","de"] as const){
    const facts=jewelryProductFacts(row.id,locale);
    assert(facts.length>=2,row.id);
    assert(jewelryHighlights(row.id,locale).length>0,row.id);
    assert.equal(new Set(facts.map(([k])=>k)).size,facts.length);
    for(const v of row.variants){
      assert.equal(new Set(v.photos).size,v.photos.length);
      assert.ok(v.gtin || row.category==="sunglasses",v.sku);
    }
  }
  assert.deepEqual(jewelryProductFacts("73924","de").find(x=>x[0]==="Gewicht laut Lieferant"),["Gewicht laut Lieferant","19,7 g"]);
});

test("supplier galleries retain unique source variants without cross-color packshots",()=>{
  const get=(id:string)=>styles.find(s=>s.id===id)!.variants;
  assert.deepEqual(get("73924")[0].photos.map(x=>x.split("/").pop()),[
    "brooch-animal.jpg","brooch-animal-worn.jpg","brooch-animal-worn-detail.jpg","brooch-animal-styled.jpg","brooch-animal-back.jpg",
  ]);
  assert.equal(get("73923")[0].photos.length,3);
  assert(get("66633").every(x=>x.photos.length===3));
  const [khaki,coffee]=get("59550");
  assert(khaki.photos.some(x=>x.endsWith("clip-khaki-worn.jpg")));
  assert(coffee.photos.some(x=>x.endsWith("clip-coffee-front.jpg")));
  assert(!khaki.photos.some(x=>x.includes("coffee")));
  assert(!coffee.photos.some(x=>x.includes("khaki")));
});

test("new models include reviewed exact options without changing public scope",async()=>{
  const {verifiedYehwangBatch1}=await import("../src/shared/lib/jewelry-yehwang-batch");
  assert.equal(verifiedYehwangBatch1.length,15);
  assert.equal(verifiedYehwangBatch1.flatMap(s=>s.variants).length,35);
  assert.equal(verifiedYehwangBatch1.flatMap(s=>s.variants.flatMap(v=>v.photos)).length,59);
  const earrings=verifiedYehwangBatch1.find(s=>s.id==="79750")!;
  assert.deepEqual(earrings.variants.map(v=>v.retailBaseCents),[1125,1125,1125]);
  assert.equal(earrings.variants.find(v=>v.gtin==="8721199276596")?.photos.length,2);
  assert.ok(!verifiedYehwangBatch1.some(x=>x.id==="72292"));
});

test("new charm category uses one-piece pricing and exact size for each selected variant",async()=>{
  const { verifiedYehwangBatch2 }=await import("../src/shared/lib/jewelry-yehwang-next");
  const {jewelryProductFacts}=await import("../src/shared/lib/jewelry-product-facts");
  const charm=verifiedYehwangBatch2.find(s=>s.id==="62343")!;
  assert.equal(charm.category,"charms");
  assert.deepEqual(charm.variants.map(v=>v.retailBaseCents),[488,438,688]);
  assert.equal(jewelryProductFacts(charm.id,"de","0255155-302").find(x=>x[0]==="Maße")?.[1],"1,85 × 1,65 × 2 cm");
  assert(!jewelryProductFacts(charm.id,"de","other").some(x=>x[0]==="Maße"));
});

test("third supplier batch retains exact jewelry SKUs, prices and photo variants", () => {
  const expected = {
    "70453": [["0219782-183",1238,2]],
    "74767": [["0219872-183",1488,3]],
    "80212": [["0219934-001",988,2]],
    "80213": [["0297704-358",1125,1],["0297704-738",1125,2],["0297704-008",1125,1]],
    "80768": [["0297321-188",1488,2],["0297321-118",1488,1]],
  };
  for (const [id, rows] of Object.entries(expected)) {
    const style = publicJewelryStyles.find(s => s.id === id)!;
    assert.deepEqual(style.variants.map(v=>[v.sku,v.retailBaseCents,v.photos.length]), rows);
    for (const v of style.variants) {
      assert.match(v.gtin!, /^\d{13}$/);
      assert.ok(v.photos.every(path=>path.includes("yw-y"+id+"-")));
    }
    const photos=style.variants.flatMap(v=>v.photos);
    assert.equal(new Set(photos).size,photos.length);
  }
});

test("fourth supplier batch keeps ring adjustment, exact colors and offer prices", () => {
  const expected = {
    "79780": [[875,1],[875,2],[875,2]],
    "80256": [[813,3]],
    "72356": [[488,2],[488,1]],
    "71049": [[875,2],[875,1]],
    "80277": [[988,2]],
    "80278": [[988,2]],
    "76174": [[1063,1],[1063,1],[1063,1],[1063,2]],
  };
  for (const [id, rows] of Object.entries(expected)) {
    const style = publicJewelryStyles.find(s => s.id === id)!;
    assert.deepEqual(style.variants.map(v=>[v.retailBaseCents,v.photos.length]), rows);
    for (const v of style.variants) {
      assert.match(v.gtin!, /^\d{13}$/);
      assert.ok(v.photos.every(path=>path.includes("yw-y"+id+"-")));
      assert.equal(v.ringSize,undefined);
    }
  }
});

test("fifth supplier batch uses the right sales units, colors and galleries", async () => {
  const {jewelryProductFacts}=await import("../src/shared/lib/jewelry-product-facts");
  const checks = {
    "79112": [[1375,2]],
    "80907": [[875,2]],
    "78858": [[988,2],[988,2]],
    "79394": [[1238,2],[1238,1]],
    "79777": [[1875,2],[1875,1],[1875,1]],
    "79779": [[1438,3],[1438,1]],
    "63887": [[1988,4],[1988,1]],
    "78836": [[988,1],[988,1],[988,3]],
    "79751": [[1625,3]],
    "75217": [[1238,2]],
    "73281": [[1238,1]],
    "70375": [[1188,2]],
    "69455": [[1238,2]],
  };
  for(const [id, expected] of Object.entries(checks)){
    const s=publicJewelryStyles.find(x=>x.id===id)!;
    assert.deepEqual(s.variants.map(v=>[v.retailBaseCents,v.photos.length]),expected);
    assert.ok(s.variants.every(v=>/^\d{13}$/.test(v.gtin!)&&v.photos.every(p=>p.includes("yw-y"+id+"-"))));
  }
  assert.deepEqual(jewelryProductFacts("80907","de").find(([k])=>k==="Lieferumfang"),["Lieferumfang","1 Stück"]);
  assert.deepEqual(jewelryProductFacts("78858","de").find(([k])=>k==="Lieferumfang"),["Lieferumfang","1 Paar"]);
});

test("sixth Yehwang batch preserves verified SKU identities, photo ownership, price and pack", async () => {
  const {jewelryProductFacts} = await import("../src/shared/lib/jewelry-product-facts");
  const expected = {
    "61051":[["0255090-072","8721199123555",625,3],["0255090-182","8721199077261",625,2]],
    "61159":[["0255116-152","8721199123678",488,2],["0255116-172","8721199123654",438,2],["0255116-182","8721199077544",438,2]],
    "71620":[["0255162-182","8721199123241",875,2]],
    "61177":[["0255132-002","8721199123838",625,2],["0255132-182","8721199077704",563,2]],
    "70377":[["0255372-182","8721199059939",1625,5]],
    "70380":[["0255376-182","8721199059960",1625,5]],
  };
  const allGtins = publicJewelryStyles.flatMap(s => s.variants).map(v => v.gtin).filter(Boolean);
  assert.equal(new Set(allGtins).size, allGtins.length);
  for (const [id, rows] of Object.entries(expected)) {
    const item = publicJewelryStyles.find(s => s.id === id)!;
    assert.deepEqual(item.variants.map(v => [v.sku, v.gtin, v.retailBaseCents, v.photos.length]), rows);
    for (const v of item.variants) {
      assert.ok(v.photos.every(p => p.includes(`yw-y${id}-${v.sku}-`)));
      const prefix = Array.from(v.gtin!.slice(0, 12), (digit, i) => Number(digit) * (i % 2 === 0 ? 1 : 3));
      assert.equal((10 - prefix.reduce((a, b) => a + b, 0) % 10) % 10, Number(v.gtin!.at(-1)));
    }
  }
  assert.deepEqual(jewelryProductFacts("70377","de").find(([k]) => k === "Lieferumfang"), ["Lieferumfang","Set aus 3 Broschen"]);
  assert.deepEqual(jewelryProductFacts("70380","ru").find(([k]) => k === "Комплектация"), ["Комплектация","Набор из 3 брошей"]);
  assert.deepEqual(jewelryProductFacts("61177","de","0255132-002").find(([k]) => k === "Maße"), ["Maße","1,7 × 1,65 × 2 cm"]);
  assert.deepEqual(jewelryProductFacts("61177","ru","0255132-182").find(([k]) => k === "Размеры"), ["Размеры","1,95 × 1,8 × 2 см"]);
  assert.ok(!publicJewelryStyles.some(s => s.id === "75515" || s.id === "22214"));
});
