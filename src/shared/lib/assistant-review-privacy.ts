/** A reduction, not a PII detector: only approved shop vocabulary may persist.
 * Unknown words, arbitrary proper names, numbers, links and punctuation are never kept.
 * Questions about a specific transaction/contact are counted without text.
 */
export const assistantReviewReasons = ['unresolved', 'request_error', 'negative_feedback', 'positive_feedback'] as const;
export type AssistantReviewReason = typeof assistantReviewReasons[number];
export type AssistantReviewLanguage = 'ru' | 'de';
export function assistantFeedbackReason(vote:'positive'|'negative'):AssistantReviewReason {
  return vote==='positive'?'positive_feedback':'negative_feedback';
}

const safeVocabulary = new Set(`
а аромат аромата ароматы ароматов ароматом атласный база базовые балл баллов баллы без белые белый
бергамот бижутерия бобы более бюджет в ванили ваниль вариант вещи вкусу входит взять возможно возврат
возврата возврате возвращаете возраст все выберу выбрать выдача выдачи выгода высокие где для днем дорого будет баллами возвращаются восстановятся частичном частичный частично получу стоимость
доставка доставку доставки доставляете душистый духи духов древесные древесный друг другом другие другой
евро есть еще ёлка жалоба же жидкости жасмин женские женский за заказать заказе заказы запах запаху
зачем затем здесь значит и из или имбирь инжир интересует ирис их к как какая какие какой камень карта
картой каталог каталоге кедр когда код коллекция кожи кожа кожаный концентрат коробка крем купить курьером
ладно лаванда легче легкий лёгкий лето лимон лицо любимый лосьон лучше маленький мандарин материал
магазин магазине между меня мини миниатюры миллилитров мл много можно мои мой мужские мужской мускус
мыло на набор набора наличие насыщенный не нежный нет нравится нота ноты нот нотам нужен о об обычный
обмен обмена обменять одежда один оплатить оплата оплаты оригинальный оригинальные оригинал оригинальность
осень от отдушка отливант отливанты отливанта отмена оттенок очень пакет парфюм парфюма парфюмер
парфюмерия парфюмеров перевозчик персик под подарки подарок подарочный подберите подойдёт подойдет
получить возвращать сравнить разницу можно ли при наличии получить пожалуйста похож похожий похожее похожие позже покажите поменьше помогите порекомендуйте посоветуйте
после похожие пользоваться почему предзаказ предпочтения пробник пробники промокод промокоды промокодом
пункт разные разница распив распивы растения расход рефилл роза с самовывоз свежий свой сегодня серьги
серебряный сертификат сейчас сколько скидка скидки скидкой сладкий срок сроки смесь снимать состав
стойкий стойкость стоит страны сумка сумма сумма сертификат тестер теплый тёплый товар товара товары
товаров только тубероза туалетная уд укажите упакован упаковка упаковку условия утро флакон флаконы
форма форматы формат фото фруктовые фруктовый холодный хочу цена цены цена цитрус цвет цветочные
цветочный чем что чтобы это эффект ювелирный
ab abholung ähnlich ähnliches allergie alle als alternative an angenehm angebote angebot anleitung
antwort auf aus auswahl auszahlung ausprobieren austausch ausverkauft bald bei bezahlen beides bergamotte
besonders bestellen bestellung blumig blüten bonus boni brand budget das dass de decant dein der
des die diese direkt doch dort du duft dufte düfte duftes duftnote duftnoten duftprobe duftproben
duschgel ein eine einem einen empfindliche ersatz erst etwas euro finde finden flakon flakons florale
frisch fruchtig für ganz geld geschenk geschmack gibt gleich gold gut gutschein hab haben haltbarkeit
haut herren hier hohe holzig ich im in inkl ingwer intensiver iris ist jahreszeit jasmin kauf kaufen
keine kleinen konzentrat körperpflege kosten kostet kostenlos könnt kreuzkümmel kühl kupfer kundenservice
lavendel leder lieferkosten lieferung liefern leicht leider liebe liebst limited länger los man
mandarine material mehr meine mein mikro milch mini ml muss möchte möglich moschus nach
neu neutral nicht noch note noten nur oder ohne original oud parfum parfumeur parfums
per pfirsich pink preis preise probe proben produkt produkte punkte rabatt rabattcode
rauchig reinheit retoure ring rosen rot rückgabe rückgabegebühr riecht schickt schmuck
schön schwer sehr selbst set silber sind sorte sonst später sprayer sprühkopf spritzer
stark stehen stoff süß tasche testen tester tonka tuberose um umtausch und unisex
unter unterschied verwendung verfügbar versand versandkosten verschicken versiegelt
viel vielleicht vom von vor wahl warm was wasser wechseln welche welcher welches wenn
werden wie winter wo würde zedernholz zitrone zu zum zurück zwischen
atelier baccarat blanche bleu bdk chanel clive collection creed dior diptyque douglas
guerlain hermes hermès initio maison matiére matière memo montale mugler nasomatto
nishane parfum parly première santal serge tom ford versace xerjoff yehwang
dhl discovery shopify paypal mastercard visa klarna apple google pay
помню запомнил помню помнишь пользовался пользовалась носил носила кажись вроде бренд синя синий синего голубой голубого
крышка крышкой квадратный прозрачный незнакомый название названия версия концентрация экстракт аккорд аккорды
ищу ищете определить найдите подбери похожий подобрать пример примерно сладость шлейф мужской женский унисекс
версасе версачи версаче дольче габбана габана килиан кильян каяли орто париси флер флёр наркотик контральто
kilian kayali orto parisi megamare terroni bergamask boccanera cuoium bergamask bergamot
dolce gabbana light blue intense parfum eau toilette fleur narcotique ex nihilo sospiro contralto dylan eros fraiche
hat vanille welcher was ist ähnlich marke blau blauen hellblau flasche dunkelblau farbe namen name erinnern erinnere weiß weiss vorher
what which shade bottle blue fragrance perfume remember forgot forgot notes name brand like without similar used
композиция ноты пирамида пудровый вишнёвый вишневый вишня миндаль ром виски коньяк карамель кофе шоколад ладан
ветивер сандал пачули фиалка солёный соленый морской кожаные сливочный гурманский чистый свежесть
`.trim().split(/\s+/u));

const transactionOrIdentity = /(?:@|https?:|www\.|[\p{N}]{2,}|[#№][\s\p{N}]|(?:^|[^\p{L}])(?:password|passwort|пароль|логин|почтовый индекс|банковская карта|кредитная карта|код подтверждения|лечусь|диагноз|беременна|schwanger|krankheit|diagnose|gesundheitsdaten|anschrift|straße|strasse|postnummer|postleitzahl|handynummer|telefonnummer|telefon|anrufen|mail|email|trackingnummer|sendungsnummer|bestellnummer|postfach|kundenkonto|nachname|vorname|heiß[eßt]|adresse|voller name|mein name|meine bestellung|mein paket|meine sendung|мой заказ|моя посылка|номер заказа|трек|трекномер|отследить|отслеживание|получатель|фамилия|адрес|имя|зовут|телефон|почта|паспорт|почту|телеграм|инстаграм)(?:$|[^\p{L}]))/iu;

export function sanitizeAssistantReviewQuestion(question: string): string {
  // Avoid inspecting or copying lengthy pasted documents, unusual invisible input,
  // and any message which indicates a real shipment/account/contact.
  if (question.length > 400 || /[\p{Cc}\p{Cf}]/u.test(question)) return '';
  const canonical = question.normalize('NFKC').toLowerCase();
  if (transactionOrIdentity.test(canonical)) return '';
  const known = (canonical.match(/\p{L}+/gu) ?? []).filter(word => safeVocabulary.has(word)).slice(0, 18);
  if (known.length < 2) return '';
  const snippet: string[] = [];
  let length = 0;
  for (const word of known) {
    const next = length + (snippet.length ? 1 : 0) + word.length;
    if (next > 160) break;
    snippet.push(word);
    length = next;
  }
  return snippet.join(' ');
}

/** Versioned key lets the owner report read current safe excerpts, never legacy free text. */
export function assistantReviewQuestionKey(topic: string, question: string | undefined, reason: AssistantReviewReason): string {
  if (reason !== 'unresolved') return '';
  const safe = question ? sanitizeAssistantReviewQuestion(question) : '';
  const prefix = `v1|${topic || 'topic:other'}|`;
  const available = 160 - prefix.length;
  const bounded = safe.length <= available ? safe : safe.slice(0, available + 1).replace(/\s+\S*$/u, '').trim();
  return bounded ? prefix + bounded : topic;
}
