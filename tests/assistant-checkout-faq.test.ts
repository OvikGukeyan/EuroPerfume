import {test} from 'node:test';
import {strict as a} from 'node:assert';
import {faq} from '../src/shared/lib/store-assistant';
import {isGiftCampaignQuestion} from '../src/shared/lib/assistant-checkout-faq';

for(const lang of ['ru','de'] as const){
 const ru=lang==='ru';
 const combined=ru?'У меня товары на 105 €, списываю 1000 баллов. Будет бесплатная доставка по Германии и подарок Persian Gold?':'Ich habe 105 € Warenwert und löse 1000 Punkte ein. Bekomme ich kostenlosen Versand und das Persian-Gold-Geschenk?';
 const plain=ru?'Дадут ли Persian Gold в подарок?':'Wie bekomme ich das Persian-Gold-Geschenk?';
 test(lang+': different thresholds for gift and free delivery on the same basket',()=>{
  const answer=faq(combined,lang,'eligible')!;
  a.match(answer.text,ru?/по Германии: бесплатно/:/nach Deutschland: kostenlos/);
  a.match(answer.text,/95\s*€/);
  a.match(answer.text,ru?/Порог не выполнен/:/Wertgrenze ist nicht erreicht/);
  const boundary=faq(combined.replace('105','110'),lang,'eligible')!;
  a.match(boundary.text,ru?/Порог выполнен/:/Wertgrenze ist erreicht/);
  a.match(boundary.text,ru?/подтвердятся при оформлении/:/bestätigt der Checkout/);
  const overseas=faq(combined.replace('Германии','Франции').replace('Versand','Versand nach Frankreich'),lang)!;
  a.match(overseas.text,ru?/только к Германии/:/nur für Deutschland/);
  a.match(overseas.text,/95\s*€/);
 });
 test(lang+': minimum uses regular prices even when current sale price is lower',()=>{
  const got=faq(ru?'Товар стоил 23 €, сейчас по акции 18 €. Минимальный заказ проходит?':'Regulär 23 €, im Angebot 18 €. Ist der Mindestbestellwert erreicht?',lang)!;
  a.match(got.text,/20\s*€/);
  a.match(got.text,ru?/считаем 23/:/Es zählen 23/);
 });
 test(lang+': live gift state and uncertainty are clearly distinct',()=>{
  const got=(state?:'eligible'|'exhausted'|'off')=>faq(plain,lang,state)!.text;
  a.match(got(),ru?/первых 6 подходящих/:/ersten 6 berechtigten/);
  a.match(got(),ru?/подтвердятся при оформлении/:/bestätigt der Checkout/);
  a.match(got('exhausted'),ru?/уже распределены/:/bereits vergeben/);
  a.match(got('off'),ru?/^Сейчас акция The Persian Gold не действует/:/^Die Aktion The Persian Gold ist derzeit nicht aktiv/);
  a.doesNotMatch(got('off'),/100\s*€|5\s*(?:мл|ml)|первых|ersten/);
  const closed=faq(combined.replace('105','110'),lang,'off')!;
  a.ok(closed.text.startsWith(got('off')));
  a.match(closed.text,ru?/по Германии: бесплатно/:/nach Deutschland: kostenlos/);
  a.match(closed.text,ru?/100 баллов/:/100 Punkte/);
  a.doesNotMatch(closed.text,/Порог выполнен|Wertgrenze ist erreicht|Для подарка нужно|Für das Geschenk sind/);
  a.equal(isGiftCampaignQuestion(ru?'Есть The Persian Gold 5 мл купить отдельно, не подарок?':'Kann ich The Persian Gold 5 ml separat kaufen?'),false);
  a.equal(faq(ru?'Хочу подобрать аромат в подарок маме':'Ich suche einen Duft als Geschenk für meine Mutter',lang),null);
 });
}
