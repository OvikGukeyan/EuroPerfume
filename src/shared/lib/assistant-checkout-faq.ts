import {SHOP_SETTINGS} from '../../config/shop';
import {calcTotlalAmountWithDelivery} from './calc-total-amount-with-delivery';
import {meetsMinimumOrder} from './minimum-order';
import {PERSIAN_GOLD_GIFT,qualifiesForPersianGold,type PersianGoldGiftState} from './persian-gold-gift';
import {MONTALE_GIFT,qualifiesForMontaleGift,type MontaleGiftState} from './montale-gift';
import {POINT_REDEMPTION_MAX_PERCENT} from './loyalty-arithmetic';
import type {Answer,Language} from './store-assistant';

const normalized=(q:string)=>q.toLowerCase().replace(/ß/g,'ss').replace(/ё/g,'е').normalize('NFD').replace(/[\u0300-\u036f]/g,'');
const ship=/(?:доставк|versand|lieferung|shipping)/u;
const points=/(?:балл|punkte|loyalty)/u;
const minimum=/(?:минимальн.{0,18}заказ|минимум.{0,14}заказ|mindestbestellwert|minimum order)/u;
const namedMontale=(q:string)=>/(?:mukhallat|mukhalat|мухаллат|мухалат)/u.test(q);
const namedPersian=(q:string)=>/(?:persian[ -]gold|персиан голд)/u.test(q);
export const isGiftCampaignQuestion=(q0:string)=>{
 const q=normalized(q0);
 if(/(?:не в подарок|не подарок|купить отдельно|separat kaufen|einzeln kaufen|kein geschenk|nicht als geschenk|buy separately)/u.test(q))return false;
 return (namedPersian(q)||namedMontale(q))&&/(?:подар|акци|geschenk|aktion|gratis|gift)/u.test(q) ||
 /(?:подар(?:ок|ка|ком)\s+(?:к|за|при)\s+заказ|geschenk\s+(?:zur|bei einer|zur jeder)\s+(?:bestellung|einkauf)|(?:подарок|geschenk|gift).{0,25}(?:от 100|[а-я ]+за 100|ab 100|from €?100))/u.test(q);
};
const free=/(?:бесплатн|kostenlos|versandkostenfrei|gratis|free shipping)/u;
const germany=/(?:германи|deutschland|germany|innerhalb de)/u;
const otherCountry=/(?:австри|нидерланд|франци|польш|бельги|итали|испани|за пределами|вне германи|не по германи|osterreich|niederland|frankreich|polen|belgien|italien|spanien|ausserhalb deutschlands|nicht nach deutschland|outside germany)/u;
const amounts=(q:string)=>[...q.matchAll(/(?<![\d.,])(\d{1,5})(?:[.,](\d{1,2}))?\s*(?:€|евро|eur(?:o)?\b)/giu)]
 .map(m=>100*Number(m[1])+Number((m[2]??'').padEnd(2,'0')));
const money=(c:number,lang:Language)=>new Intl.NumberFormat(lang==='ru'?'ru-RU':'de-DE',{style:'currency',currency:'EUR',maximumFractionDigits:c%100?2:0,minimumFractionDigits:c%100?2:0}).format(c/100).replace(/\u00a0/g,' ');

export function checkoutFaq(q0:string,lang:Language,giftState?:PersianGoldGiftState,montaleState?:MontaleGiftState):Answer|null{
 const q=normalized(q0), wantsShipping=ship.test(q), wantsPoints=points.test(q), wantsMinimum=minimum.test(q), wantsGift=isGiftCampaignQuestion(q);
 const relevant=wantsMinimum||wantsGift||(wantsShipping&&(wantsPoints||free.test(q)));
 if(!relevant)return null;
 const t=(ru:string,de:string)=>lang==='ru'?ru:de;
 const m=(c:number)=>money(c,lang);
 const min=SHOP_SETTINGS.MIN_ORDER_EUR, freeAt=SHOP_SETTINGS.FREE_DELIVERY_AMOUNT;
 const all=amounts(q);
 const spent=/(?:списыва[а-я]+|списать|трачу|использу[а-я]+|l[oö]se|einl[oö]sen|nutze|verwende)\s+(\d{1,6})\s*(?:балл[а-я]*|punkte)/u.exec(q)?.[1];
 const amountIsGoods=/(?:товар[а-я]*\s+на\s+\d|корзин[а-я]*\s+на\s+\d|\d(?:[.,]\d+)?\s*(?:€|евро|euro)\s*(?:warenwert|warenkorb)|(?:warenwert|warenkorb)\s*(?:von|fur|:)?\s*\d)/u.test(q);
 const quote=all.length===1&&amountIsGoods&&spent!==undefined&&!/(?:промокод|купон|gutschein|rabattcode|coupon|включая доставку|inkl\.? versand|после списания|nach punkteabzug|после скидок)/u.test(q)
   ?{goods:all[0],points:Number(spent)}:undefined;
 const reliableQuote=quote&&quote.points<=Math.floor(quote.goods*POINT_REDEMPTION_MAX_PERCENT/100)?quote:undefined;
 // Historical named Persian Gold questions retain their original answer. Generic
 // questions follow the active Montale campaign, with no public quantity/remaining counter.
 const montaleQuestion=namedMontale(q)||(!namedPersian(q)&&(montaleState==="eligible"||(montaleState==="exhausted"&&giftState!=="eligible")));
 const relevantState=montaleQuestion?montaleState:giftState;
 const giftUnavailable=relevantState==='off'||relevantState==='exhausted'||relevantState==='claimed';
 const sentences:string[]=[];
 if(wantsGift&&giftUnavailable)sentences.push(relevantState==='off'
  ?(montaleQuestion?t('Сейчас акция Montale Mukhallat не действует.','Die Aktion Montale Mukhallat ist derzeit nicht aktiv.'):t('Сейчас акция The Persian Gold не действует.','Die Aktion The Persian Gold ist derzeit nicht aktiv.'))
  :t('Все подарки по этой акции уже распределены.','Alle Geschenke dieser Aktion sind bereits vergeben.'));
 if(wantsMinimum){
  sentences.push(t(`Минимум заказа: ${min} € по обычным ценам товаров, до скидок на товары, промокодов и списания баллов. Доставка в минимум не входит.`,`Mindestbestellwert: ${min} € zu regulären Warenpreisen vor Aktionsrabatten, Gutscheinen und Punkteeinlösung. Versandkosten zählen nicht.`));
  if(all.length===2&&/(?:стоил|обычн[а-я]* цен|regul[aä]r|normalpreis|statt)/u.test(q)&&/(?:по акции|со скидк|сейчас|im angebot|angebot|aktionspreis)/u.test(q)&&all[0]>all[1]){
   const passes=meetsMinimumOrder(all[0]);
   sentences.push(t(`Если ${m(all[0])} была обычной ценой, а ${m(all[1])} сейчас по акции, товар ${passes?'проходит минимум':'не проходит минимум сам по себе'}: считаем ${m(all[0])}.`,`Wenn ${m(all[0])} der reguläre Preis und ${m(all[1])} der Angebotspreis ist, ${passes?'ist der Mindestwert erreicht':'reicht dieser Artikel allein nicht'}: Es zählen ${m(all[0])}.`));
  }
 }
 if(wantsShipping){
  if(otherCountry.test(q))sentences.push(t('Порог бесплатной доставки относится только к Германии. Для других стран ЕС проверьте тариф при оформлении.','Die Versandfreigrenze gilt nur für Deutschland. Für andere EU-Länder gilt der Tarif im Checkout.'));
  else if(reliableQuote){
   const qualifies=calcTotlalAmountWithDelivery(reliableQuote.goods/100,'DEU',0).deliveryPrice===0;
   sentences.push(t(`Доставка ${germany.test(q)?'по Германии':'при доставке в Германию'}: ${qualifies?'бесплатно':'не бесплатно'}. ${m(reliableQuote.goods)} сравниваем с порогом ${freeAt} € до промокода и баллов.`,`Versand nach Deutschland: ${qualifies?'kostenlos':'nicht kostenlos'}. Für die Grenze von ${freeAt} € zählen die ${m(reliableQuote.goods)} vor Gutschein und Punkteeinlösung.`));
  } else sentences.push(t(`По Германии доставка бесплатна от ${freeAt} € стоимости товаров по текущим ценам до промокода и списания баллов. Для других стран ЕС тариф показан при оформлении.`,`In Deutschland ist der Versand ab ${freeAt} € Warenwert zu aktuellen Preisen vor Gutschein und Punkteeinlösung kostenlos. Für andere EU-Länder gilt der Tarif im Checkout.`));
 }
 if(wantsGift&&!giftUnavailable){
  const at=m(montaleQuestion?MONTALE_GIFT.thresholdCents:PERSIAN_GOLD_GIFT.thresholdCents), {ml,slots}=PERSIAN_GOLD_GIFT;
  if(reliableQuote){
   if(montaleQuestion) sentences.push(t('Montale Mukhallat 2 мл в подарок одному покупателю, пока акция действует. Учитываются только товары, участвующие в акции.','Montale Mukhallat 2 ml als Geschenk pro Kunde, solange die Aktion verfügbar ist. Nur qualifizierte Artikel zählen.'));
   const after=reliableQuote.goods-reliableQuote.points;
   const threshold=(montaleQuestion?qualifiesForMontaleGift:qualifiesForPersianGold)(reliableQuote.goods,0,reliableQuote.points);
   sentences.push(t(`Для подарка нужно ${at} товаров после промокода и баллов, без доставки. Если баллы спишутся полностью и других скидок нет, остаётся ${m(after)}. ${threshold?'Порог выполнен.':'Порог не выполнен.'}`,`Für das Geschenk sind ${at} Warenwert nach Gutschein und Punkten erforderlich, ohne Versand. Bei vollständiger Einlösung und ohne weitere Rabatte bleiben ${m(after)}. ${threshold?'Die Wertgrenze ist erreicht.':'Die Wertgrenze ist nicht erreicht.'}`));
  } else if(montaleQuestion) sentences.push(t(`Акция: 2 мл Montale Mukhallat в подарок от ${at} подходящих товаров после скидок и баллов, без доставки. Один подарок на покупателя, пока акция действует. Промокоды Jardin des Parfums не комбинируются с подарком.`,`Aktion: 2 ml Montale Mukhallat als Geschenk ab ${at} qualifiziertem Warenwert nach Rabatten und Punkten, ohne Versand. Ein Geschenk pro Kunde, solange verfügbar. Nicht mit Jardin-des-Parfums-Gutscheinen kombinierbar.`));
  else sentences.push(t(`Правило акции: ${ml} мл The Persian Gold для первых ${slots} подходящих заказов. Нужно минимум ${at} за товары после промокода и баллов, без доставки.`,`Aktionsregel: ${ml} ml The Persian Gold für die ersten ${slots} berechtigten Bestellungen. Es zählen mindestens ${at} Warenwert nach Gutschein und Punkten, ohne Versand.`));
  sentences.push(t('Наличие подарка и его добавление подтвердятся при оформлении, если акция действует и подарки ещё остались.','Ob das Geschenk verfügbar ist und hinzugefügt wird, bestätigt der Checkout, wenn die Aktion läuft und Geschenke übrig sind.'));
 }
 if(wantsPoints&&(!reliableQuote||(wantsGift&&giftUnavailable)))sentences.push(t(`100 баллов = 1 € скидки. Списание ограничено ${POINT_REDEMPTION_MAX_PERCENT}% стоимости подходящих товаров после промокода.`,`100 Punkte = 1 € Rabatt. Einlösbar sind bis zu ${POINT_REDEMPTION_MAX_PERCENT} % des qualifizierten Warenwerts nach Gutschein.`));
 return {text:sentences.join(' '),...(wantsShipping?{link:'delivery-and-payment'}:{})};
}
