import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {createElement} from "react";
import {renderToStaticMarkup} from "react-dom/server";
import {render} from "@react-email/render";
import {UserVerificationTemplate} from "../src/shared/components/shared/email-templates/user-verification";
import {PasswordResetTemplate} from "../src/shared/components/shared/email-templates/password-reset";
import {PayOrderTemplate} from "../src/shared/components/shared/email-templates/pay-order";
import {TrackingNotificationTemplate} from "../src/shared/components/shared/email-templates/tracking-notification-template";
import {OrderSuccessTemplate} from "../src/shared/components/shared/email-templates/order-success";
import {WelcomeEditorial} from "../src/shared/components/shared/email-templates/welcome-editorial";
import {EditorialNewsletter} from "../src/shared/components/shared/email-templates/editorial-newsletter";
import {PallasPromoNewsletter} from "../src/shared/components/shared/email-templates/pallas-promo-newsletter";
import {LegacyNewsletterRewardTemplate, NewsletterConsentTemplate} from "../src/shared/components/shared/email-templates/newsletter-consent";
import {buildJardinMail} from "../src/shared/lib/jardin-mail";
function checkGerman(label:string,html:string,phrases:string[]){
 for(const phrase of phrases)assert.ok(html.includes(phrase),`${label} missing ${phrase}`);
 assert.doesNotMatch(html,/[А-Яа-яЁёІіЇїЄє]/,`${label} contains Cyrillic`);
}
checkGerman("verification",renderToStaticMarkup(createElement(UserVerificationTemplate,{code:"TESTCODE",locale:"de"})),["Bitte bestätige","E-Mail-Adresse"]);
checkGerman("verified newsletter opt-in",renderToStaticMarkup(createElement(UserVerificationTemplate,{code:"TESTCODE",locale:"de",marketingOptIn:true})),["E-Mail und Newsletter bestätigen","gesonderte Einwilligung"]);
const russian=renderToStaticMarkup(createElement(UserVerificationTemplate,{code:"TESTCODE",locale:"ru",marketingOptIn:true}));
assert.match(russian,/Подтвердите адрес электронной почты/);
assert.match(russian,/Подтвердить email и подписку/);
assert.match(russian,/добровольно выбрали/);
assert.doesNotMatch(renderToStaticMarkup(createElement(UserVerificationTemplate,{code:"TESTCODE",locale:"de",marketingOptIn:false})),/Mit dem Klick bestätigst du sowohl/);
checkGerman("password",renderToStaticMarkup(createElement(PasswordResetTemplate,{code:"TESTCODE"})),["Passwort zurücksetzen","Neues Passwort"]);
checkGerman("payment",renderToStaticMarkup(createElement(PayOrderTemplate,{orderId:99,totalAmount:40,paymentUrl:"https://example.invalid/pay"})),["Zahlung zu Bestellung","40"]);
checkGerman("tracking",renderToStaticMarkup(createElement(TrackingNotificationTemplate,{orderId:99,trackingNumber:"12345"})),["Versandinformationen","Sendungsverfolgung"]);
const shipmentMarkup = (stage?: "prepared" | "in_transit" | "delivered") =>
 renderToStaticMarkup(createElement(TrackingNotificationTemplate,{
  orderId:99,trackingNumber:"12345&x=1",stage,items:[{name:"Sample fragrance",quantity:2}]
 }));
const preparedShipment=shipmentMarkup();
assert.match(preparedShipment,/assets\/ep-lifecycle-editorial-masthead\.png/);
assert.match(preparedShipment,/piececode=12345%26x%3D1/);
assert.equal((preparedShipment.match(/>✓<\/span>/g)||[]).length,1);
assert.match(preparedShipment,/möglicherweise noch nicht übernommen/);
assert.match(preparedShipment,/Sample fragrance/);
assert.doesNotMatch(preparedShipment,/#FFF0BB|#FFE28A|#DCF3DE|DHL hat die Zustellung bestätigt|DHL hat Ihre Sendung übernommen/i);
const transitShipment=shipmentMarkup("in_transit");
assert.match(transitShipment,/DHL hat Ihre Sendung übernommen/);
assert.equal((transitShipment.match(/>✓<\/span>/g)||[]).length,2);
const deliveredShipment=shipmentMarkup("delivered");
assert.equal((deliveredShipment.match(/>✓<\/span>/g)||[]).length,3);
assert.match(deliveredShipment,/DHL hat die Zustellung bestätigt/);
assert.doesNotMatch(deliveredShipment,/Zustelloptionen bei DHL prüfen/);
const pricing={version:1 as const,country:"DEU",capturedAt:"2026-11-21T12:00:00.000Z",policy:{mode:"exempt" as const,rateBasisPoints:0},subtotalGrossCents:6000,shippingGrossCents:0,discountGrossCents:600,loyaltyDiscountCents:500,totalGrossCents:4900,lines:[{productId:1,variationId:null,title:"Test Parfum",quantity:1,onTap:false,grossCents:6000}]};
checkGerman("order",renderToStaticMarkup(createElement(OrderSuccessTemplate,{orderId:99,orderDate:"21.11.2026",total:49,items:[],pricing})),["Bestelldetails","EURO PERFUME CLUB Punkte","49.00"]);
const source=(path:string)=>readFileSync(new URL("../"+path,import.meta.url),"utf8");
assert.match(source("src/app/actions.ts"),/EURO PERFUME — E-Mail-Adresse bestätigen/);
assert.match(source("src/app/actions.ts"),/EURO PERFUME — Bestellbestätigung/);
assert.match(source("src/app/actions.ts"),/EURO PERFUME — Passwort zurücksetzen/);
assert.match(source("src/app/api/auth/resend-verification/route.ts"),/EURO PERFUME — E-Mail bestätigen/);
assert.match(source("src/app/api/admin/marketing-campaigns/route.ts"),/const subject=campaign.subjectDe/);
assert.match(source("src/app/api/admin/marketing-campaigns/route.ts"),/const body=campaign.bodyDe/);
assert.match(source("src/shared/server-lib/registration-consent.tsx"),/const locale='de';const ru=false/);
assert.match(source("src/shared/server-lib/welcome-offer-mail.tsx"),/const ru=false,locale="de"/);
console.log("German customer email templates, campaign language and subjects: PASS (rendered/static, no emails sent).");

const exampleOptOut="https://euro-perfume-inky.vercel.app/de/newsletter/leave?token=TEST_ONLY";
const welcome=renderToStaticMarkup(createElement(WelcomeEditorial,{code:"WELCOME10",expiry:new Date("2027-01-19T13:00:00Z"),unsubscribeUrl:exampleOptOut}));
for(const s of ["data-ep-mail=\"editorial\"","WELCOME10","Petit Matin","/de/product/356","Secret Parfum Box","/de/product/251","Newsletter abbestellen",exampleOptOut])assert.ok(welcome.includes(s),s);
const testBase="https://euro-perfume-inky.vercel.app";
const syntheticToken="TEST+ONLY&NO_SEND";
const encoded=encodeURIComponent(syntheticToken);
const legal={privacyUrl:`${testBase}/de/data-protection`,impressumUrl:`${testBase}/de/impressum`};
const confirmUrl=`${testBase}/de/newsletter?token=${encoded}`;
const consentOptOut=`${testBase}/de/newsletter?unsubscribe=${encoded}`;
const paymentUrl="https://example.invalid/pay?reference=fixture&token=not-real";
const cases=[
 ["verification",createElement(UserVerificationTemplate,{code:syntheticToken,locale:"de",marketingOptIn:false}),[`/api/auth/verify?code=${encoded}`,"&amp;locale=de","24 Stunden", "nicht zum Newsletter"]],
 ["verification RU",createElement(UserVerificationTemplate,{code:syntheticToken,locale:"ru",marketingOptIn:true}),[`/api/auth/verify?code=${encoded}`,"&amp;locale=ru","добровольно выбрали"]],
 ["password",createElement(PasswordResetTemplate,{code:syntheticToken}),[`${testBase}/de/reset/${encoded}`,"Neues Passwort festlegen"]],
 ["payment",createElement(PayOrderTemplate,{orderId:99,totalAmount:40,paymentUrl}),[paymentUrl.replace("&","&amp;"),"Zur sicheren Zahlung"]],
 ["consent",createElement(NewsletterConsentTemplate,{locale:"de",marketingCopy:"TEST Consent copy",confirmUrl,unsubscribeUrl:consentOptOut,...legal}),[confirmUrl,consentOptOut,"48 Stunden","TEST Consent copy"]],
 ["reward",createElement(LegacyNewsletterRewardTemplate,{code:"EP15-TEST",expires:"24.12.2026",accountUrl:`${testBase}/de/profile`,unsubscribeUrl:exampleOptOut,...legal}),["EP15-TEST","24.12.2026","Newsletter abbestellen",exampleOptOut,`${testBase}/de/profile`]],
 ["Pallas",createElement(PallasPromoNewsletter,{unsubscribeUrl:exampleOptOut}),["5 мл в подарок к заказу от 100 €","5 ml gratis ab 100 €","ARGOSPALLASATHENEPERFUMEBOTTLEFRONTVIEW100ML",exampleOptOut,`${testBase}/ru`,`${testBase}/de`]],
 ["DHL",createElement(TrackingNotificationTemplate,{orderId:99,trackingNumber:"12345&x=1",stage:"in_transit",items:[{name:"Sample fragrance",quantity:2}]}),["piececode=12345%26x%3D1","Sample fragrance"]],
 ["order",createElement(OrderSuccessTemplate,{orderId:99,orderDate:"21.11.2026",total:49,items:[],pricing}),["EP-000099","Test Parfum","49.00","mailto:europerfumeshop@gmail.com"]],
 ["generic newsletter",createElement(EditorialNewsletter,{subject:"Neue Düfte",body:"TEST <img>",unsubscribeUrl:exampleOptOut}),["TEST &lt;img&gt;",exampleOptOut]],
 ["welcome",createElement(WelcomeEditorial,{code:"WELCOME10",expiry:new Date("2027-01-19T13:00:00Z"),unsubscribeUrl:exampleOptOut}),["WELCOME10","/de/product/356","Newsletter abbestellen",exampleOptOut]],
] as const;
async function verifyReactEmailRender(){
for(const [kind,element,values] of cases){
 const html=await render(element);
 const plain=await render(element,{plainText:true});
 assert.match(html,/ep-lifecycle-editorial-masthead\.png/,`${kind}: missing hosted black-on-white masthead`);
 assert.match(html,/#202124/i,`${kind}: charcoal surface`);
 if(kind!=="order"&&kind!=="generic newsletter"){
  assert.match(html,/<td[^>]*background-color:#(?:fff|ffffff)[^>]*border-radius:(?:26|999)px/i,`${kind}: white pill`);
 }
 assert.doesNotMatch(html,/<script\b|src="data:|#d4ad74|#61543f|#fff0bb|#ffe28a|#dcf3de/i,`${kind}: legacy colors or scripts`);
 for(const value of values)assert.ok(html.includes(value),`${kind} missing ${value}`);
 assert.ok(plain.trim(),`${kind}: missing plain-text fallback`);
}
console.log("React Email rendered monochrome transactional/marketing fixtures: PASS (static, no provider sends).");
}
void verifyReactEmailRender().catch(error=>{console.error(error);process.exitCode=1;});

const changedPick=renderToStaticMarkup(createElement(WelcomeEditorial,{code:"WELCOME10",expiry:new Date("2027-01-19"),unsubscribeUrl:exampleOptOut,picks:[{id:7,title:"Replacement",alt:"Bottle",image:"https://example.invalid/bottle.png"}]}));
assert.match(changedPick,/product\/7/);
assert.match(changedPick,/WELCOME10/);
assert.doesNotMatch(changedPick,/product\/356/);
const editorialNews=renderToStaticMarkup(createElement(EditorialNewsletter,{subject:"Neue Düfte",body:"Erste Zeile\nZweite Zeile <img>",unsubscribeUrl:exampleOptOut}));
assert.match(editorialNews,/Zweite Zeile &lt;img&gt;/);
assert.ok(editorialNews.includes(exampleOptOut));
for(const percentage of [5,10,15] as const){
 const mail=buildJardinMail({code:"JARDIN-TEST-ONLY",percentage,origin:"https://euro-perfume-inky.vercel.app"});
 assert.match(mail.html,/#202124/);
 assert.match(mail.html,/\/jardin\/email-butterfly-garden\.jpg/);
 assert.ok(mail.html.includes(`Dein Gutschein: ${percentage} % Rabatt`));
 assert.match(mail.html,/Du hast einen Schmetterling gefangen/);
 assert.match(mail.html,/JARDIN-TEST-ONLY/);
 const voucher = "https://euro-perfume-inky.vercel.app/de/jardin-gutschein";
 assert.ok(mail.html.includes(`href="${voucher}"`));
 assert.ok(mail.html.includes("Code im Shop öffnen"));
 assert.ok(mail.text.includes(`Code im Shop öffnen: ${voucher}`));
 assert.doesNotMatch(mail.html, /<script|onclick|navigator\.clipboard|jardin-gutschein[?#]/i);
 assert.match(mail.html,/Ohne Ablaufdatum/);
 assert.doesNotMatch(mail.html,/Beliebte Düfte|Newsletter abbestellen/);
 assert.ok(mail.text.includes(`${percentage} % Rabatt`));
}
console.log("Editorial email: palette, independent Vercel URLs, replaceable recommendations and unchanged coupon/opt-out: PASS.");

const editorRoute=source("src/app/api/admin/welcome-editorial/route.ts");
for(const phrase of ["UserRole.ADMIN","request.headers.get(\"origin\")","saveWelcomeEditorialPick"])assert.ok(editorRoute.includes(phrase));
assert.doesNotMatch(editorRoute,/sendEmail|send_next|promoCode|marketingDelivery/);
const editorialDb=source("supabase/migrations/20261221085500_welcome_email_editorial_pick.sql");
assert.match(editorialDb,/ENABLE ROW LEVEL SECURITY/);
assert.match(editorialDb,/FROM PUBLIC, anon, authenticated, service_role/);
