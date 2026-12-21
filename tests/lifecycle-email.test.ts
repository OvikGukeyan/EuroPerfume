import test from "node:test";
import assert from "node:assert/strict";
import {buildLifecycleMail,lifecycleOrigin,physicalLifecycleStock} from "../src/shared/lib/lifecycle-email";

test("cart copy makes only a same-browser promise; localized link and images are clean",()=>{
  const mail=buildLifecycleMail("cart","ru",[
    {id:123,name:"<Example>",brand:"A & B",image:"https://tracking.example/resolved.jpg"},
    {id:456,name:"A",brand:"B",image:"/assets/example.png"},
  ]);
  assert.match(mail.subject,/Ваша подборка/);
  assert.match(mail.html,/в том же браузере/);
  assert.match(mail.html,new RegExp(lifecycleOrigin+"/ru/checkout"));
  assert.match(mail.html,/\/ru\/product\/123/);
  assert.match(mail.html,/A &amp; B · &lt;Example&gt;/);
  assert(!mail.html.includes("tracking.example"));
  assert.match(mail.html,/ep-lifecycle-mail-header-taupe\.png/);
  assert.match(mail.html,/example\.png/);
  assert(!mail.html.includes("newsletter"));
});
test("restock is a single loud-and-clear product notice, not an offer",()=>{
  const item={id:123,name:"Sample",brand:"Perfumer",image:"https://thgjecpmxhqwfoknvjiu.supabase.co/storage/v1/object/public/images/example.jpg"};
  const mail=buildLifecycleMail("restock","de",[item]);
  assert.match(mail.html,/aria-label="Artikel ansehen"/);
  assert.match(mail.html,/ep-lifecycle-restock-cta-de-shopify[.]png" width="240" height="50" alt="Artikel ansehen"/);
  assert.match(mail.html,/bgcolor="#202123"/);
  assert.match(mail.html,/bgcolor="#2b2b2d"/);
  assert.match(mail.html,/bgcolor="#bfa98d"[^>]+background-image:linear-gradient\(#bfa98d,#bfa98d\)/);
  assert.match(mail.html,/background-color:#bfa98d/);
  assert.match(mail.html,/width="600" alt="EURO PERFUME"/);
  assert.match(mail.html,/ep-lifecycle-restock-header-shopify[.]png/);
  assert.doesNotMatch(mail.html,/#(?:4d4036|f4ede1|e8ddcb)|taupe/);
  assert.equal((mail.html.match(/\/de\/product\/123/g)??[]).length,1);
  assert.equal((mail.text.match(/\/de\/product\/123/g)??[]).length,1);
  assert(mail.html.indexOf("Perfumer · Sample") < mail.html.indexOf("Artikel ansehen"));
  assert(mail.text.indexOf("Perfumer · Sample") < mail.text.indexOf("Artikel ansehen"));
  assert.match(mail.html,/\/de\/product\/123/);
  assert.match(mail.text,/Dein Duft ist zurück/);
  assert.match(mail.text,/Artikel ansehen/);
  assert(!mail.text.includes("Rabatt"));
  assert.throws(()=>buildLifecycleMail("restock","de",[]));
  assert.throws(()=>buildLifecycleMail("restock","de",[item,{...item,id:124}]));
});
test("physical stock is not a backorder or a visible zero-stock product",()=>{
  const decant={available:true,bottleParentId:null,stockMl:0,stockPieces:3,productGroup:{onTap:true}};
  assert.equal(physicalLifecycleStock(decant),false);
  assert.equal(physicalLifecycleStock({...decant,stockMl:1}),false);
  assert.equal(physicalLifecycleStock({...decant,stockMl:2}),true);
  assert.equal(physicalLifecycleStock({...decant,available:false,stockMl:10}),false);
  assert.equal(physicalLifecycleStock({...decant,bottleParentId:1,stockPieces:1}),true);
  assert.equal(physicalLifecycleStock({...decant,bottleParentId:1,stockPieces:0,stockMl:10}),false);
});
