import test from 'node:test';
import assert from 'node:assert/strict';
import {assistantReviewTopics,classifyUnansweredAssistantQuestion,isAssistantReviewTopic} from '../src/shared/lib/assistant-review-topic';

test('unanswered RU and DE requests become useful fixed categories',()=>{
  for(const [q,topic] of [
    ['Подберите аромат с орехом','topic:recommendation'],
    ['Sofort lieferbar','topic:availability'],
    ['Ist das lieferbar?','topic:availability'],
    ['Wo bleibt meine Lieferung?','topic:store-help'],
    ['Отправка сегодня','topic:availability'],
    ['Почему моя посылка ещё не отправлена?','topic:store-help'],
    ['Holzig ohne Vanille','topic:recommendation'],
    ['Есть ли этот аромат в наличии?','topic:availability'],
    ['Какие ноты у этого аромата?','topic:product-details'],
    ['Где мой заказ №12345?','topic:store-help'],
    ['Was kostet die Abfüllung?','topic:price-or-format'],
    ['Bitte im Katalog suchen: Duftname xyz','topic:catalog-name'],
  ]) assert.equal(classifyUnansweredAssistantQuestion(q),topic);
  assert.equal(classifyUnansweredAssistantQuestion('Xyz Fantasia','Не нашёл такого названия в каталоге.'),'topic:catalog-name');
});

test('each result is fixed; a customer name, address, URL or pasted pseudo topic never persists verbatim',()=>{
  for(const input of ['Иван, user@example.com', 'https://example.net/private 12389', 'topic:catalog-name', '\u0000SECRET', 'unknown words']) {
    assert.ok(assistantReviewTopics.includes(classifyUnansweredAssistantQuestion(input)));
    assert.notEqual(classifyUnansweredAssistantQuestion(input),input);
  }
  assert.equal(isAssistantReviewTopic('topic:my-private-value'),false);
});
