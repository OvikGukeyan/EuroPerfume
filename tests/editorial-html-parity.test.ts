import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {readFileSync} from "node:fs";
import test from "node:test";
import {buildLifecycleMail,lifecycleOrigin,type LifecycleLocale} from "../src/shared/lib/lifecycle-email";
import {buildJardinMail} from "../src/shared/lib/jardin-mail";
import {editorialCta,editorialMastheadPath} from "../src/shared/lib/editorial-email";

type Message={subject:string;text:string;html:string};
type Builders={buildLifecycleMail:typeof buildLifecycleMail;buildJardinMail:typeof buildJardinMail};
export const parityCases=({buildLifecycleMail,buildJardinMail}:Builders):Record<string,Message>=>{
 const products=[{id:514,brand:"Serge Lutens",name:"Chergui"},{id:57,name:"Example & notes",brand:"Example",image:"/assets/fixture.png"}];
 const picks=[{id:57,brand:"Example",name:"Test fragrance",image:"https://thgjecpmxhqwfoknvjiu.supabase.co/storage/v1/object/public/images/fixture.png"}];
 const offer={code:"JARDIN-TEST-ONLY",percentage:10 as const,origin:lifecycleOrigin,products:picks};
 const result:Record<string,Message>={
  jardinRequested:buildJardinMail(offer),
  jardinSubscribed:buildJardinMail({...offer,unsubscribeUrl:lifecycleOrigin+"/de/newsletter/leave?token=fictional"}),
  jardinTest:buildJardinMail({...offer,test:true,testCopyUrl:lifecycleOrigin+"/de/jardin-gutschein?fixture=offline"}),
 };
 for(const locale of ["de","ru"] as LifecycleLocale[]){
  result["cart_"+locale]=buildLifecycleMail("cart",locale,products);
  result["restock_"+locale]=buildLifecycleMail("restock",locale,[products[0]]);
  result["bottle_"+locale]=buildLifecycleMail("restock",locale,[{...products[0],bottleId:123}]);
 }
 return result;
};
const canonical=(message:Message)=>({
 subject:message.subject,
 textSha256:createHash("sha256").update(message.text).digest("hex"),
 links:[...new Set(Array.from(message.html.matchAll(/\bhref="([^"]+)"/g),v=>v[1].replace(/&amp;/g,"&")))].sort(),
});
test("Vercel lifecycle and Jardin preserve exact prior subjects, plain text, links and promo state",()=>{
 const actual=parityCases({buildLifecycleMail,buildJardinMail});
 const baseline=JSON.parse(readFileSync("tests/fixtures/editorial-email-content-baseline.json","utf8"));
 for(const [name,message] of Object.entries(actual)){
  assert.deepEqual(canonical(message),baseline[name],name);
  assert.equal((message.html.match(new RegExp(editorialMastheadPath,"g"))??[]).length,1,name);
  assert.match(message.html,/data-ep-mail="editorial"/);
 }
 assert(!actual.jardinRequested.html.includes("Beliebte Düfte"));
 assert(!actual.jardinRequested.html.includes("Newsletter abbestellen"));
 assert.match(actual.jardinSubscribed.html,/Newsletter abbestellen/);
 assert.match(actual.jardinTest.html,/Der Beispielcode ist nicht einlösbar/);
});
test("editorial CTA is accessible live text, even when images are unavailable",()=>{
 const cta=editorialCta({href:"https://fixture.example.test/page?x=1&y=2",label:"Weiter <klicken>"});
 assert.match(cta,/bgcolor="#ffffff"/);
 assert.match(cta,/color:#151515!important/);
 assert.match(cta,/>Weiter &lt;klicken&gt;<\/span>/);
 assert.match(cta,/href="https:\/\/fixture.example.test\/page\?x=1&amp;y=2"/);
 assert(!cta.includes("<img "));
});
