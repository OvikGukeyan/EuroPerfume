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
  if (/(?:посылк|заказ|доставк|возврат|платеж|shop|bestell|paket|versand|liefer|retour|widerruf|zahlung)/u.test(q)) return 'topic:store-help';
  if (/(?:наличи|на складе|распродан|verfügbar|lieferbar|auf lager|ausverkauft)/u.test(q)) return 'topic:availability';
  if (/(?:цен[ауые]|стои[тм]|миллилит|\bml\b|\d\s*мл|preis|kostet|größe|proben?größe)/u.test(q)) return 'topic:price-or-format';
  if (/(?:подбер|подбор|посовет|порекоменду|похож|хочу аромат|без ванили|ähnlich|empfehl|beratung|suche einen duft)/u.test(q)) return 'topic:recommendation';
  if (/(?:компонент|состав|ноты|нотами|описани|расскажи о|парфюмер[а-я]* создал|duftnoten|inhaltsstoff|erzähle|beschreibung|parfümeur)/u.test(q)) return 'topic:product-details';
  if (/(?:найди|найти|названи|ищу|по каталогу|по фото|duftname|katalog|finde|foto)/u.test(q)) return 'topic:catalog-name';
  if (/(?:не нашёл такого названия|определить аромат по названию|ich finde diesen namen nicht|anhand des namens nicht sicher zuordnen)/iu.test(answer)) return 'topic:catalog-name';
  return 'topic:other';
}
