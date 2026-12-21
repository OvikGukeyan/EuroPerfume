import {mkdirSync,writeFileSync} from "node:fs";
import {join,resolve} from "node:path";
import {createElement} from "react";
import {renderToStaticMarkup} from "react-dom/server";
import {buildLifecycleMail,lifecycleOrigin} from "../src/shared/lib/lifecycle-email";
import {buildJardinMail} from "../src/shared/lib/jardin-mail";
import {renderSubscriberNewsletter} from "../src/shared/lib/subscriber-newsletter-template";
import {OrderSuccessTemplate} from "../src/shared/components/shared/email-templates/order-success";
import {TrackingNotificationTemplate} from "../src/shared/components/shared/email-templates/tracking-notification-template";
import {UserVerificationTemplate} from "../src/shared/components/shared/email-templates/user-verification";
import {EditorialNewsletter} from "../src/shared/components/shared/email-templates/editorial-newsletter";

const out=resolve(process.argv[2]??"/tmp/ep-editorial-mail-fixtures");
mkdirSync(out,{recursive:true});
const fixtureProduct={id:514,brand:"Serge Lutens",name:"Chergui"};
const fixtureOther={id:100001,brand:"Maison Exemple",name:"Fictional product"};
const unsubscribe=lifecycleOrigin+"/de/newsletter/leave?token=fixture-only";
const fixtures:Record<string,string>={
 "restock-de":buildLifecycleMail("restock","de",[fixtureProduct]).html,
 "restock-ru":buildLifecycleMail("restock","ru",[fixtureOther]).html,
 "cart-ru":buildLifecycleMail("cart","ru",[fixtureOther]).html,
 "jardin-de":buildJardinMail({origin:lifecycleOrigin,code:"JARDIN-TEST-ONLY",percentage:10,test:true}).html,
 "subscriber-de":renderSubscriberNewsletter("EPDEC10-"+"0".repeat(20),"fixture-only"),
 "order-de":renderToStaticMarkup(createElement(OrderSuccessTemplate,{orderId:9999,orderDate:"21.12.2026",total:40,items:[]})),
 "dhl-de":renderToStaticMarkup(createElement(TrackingNotificationTemplate,{orderId:9999,trackingNumber:"FIXTURE-ONLY",stage:"in_transit",items:[{name:"Fictional product",quantity:1}]})),
 "account-ru":renderToStaticMarkup(createElement(UserVerificationTemplate,{code:"FIXTURE-ONLY",locale:"ru"})),
 "newsletter-de":renderToStaticMarkup(createElement(EditorialNewsletter,{subject:"Neu bei EURO PERFUME",body:"Dies ist eine interne Designvorschau.",unsubscribeUrl:unsubscribe})),
};
for(const [name,html] of Object.entries(fixtures))writeFileSync(join(out,name+".html"),html);
console.log(out,Object.keys(fixtures).length+" synthetic HTML files, no email sent");
