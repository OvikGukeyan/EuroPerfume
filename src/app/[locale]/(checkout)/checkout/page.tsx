"use client";

import {PersianGoldGiftLine,usePersianGoldOffer} from "@/src/shared/components/shared/persian-gold-gift-line";
import {MontaleGiftLine,useMontaleOffer} from "@/src/shared/components/shared/montale-gift-line";
import {checkoutThresholdGiftQuote} from "@/src/shared/lib/checkout-threshold-gifts";
import {pointRedemptionQuote} from "@/src/shared/lib/loyalty-arithmetic";
import { BLACK_FRIDAY, blackFridayActive, blackFridayMinimumMessage, isBlackFridayCode } from "@/src/shared/lib/black-friday";
import { isSubscriberOfferCode, newsletterLineEligible, SUBSCRIBER_OFFER, CHRISTMAS_OFFER, NEWYEAR_OFFER } from "@/src/shared/lib/subscriber-offer";
import { couponQuote, giftPromotionProductIds } from "@/src/shared/lib/coupon-eligibility";
import { useDayOfferClock } from "@/src/shared/hooks/use-day-offer";
import { useForm, FormProvider } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import toast from "react-hot-toast";
import { useEffect, useState } from "react";
import { useSession } from "next-auth/react";
import { ContactForms, ShippingMethods } from "@prisma/client";
import { checkoutFormSchema, CheckoutFormValues } from "@/src/shared/constants";
import { useCart } from "@/src/shared/hooks";
import { deliveryCountryForCheckout } from "@/src/shared/lib/tax";
import { calcTotlalAmountWithDelivery } from "@/src/shared/lib";
import { Api } from "@/src/shared/services/api-client";
import { createOrder } from "@/src/app/actions";
import {
  CheckoutCart,
  CheckoutDeliveryForm,
  CheckoutPersonalForm,
  CheckoutSidebar,
} from "@/src/shared/components";
import { SHOP_SETTINGS } from "@/src/config/shop";
import { meetsMinimumOrder } from "@/src/shared/lib/minimum-order";
import { useCartStore } from "@/src/shared/store/cart";
import { useLocale, useTranslations } from "next-intl";
import { useRouter, Link } from "@/src/i18n/navigation";
import { ArrowLeft, MessageCircle, ShoppingBag, Truck } from "lucide-react";
import { DEFAULT_PHONE_COUNTRY, phoneInputFromSaved } from "@/src/shared/lib/contact-phone";

export default function Checkout() {
  const locale=useLocale();
  const sidebarText=useTranslations("Checkout.sidebar");
  const [walletBalance,setWalletBalance]=useState(0);
  const [loyaltyAvailable,setLoyaltyAvailable]=useState(false);
  const [applyPoints,setApplyPoints]=useState(false);
  const [savedAddresses,setSavedAddresses]=useState<import("@/src/shared/lib/customer-account").AccountAddress[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [promoError, setPromoError] = useState<string | null>(null);
  const {
    totalAmount,
    minimumOrderCents,
    items,
    promotions,
    updateItemQuantity,
    removeCartItem,
    loading,
    loadError,
    fetchCartItems,
    itemLoading,
  } = useCart();
  const { data: session } = useSession();
  const [persianGoldUnavailable,setPersianGoldUnavailable]=useState(false);
  const persianGoldState=usePersianGoldOffer(session?.user?.id??"guest");
  const montaleState=useMontaleOffer(session?.user?.id??"guest");
  const [montaleUnavailable,setMontaleUnavailable]=useState(false);
  // Retain a quote already shown when another customer claims the last gift.
  const [montaleSeen,setMontaleSeen]=useState(false);
  const router = useRouter();
  const form = useForm<CheckoutFormValues>({
    resolver: zodResolver(checkoutFormSchema),
    defaultValues: {
      email: "",
      firstName: "",
      deliveryFirstName: "",
      lastName: "",
      deliveryLastName: "",
      phone: "",
      phoneCountry: DEFAULT_PHONE_COUNTRY,
      address: "",
      houseNumber: "",
      deliveryAddress: "",
      country: "DEU",
      deliveryCountry: "",
      city: "",
      deliveryCity: "",
      zip: "",
      deliveryZip: "",
      contactForm: ContactForms.WA,
      comment: "",
      postNumber: "",
      postOffice: "",
      packstationNumber: "",
      shippingMethod: ShippingMethods.BILLING_ADDRESS,
      promocode: "",
      discount: 0,
    },
  });


  const [appliedCode, setAppliedCode] = useState("");
  const enteredCode = (form.watch("promocode") || "").trim();
  const promoNow = useDayOfferClock([{dayOfferStartsAt:BLACK_FRIDAY.startsAt,dayOfferEndsAt:BLACK_FRIDAY.endsAt},{dayOfferStartsAt:SUBSCRIBER_OFFER.startsAt,dayOfferEndsAt:SUBSCRIBER_OFFER.endsAt},{dayOfferStartsAt:CHRISTMAS_OFFER.startsAt,dayOfferEndsAt:CHRISTMAS_OFFER.endsAt},{dayOfferStartsAt:NEWYEAR_OFFER.startsAt,dayOfferEndsAt:NEWYEAR_OFFER.endsAt}]);
  const blackFriday = isBlackFridayCode(appliedCode);
  const configuredDiscount = form.watch("discount") || 0;
  const currentCode = appliedCode === enteredCode ? appliedCode : "";
  const subscriber=isSubscriberOfferCode(currentCode);
  const blockedGiftIds = giftPromotionProductIds(promotions);
  const activeIds=new Set(promotions.filter(p=>p.live).flatMap(p=>p.productIds));
  const coupon = couponQuote(items.map(item=>({
    productId:item.productId,grossCents:Math.round(item.price*100),
    excluded:Boolean(item.promotionExcluded||item.discounted||item.dayOffer||blockedGiftIds.has(item.productId)||(subscriber&&activeIds.has(item.productId))),
    newsletterPerfume:newsletterLineEligible(item.categoryId,item.productId,Boolean(item.aromaBox),currentCode,item.newsletterDecant===true)
  })),currentCode ? configuredDiscount : 0,currentCode,promoNow);
  const eligibleAfterCouponCents=Math.max(0,coupon.eligibleCents-coupon.discountCents);
  const loyaltyQuote=pointRedemptionQuote({balancePoints:walletBalance,eligibleAfterCouponCents});
  const redeemPoints=applyPoints && loyaltyAvailable && !subscriber ? loyaltyQuote.spendPoints:0;
  const deliveryCountry = deliveryCountryForCheckout({shippingMethod:form.watch("shippingMethod"),deliveryCountry:form.watch("deliveryCountry"),country:form.watch("country")});
  const totals=calcTotlalAmountWithDelivery(totalAmount,deliveryCountry,0);
  const totalAmountWithDelivery=(Math.round(totals.totalAmountWithDelivery*100)-coupon.discountCents-redeemPoints)/100;
  const deliveryPrice=totals.deliveryPrice;
  const giftEligibleSubtotalCents=items.filter(item=>!item.promotionExcluded).reduce((sum,item)=>sum+Math.round(item.price*100),0);
  const {thresholdGiftsAllowed,montaleAmountEligible,quotedMontale,quotedPersianGold}=checkoutThresholdGiftQuote({
    code:currentCode,goodsCents:giftEligibleSubtotalCents,couponCents:coupon.discountCents,pointsCents:redeemPoints,
    montaleState,montaleSeen,montaleUnavailable,persianGoldState,persianGoldUnavailable,
  });
  useEffect(()=>{
    if(!montaleAmountEligible || montaleUnavailable || montaleState==="claimed")setMontaleSeen(false);
    else if(montaleState==="eligible")setMontaleSeen(true);
  },[montaleAmountEligible,montaleUnavailable,montaleState]);
  useEffect(() => {
    // A removed product or expired offer can make an applied coupon worth zero.
    if (currentCode && coupon.discountCents===0) {
      setAppliedCode("");
      form.setValue("discount",0);
      setPromoError(blackFriday && !blackFridayActive(promoNow) ? (locale==="ru" ? "Акция BLACK15 закончилась. Проверьте новую сумму." : "Die BLACK15-Aktion ist beendet. Bitte prüfe den neuen Betrag.") : locale==="ru"
        ? "В корзине нет товаров, на которые распространяется этот промокод."
        : "Im Warenkorb befinden sich keine Artikel, für die dieser Gutscheincode gilt.");
    }
  },[currentCode,coupon.discountCents,blackFriday,promoNow,form,locale]);


  useEffect(()=>{
    if(!session){setWalletBalance(0);setApplyPoints(false);setLoyaltyAvailable(false);return;}
    fetch("/api/loyalty/balance",{cache:"no-store"}).then(r=>r.ok?r.json():null).then(d=>{
      setWalletBalance(d?.balancePoints||0);setLoyaltyAvailable(Boolean(d?.enabled));
    }).catch(()=>{setLoyaltyAvailable(false);});
  },[session]);
  useEffect(() => {
    async function fetchUserInfo() {
      const response=await fetch("/api/account",{cache:"no-store"});
      if(!response.ok)return;
      const data=await response.json();
      setSavedAddresses(data.addresses||[]);
      const [firstName, ...rest] = data.fullName.split(" ");
      const lastName=rest.join(" ");

      form.setValue("firstName", firstName);
      form.setValue("lastName", lastName);
      form.setValue("email", data.email);
    }

    if (session) {
      fetchUserInfo().catch(()=>{});
    }
  }, [session]);


  const onSubmit = async (data: CheckoutFormValues) => {
    if (loading || loadError || itemLoading || submitting) return;
    if (!meetsMinimumOrder(minimumOrderCents)) {
      toast.error(sidebarText("minOrder", {amount:SHOP_SETTINGS.MIN_ORDER_EUR}));
      return;
    }
    try {
      setSubmitting(true);
      const result=await createOrder({ ...data, redeemPoints, promocode: coupon.discountCents>0 ? appliedCode : "", quotedTotal: totalAmountWithDelivery, persianGoldGiftExpected:quotedPersianGold, montaleGiftExpected:quotedMontale });
      if(result?.code==="PHONE_INVALID") {
        form.setError("phone", {message: "Ungültige Telefonnummer."});
        toast.error(locale==="ru"?"Проверьте код страны и номер телефона.":"Bitte prüfe Ländervorwahl und Telefonnummer.");
        return;
      }
      if(result?.code==="MINIMUM_ORDER") {
        await useCartStore.getState().fetchCartItems();
        toast.error(sidebarText("minOrder", {amount:SHOP_SETTINGS.MIN_ORDER_EUR}));
        return;
      }
      if(result?.code==="MONTALE_GIFT_CHANGED") {
        setMontaleUnavailable(true);
        toast.error(locale==="ru"?"Подарок недоступен. Заказ не отправлен. Нажмите ещё раз, если хотите оформить заказ без подарка.":"Das Geschenk ist nicht verfügbar. Die Anfrage wurde nicht gesendet. Klicke erneut, wenn du ohne Geschenk bestellen möchtest.");
        return;
      }
      if(result?.code==="PERSIAN_GOLD_GIFT_CHANGED") {
        setPersianGoldUnavailable(true);
        toast.error(locale==="ru"?"Подарок не удалось закрепить. Заявка не отправлена. Нажмите ещё раз, если хотите оформить заказ без подарка.":"Das Geschenk konnte nicht reserviert werden. Die Anfrage wurde nicht gesendet. Klicke erneut, wenn du ohne Geschenk bestellen möchtest.");
        return;
      }
      if(result?.code==="PROMOCODE_MINIMUM_ELIGIBLE") {
        setAppliedCode("");form.setValue("discount",0);
        const message=blackFridayMinimumMessage(locale==="ru");
        setPromoError(message);
        await useCartStore.getState().fetchCartItems();
        toast.error(message);
        return;
      }
      if(result?.code==="PROMOCODE_INELIGIBLE" || result?.code==="PROMOCODE_INVALID") {
        setAppliedCode("");form.setValue("discount",0);
        await useCartStore.getState().fetchCartItems();
        toast.error(result?.code==="PROMOCODE_INVALID" ? (locale==="ru"?"Промокод больше не действителен для этого аккаунта.":"Dieser Gutschein ist für dieses Konto nicht mehr gültig.") : (locale==="ru"?"В корзине нет товаров, на которые распространяется этот промокод.":"Im Warenkorb befinden sich keine Artikel, für die dieser Gutscheincode gilt."));
        return;
      }
      if(result?.code==="PRICES_CHANGED") {
        form.setValue("discount",0); form.setValue("promocode","");
        await useCartStore.getState().fetchCartItems();
        toast.error(locale==="ru"?"Цена или срок акции изменились. Проверьте сумму и отправьте заявку ещё раз.":"Preis oder Aktionszeitraum geändert. Bitte Betrag prüfen und Anfrage erneut senden.");
        return;
      }
      if(result?.code==="LOYALTY_CHANGED" || result?.code==="LOYALTY_INVALID" || result?.code==="LOYALTY_DISABLED"){
        setApplyPoints(false);
        const current=await fetch("/api/loyalty/balance",{cache:"no-store"}).then(r=>r.json()).catch(()=>null);
        setWalletBalance(current?.balancePoints||0);
        toast.error(locale==="ru"?"Баланс бонусов изменился. Проверьте итог заказа и повторите.":"Dein Punktestand hat sich geändert. Bitte prüfe die Gesamtsumme erneut.");
        return;
      }
      if(result?.code==="CAMPAIGN_INVALID") {
        await useCartStore.getState().fetchCartItems();
        toast.error(locale==="ru" ? "Для подарка нужны Cedar Chic 5 мл и Bois Impérial 5 мл в одном заказе." : "Für das Geschenk müssen Cedar Chic 5 ml und Bois Impérial 5 ml im Warenkorb sein.");
        return;
      }
      if(result?.code==="DECANT_PACK") {
        await useCartStore.getState().fetchCartItems();
        toast.error(locale==="ru" ? "Замените нестандартные объёмы в корзине на доступные атомайзеры." : "Bitte ersetze Sondermengen im Warenkorb durch verfügbare Zerstäubergrößen.");
        return;
      }
      if(result?.code==="BOTTLE_STOCK"){
        await useCartStore.getState().fetchCartItems();
        toast.error(locale==="ru"?"Этот объём закончился или его осталось меньше. Проверьте количество в корзине.":"Dieser Flakon ist nicht mehr in der gewünschten Menge verfügbar. Bitte prüfen Sie Ihren Warenkorb.");
        return;
      }
      toast.success(locale === "ru" ? "Заявка получена" : "Anfrage eingegangen");

      router.push(`/`);
    } catch (error) {
      setSubmitting(false);
      console.log(error);
      toast.error(locale === "ru"
        ? "Не удалось подтвердить отправку. Проверьте, пришло ли письмо от EURO PERFUME."
        : "Das Absenden konnte nicht bestätigt werden. Bitte prüfe, ob du eine E-Mail von EURO PERFUME erhalten hast.");
    } finally {
      setSubmitting(false);
    }
  };

  const onPromocodeSubmit = async () => {
    try {
      setSubmitting(true);
      const data=await Api.promocode.validatePromocode(enteredCode);
      if(!data.valid || !data.discountCents) throw new Error("NO_ELIGIBLE_ITEMS");
      setAppliedCode(data.code || enteredCode);
      form.setValue("promocode",data.code || enteredCode);
      form.setValue("discount",data.discount);
      setPromoError(null);
      form.clearErrors("promocode");
      if(data.excludedCents>0) {
        toast(locale==="ru"
          ?"Промокод не распространяется на акционные товары. Скидка применена только к товарам, участвующим в предложении."
          :"Der Gutscheincode gilt nicht für Aktionsartikel. Der Rabatt wurde nur auf berechtigte Artikel angewendet.");
      }
    } catch(error) {
      setAppliedCode("");
      form.setValue("discount",0);
      const response=(error as {response?:{status?:number;data?:{reason?:string}}})?.response;
      const reason=response?.data?.reason;
      const restrictions:Record<string,[string,string]>={
        ACCOUNT_REQUIRED:["Для этого промокода войдите в зарегистрированный аккаунт.","Bitte melde dich für diesen Gutschein in deinem Kundenkonto an."],
        EMAIL_UNVERIFIED:["Подтвердите email, чтобы использовать промокод.","Bitte bestätige deine E-Mail-Adresse, um diesen Gutschein zu nutzen."],
        USED:["Вы уже использовали этот промокод.","Du hast diesen Gutschein bereits eingelöst."],
        FIRST_ORDER_ONLY:["WELCOME10 действует только для первого заказа аккаунта.","WELCOME10 gilt nur für deine erste Kontobestellung."],
        LIMIT_REACHED:["Лимит использований промокода исчерпан.","Das Einlösungslimit ist erreicht."],
        EXPIRED:["Срок действия промокода истёк.","Der Gutschein ist abgelaufen."],
        DISABLED:["Промокод больше не действует.","Dieser Gutschein ist nicht mehr aktiv."]
      };
      const noEligible=reason==="NO_ELIGIBLE_ITEMS" || (error instanceof Error && error.message==="NO_ELIGIBLE_ITEMS");
      const message=reason==="MINIMUM_ELIGIBLE_SUBTOTAL"
        ? blackFridayMinimumMessage(locale==="ru")
        : reason&&restrictions[reason]
        ? restrictions[reason][locale==="ru"?0:1]
        : noEligible
        ? (locale==="ru"?"В корзине нет товаров, на которые распространяется этот промокод.":"Im Warenkorb befinden sich keine Artikel, für die dieser Gutscheincode gilt.")
        : isBlackFridayCode(enteredCode)
          ? (locale==="ru"?"BLACK15 действует только 27 ноября 2026 по берлинскому времени.":"BLACK15 gilt nur am 27. November 2026 (Berliner Zeit).")
          : (locale==="ru"?"Промокод недействителен.":"Ungültiger Gutscheincode.");
      setPromoError(message);
      toast.error(message);
    } finally {
      setSubmitting(false);
    }
  };

  const onClickCountButton = (
    id: number,
    quantity: number,
    type: "plus" | "minus",
    packMl?: number | null
  ) => {
    const step = packMl ?? 1;
    const newQuantity = type === "plus" ? quantity + step : quantity - step;
    if (newQuantity > 0) updateItemQuantity(id, newQuantity);
  };

  const t = useTranslations("Checkout");
  const { setValue } = useForm<any>({ mode: "onChange" });
  return (
    <div className="mx-auto max-w-[1280px] px-4 py-6 md:px-8 md:py-10">
      <header className="mb-8 border-b border-[#e8e8e8] pb-7">
        <Link href="/items" className="mb-5 inline-flex items-center gap-2 text-xs text-[#666] underline-offset-4 hover:underline"><ArrowLeft size={14}/>{locale==="ru"?"Продолжить покупки":"Weiter einkaufen"}</Link>
        <p className="mb-2 text-[10px] uppercase tracking-[.22em] text-[#89746b]">EURO PERFUME</p>
        <h1 className="text-[27px] font-medium tracking-tight text-[#222] md:text-[34px]">{t("title")}</h1>
        <p className="mt-3 max-w-3xl text-sm leading-6 text-[#676767]">{locale==="ru"?"Проверьте товары, укажите адрес и оставьте удобный способ связи. Мы лично подтвердим заказ — онлайн-оплата не требуется.":"Prüfe deine Artikel, gib die Lieferadresse und deinen bevorzugten Kontaktweg an. Wir bestätigen deine Anfrage persönlich, ohne Online-Zahlung."}</p>
        <div className="mt-6 grid grid-cols-3 gap-2 border-t border-[#ededed] pt-5" aria-label={locale==="ru"?"Этапы оформления заявки":"Ablauf der Bestellanfrage"}>
          {[
            {icon:ShoppingBag,ru:"Товары",de:"Warenkorb"},
            {icon:Truck,ru:"Адрес и доставка",de:"Adresse & Versand"},
            {icon:MessageCircle,ru:"Связь и подтверждение",de:"Kontakt & Bestätigung"}
          ].map((step,i)=><div key={step.de} className="flex items-center gap-2 text-[#666]">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[#dadada] bg-[#fafafa]"><step.icon size={15}/></span>
            <span className="text-[10px] leading-tight sm:text-xs">{locale==="ru"?step.ru:step.de}</span>
          </div>)}
        </div>
      </header>
      <FormProvider {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)}>
          <div className="grid grid-cols-1 items-start gap-7 lg:grid-cols-[minmax(0,1fr)_360px] xl:gap-10">
            <div className="flex min-w-0 flex-col gap-6">
              {loadError ? (
                <div role="alert" className="rounded-md border border-[#e5e5e5] p-5 text-sm text-[#222]">
                  <p>{locale === "ru" ? "Не удалось загрузить корзину." : "Der Warenkorb konnte nicht geladen werden."}</p>
                  <button type="button" onClick={() => void fetchCartItems()} className="mt-2 min-h-11 underline underline-offset-4">
                    {locale === "ru" ? "Загрузить корзину ещё раз" : "Warenkorb erneut laden"}
                  </button>
                </div>
              ) : <CheckoutCart
                loading={loading}
                items={items}
                promotions={promotions}
                totalAmount={totalAmount}
                deliveryCountry={deliveryCountry}
                removeCartItem={removeCartItem}
                onClickCountButton={onClickCountButton}
              />}

              {savedAddresses.length>0&&<label className="block rounded-lg border border-gray-200 bg-white p-5 mb-5 text-sm">{locale==="ru"?"Сохранённый адрес":"Gespeicherte Adresse"}<select defaultValue="" className="mt-3 w-full min-h-12 border rounded-md p-3 bg-white" onChange={e=>{const a=savedAddresses.find(a=>a.id===e.target.value);if(!a)return;const [firstName,...last]=a.fullName.split(" ");form.setValue("firstName",firstName);form.setValue("lastName",last.join(" "));form.setValue("address",a.street);form.setValue("houseNumber",a.houseNumber);form.setValue("city",a.city);form.setValue("zip",a.postalCode);form.setValue("country",a.country);const contact=phoneInputFromSaved(a.phone);form.setValue("phoneCountry",contact.country);form.setValue("phone",contact.phone);form.setValue("shippingMethod",ShippingMethods.BILLING_ADDRESS);}}><option value="">{locale==="ru"?"Выбрать адрес":"Adresse auswählen"}</option>{savedAddresses.map(a=><option key={a.id} value={a.id}>{a.fullName} · {a.street} {a.houseNumber} · {a.city}</option>)}</select></label>}
              <CheckoutPersonalForm totalAmount={totalAmount} />

              <CheckoutDeliveryForm totalAmount={totalAmount} />
            </div>

            <div className="w-full lg:sticky lg:top-5">
              {thresholdGiftsAllowed && (montaleUnavailable?<p role="status" className="mb-3 text-sm">{locale==="ru"?"Подарок Montale Mukhallat для этой заявки недоступен.":"Das Montale-Mukhallat-Geschenk ist für diese Anfrage nicht verfügbar."}</p>
                : (montaleState==="eligible"||quotedMontale) ? <MontaleGiftLine state={montaleState} expected={quotedMontale} goodsCents={giftEligibleSubtotalCents} couponCents={coupon.discountCents} pointsCents={redeemPoints} ru={locale==="ru"}/>
                : persianGoldUnavailable?<p role="status" className="mb-3 text-sm">{locale==="ru"?"Подарок для этой заявки недоступен.":"Für diese Anfrage ist kein Geschenk verfügbar."}</p>:<PersianGoldGiftLine state={persianGoldState} goodsCents={giftEligibleSubtotalCents} couponCents={coupon.discountCents} pointsCents={redeemPoints} ru={locale==="ru"}/>)}
              <CheckoutSidebar
                itemLoading={itemLoading}
                loading={loading || submitting}
                minimumOrderMet={!loadError && meetsMinimumOrder(minimumOrderCents)}
                totalAmount={totalAmount}
                deliveryPrice={deliveryPrice}
                totalAmountWithDelivery={totalAmountWithDelivery}
                control={form.control}
                onPromocodeSubmit={onPromocodeSubmit}
                discount={coupon.discountCents>0?coupon.percentage:0}
                discountAmount={coupon.discountCents/100}
                hasCouponExclusions={coupon.hasExclusions && coupon.discountCents>0}
                promoError={promoError}
                walletBalance={walletBalance}
                redemptionEnabled={loyaltyAvailable&&!subscriber}
                redeemPoints={redeemPoints}
                applyPoints={applyPoints&&!subscriber}
                onApplyPointsChange={setApplyPoints}
              />
            </div>
          </div>
        </form>
      </FormProvider>
    </div>
  );
}
