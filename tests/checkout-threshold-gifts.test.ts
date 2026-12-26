import { strict as a } from "node:assert";
import { test } from "node:test";
import { readFileSync } from "node:fs";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { NextIntlClientProvider } from "next-intl";
import { checkoutThresholdGiftQuote } from "../src/shared/lib/checkout-threshold-gifts";
import { remainingMontaleGiftCents } from "../src/shared/lib/montale-gift";
import { calcTotlalAmountWithDelivery } from "../src/shared/lib/calc-total-amount-with-delivery";
import { MontaleGiftLine } from "../src/shared/components/shared/montale-gift-line";
import { FreeShippingProgress } from "../src/shared/components/shared/free-shipping-progress";

const fixture: Parameters<typeof checkoutThresholdGiftQuote>[0] = {
  code: "", goodsCents: 10_000, couponCents: 0, pointsCents: 0,
  montaleState: "eligible", montaleSeen: false, montaleUnavailable: false,
  persianGoldState: "eligible", persianGoldUnavailable: false,
};
const quote = (overrides: Partial<typeof fixture> = {}) => checkoutThresholdGiftQuote({...fixture,...overrides});
const messages=(locale:"ru"|"de")=>JSON.parse(readFileSync(new URL("../messages/"+locale+".json",import.meta.url),"utf8"));
const render=(locale:"ru"|"de",child:React.ReactNode)=>renderToStaticMarkup(
  React.createElement(NextIntlClientProvider,{locale,messages:messages(locale),timeZone:"Europe/Berlin",children:child}));
const gift=(locale:"ru"|"de",overrides:Partial<React.ComponentProps<typeof MontaleGiftLine>>={})=>
  render(locale,React.createElement(MontaleGiftLine,{state:"eligible",goodsCents:10_000,ru:locale==="ru",...overrides}));
const shipping=(locale:"ru"|"de",totalAmount:number,country?:string)=>
  render(locale,React.createElement(FreeShippingProgress,{totalAmount,country}));

test("both campaigns are blocked by Christmas and Jardin exactly as in order creation",()=>{
  for(const code of ["EPXMAS11-SYNTHETIC", "  epxmas11-synthetic  ", "JARDIN-SYNTHETIC"]){
    const q=quote({code,goodsCents:12000,couponCents:1320,montaleSeen:true});
    a.deepEqual(q,{thresholdGiftsAllowed:false,montaleAmountEligible:false,quotedMontale:false,quotedPersianGold:false});
  }
  a.equal(quote({code:"OTHER",goodsCents:12000,couponCents:1320}).quotedMontale,true);
  const page=readFileSync(new URL("../src/app/[locale]/(checkout)/checkout/page.tsx",import.meta.url),"utf8");
  a.match(page,/thresholdGiftsAllowed && \(montaleUnavailable\?/);
  a.match(page,/persianGoldGiftExpected:quotedPersianGold, montaleGiftExpected:quotedMontale/);
  a.match(page,/<PersianGoldGiftLine state=\{persianGoldState\} goodsCents=\{giftEligibleSubtotalCents\}/);
  const server=readFileSync(new URL("../src/app/actions.ts",import.meta.url),"utf8");
  a.match(server,/montaleGiftEnabled && !jardin && !christmas/);
  a.match(server,/giftEnabled && !jardin && !christmas/);
});
test("threshold, exclusions, points, and shipping are independent; gifts are not cumulative",()=>{
  a.equal(quote({goodsCents:9999}).quotedMontale,false);
  a.equal(remainingMontaleGiftCents(9999),1);
  a.equal(quote().quotedMontale,true);
  a.equal(quote().quotedPersianGold,false);
  a.equal(quote({goodsCents:9700}).quotedMontale,false);
  a.equal(remainingMontaleGiftCents(9700),300);
  a.equal(calcTotlalAmountWithDelivery(117,"DEU").deliveryPrice,0);
  a.equal(remainingMontaleGiftCents(10500,0,1000),500);
  a.equal(quote({goodsCents:10500,pointsCents:1000}).quotedMontale,false);
  a.equal(calcTotlalAmountWithDelivery(105,"DEU").deliveryPrice,0);
  a.equal(calcTotlalAmountWithDelivery(120,"AUT").deliveryPrice,14.49);
  for(const montaleState of ["off","exhausted","claimed"] as const){
    a.equal(quote({montaleState}).quotedMontale,false);
    a.equal(quote({montaleState}).quotedPersianGold,true);
    a.equal(quote({montaleState,persianGoldState:"off"}).quotedPersianGold,false);
  }
  a.equal(quote({montaleState:"exhausted",montaleSeen:true}).quotedMontale,true);
});
for (const locale of ["ru","de"] as const) {
  test(locale+" actual gift component renders honest progress, exact cents and one zero-euro line",()=>{
    const drawer=gift(locale,{goodsCents:9700,cart:true});
    a.match(drawer,/<strong>3,00 €<\/strong>/);
    a.match(drawer,locale==="ru"?/предварительно/:/voraussichtlich/);
    a.doesNotMatch(drawer,/tabular-nums">0,00 €/);
    const checkout=gift(locale,{goodsCents:10500,pointsCents:1000});
    a.match(checkout,/<strong>5,00 €<\/strong>/);
    a.doesNotMatch(checkout,/предварительно|voraussichtlich|tabular-nums">0,00 €/);
    a.match(gift(locale,{goodsCents:9999}),/<strong>0,01 €<\/strong>/);
    a.equal((gift(locale).match(/tabular-nums">0,00 €/g)||[]).length,1);
    a.doesNotMatch(gift(locale),/первых 10|ersten 10|10 подарков|10 Geschenke/);
    for(const state of ["off","claimed","exhausted"] as const) a.equal(gift(locale,{state}),"");
  });
  test(locale+" actual delivery progress is German only and does not promise international free shipping",()=>{
    const countryMessage=locale==="ru"?/Германи[и]/:/Deutschlands/;
    a.match(shipping(locale,99.99),countryMessage);
    a.match(shipping(locale,99.99),/0\.01 €/);
    a.match(shipping(locale,100,"DEU"),countryMessage);
    a.doesNotMatch(shipping(locale,100,"DEU"),/role="progressbar"/);
    const foreign=shipping(locale,120,"AUT");
    a.match(foreign,locale==="ru"?/только по Германии/:/nur innerhalb Deutschlands/);
    a.doesNotMatch(foreign,/role="progressbar"/);
  });
}
