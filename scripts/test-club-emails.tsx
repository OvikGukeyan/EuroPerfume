import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {createElement} from "react";
import {renderToStaticMarkup} from "react-dom/server";
import {UserVerificationTemplate} from "../src/shared/components/shared/email-templates/user-verification";
import {PasswordResetTemplate} from "../src/shared/components/shared/email-templates/password-reset";
import {PayOrderTemplate} from "../src/shared/components/shared/email-templates/pay-order";
import {TrackingNotificationTemplate} from "../src/shared/components/shared/email-templates/tracking-notification-template";
import {OrderSuccessTemplate} from "../src/shared/components/shared/email-templates/order-success";
import {WelcomeEditorial} from "../src/shared/components/shared/email-templates/welcome-editorial";
import {EditorialNewsletter} from "../src/shared/components/shared/email-templates/editorial-newsletter";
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
assert.match(preparedShipment,/assets\/logo\.png/);
assert.match(preparedShipment,/piececode=12345%26x%3D1/);
assert.match(preparedShipment,/#FFF0BB/i);
assert.match(preparedShipment,/möglicherweise noch nicht übernommen/);
assert.match(preparedShipment,/Sample fragrance/);
assert.doesNotMatch(preparedShipment,/#DCF3DE|DHL hat die Zustellung bestätigt|DHL hat Ihre Sendung übernommen/i);
const transitShipment=shipmentMarkup("in_transit");
assert.match(transitShipment,/DHL hat Ihre Sendung übernommen/);
assert.doesNotMatch(transitShipment,/#DCF3DE/i);
const deliveredShipment=shipmentMarkup("delivered");
assert.match(deliveredShipment,/#DCF3DE/i);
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
for(const s of ["editorial-noir","WELCOME10","Petit Matin","/de/product/356","Secret Parfum Box","/de/product/251","Newsletter abbestellen",exampleOptOut])assert.ok(welcome.includes(s),s);
const changedPick=renderToStaticMarkup(createElement(WelcomeEditorial,{code:"WELCOME10",expiry:new Date("2027-01-19"),unsubscribeUrl:exampleOptOut,picks:[{id:7,title:"Replacement",alt:"Bottle",image:"https://example.invalid/bottle.png"}]}));
assert.match(changedPick,/product\/7/);
assert.match(changedPick,/WELCOME10/);
assert.doesNotMatch(changedPick,/product\/356/);
const editorialNews=renderToStaticMarkup(createElement(EditorialNewsletter,{subject:"Neue Düfte",body:"Erste Zeile\nZweite Zeile <img>",unsubscribeUrl:exampleOptOut}));
assert.match(editorialNews,/Zweite Zeile &lt;img&gt;/);
assert.ok(editorialNews.includes(exampleOptOut));
for(const percentage of [5,10,15] as const){
 const mail=buildJardinMail({code:"JARDIN-TEST-ONLY",percentage,origin:"https://euro-perfume-inky.vercel.app"});
 assert.match(mail.html,/#202123/);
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
