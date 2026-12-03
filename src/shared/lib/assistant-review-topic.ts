/** A small, fixed taxonomy. No extracted words, IDs or customer data may enter a report. */
export const assistantReviewTopics = [
  'topic:catalog-name', 'topic:recommendation', 'topic:product-details',
  'topic:availability', 'topic:price-or-format', 'topic:store-help', 'topic:other',
] as const;
export type AssistantReviewTopic = typeof assistantReviewTopics[number];

export function isAssistantReviewTopic(value: unknown): value is AssistantReviewTopic {
  return typeof value === 'string' && (assistantReviewTopics as readonly string[]).includes(value);
}

export function classifyUnansweredAssistantQuestion(question: string, answer = ''): AssistantReviewTopic {
  const q = question.normalize('NFKC').toLowerCase().replace(/ё/g, 'е');
  // Existing orders stay separate from a product that can be dispatched now.
  if (/(?:посылк|трек|где.{0,18}заказ|(?:мой|моя|моего|мою) заказ|статус заказ|заказ.{0,25}(?:не приш|отправл)|bestellstatus|bestellnummer|sendungsverfolg|mein(?:e|en)? (?:bestellung|paket|sendung|lieferung)|wo bleibt.{0,20}(?:bestellung|paket|lieferung))/u.test(q)) return 'topic:store-help';
  if (/(?:наличи|на складе|распродан|отправк[аиу] сегодня|отправить сегодня|готов[а-я]* к отправке|verfügbar|lieferbar|versandfertig|auf lager|ausverkauft)/u.test(q)) return 'topic:availability';
  if (/(?:заказ|доставк|возврат|платеж|shop|bestell|paket|versand|liefer|retour|widerruf|zahlung)/u.test(q)) return 'topic:store-help';
  if (/(?:цен[ауые]|стои[тм]|миллилит|\bml\b|\d\s*мл|preis|kostet|größe|proben?größe)/u.test(q)) return 'topic:price-or-format';
  if (/(?:подбер|подбор|посовет|порекоменду|похож|хочу аромат|без ванили|ähnlich|empfehl|beratung|suche einen duft|(?:^|\s)(?:без|ohne)\s+\p{L}|(?:^|\s)(?:древесн|цветочн|цитрусов|кожан|гурманск|holzig|blumig|zitrisch|ledrig|gourmand))/u.test(q)) return 'topic:recommendation';
  if (/(?:компонент|состав|ноты|нотами|описани|расскажи о|парфюмер[а-я]* создал|duftnoten|inhaltsstoff|erzähle|beschreibung|parfümeur)/u.test(q)) return 'topic:product-details';
  if (/(?:найди|найти|названи|ищу|по каталогу|по фото|duftname|katalog|finde|foto)/u.test(q)) return 'topic:catalog-name';
  if (/(?:не нашёл такого названия|определить аромат по названию|ich finde diesen namen nicht|anhand des namens nicht sicher zuordnen)/iu.test(answer)) return 'topic:catalog-name';
  return 'topic:other';
}
