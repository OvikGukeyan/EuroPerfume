import test from 'node:test';
import assert from 'node:assert/strict';
import {assistantReviewQuestionKey,assistantFeedbackReason,assistantReviewReasons,sanitizeAssistantReviewQuestion} from '../src/shared/lib/assistant-review-privacy';

test('preserves useful shop vocabulary for RU and DE cases', () => {
  assert.equal(sanitizeAssistantReviewQuestion('Что будет с баллами при частичном возврате?'), 'что будет с баллами при частичном возврате');
  assert.equal(sanitizeAssistantReviewQuestion('Was kostet der Versand für Schmuck?'), 'was kostet der versand für schmuck');
  assert.equal(sanitizeAssistantReviewQuestion('Есть похожий на Dior аромат без ванили?'), 'есть похожий на dior аромат без ванили');
});

test('counts identity, private transactions, links and numbers without saving question text', () => {
  for (const q of [
    'Где мой заказ 123?', 'Meine Bestellung bitte finden', 'которая улица? Адрес магазина',
    'Где посылка жду #7', 'Позвоните по телефону, номер +49 (0) 3147 18',
    'Хочу купить список на vitalii@example.com', 'Товар http://example.com/product',
    'Номер заказа １２３４', 'Где отследить доставку?', 'Mein Name ist Di Or',
    'Есть Parfum за 20 евро?', 'Was kostet das?\nName: X Y',
    'Zauber \\u202e', 'Есть\u200b аромат?',
  ].filter(q => !q.includes('\\u202e'))) {
    assert.equal(sanitizeAssistantReviewQuestion(q), '', q);
  }
});

test('never retains unapproved tokens or punctuation', () => {
  assert.equal(sanitizeAssistantReviewQuestion('Иван Петров; вы продаёте свежий аромат?'), 'свежий аромат');
  assert.equal(sanitizeAssistantReviewQuestion("'' DROP TABLE; аромат вкус не знаю"), 'аромат не');
  assert.equal(sanitizeAssistantReviewQuestion('👋'), '');
  assert.equal(sanitizeAssistantReviewQuestion('x'.repeat(401)), '');
  assert.ok(sanitizeAssistantReviewQuestion(('оригинальность ').repeat(21)).length <= 160);
});

test('both feedback ratings map to count-only review reasons', () => {
  for (const [vote,reason] of [['positive','positive_feedback'],['negative','negative_feedback']] as const) {
    assert.equal(assistantFeedbackReason(vote),reason);
    assert.ok(assistantReviewReasons.includes(reason));
  }
});

test('keeps actionable unsupported fragrance questions but never raw unknown words or customer references', () => {
  assert.equal(sanitizeAssistantReviewQuestion('Я не помню название, вроде Версаче синий'), 'не помню название вроде версаче синий');
  assert.equal(sanitizeAssistantReviewQuestion('Welche Noten hat Fleur Narcotique ohne Vanille?'), 'welche noten hat fleur narcotique ohne vanille');
  assert.equal(sanitizeAssistantReviewQuestion('Иван Петров: какие ноты у Орто Париси?'), 'какие ноты орто париси');
  for(const q of ['Какие ноты у аромата, мой заказ 123?', 'Meine Bestellung, welche Noten?', 'Пароль: сирень, какие ноты?', 'Welke noten? jane＠example.com', 'Помню его, я беременна, хочу парфюм']) {
    assert.equal(sanitizeAssistantReviewQuestion(q), '', q);
  }
});

test('only unresolved records have a versioned safe excerpt', () => {
 const q='Какие ноты у Орто Париси?';
 assert.equal(assistantReviewQuestionKey('topic:product-details',q,'unresolved'),'v1|topic:product-details|какие ноты орто париси');
 assert.equal(assistantReviewQuestionKey('topic:other','Мой заказ 123','unresolved'),'topic:other');
 assert.equal(assistantReviewQuestionKey('topic:other',q,'negative_feedback'),'');
 assert.equal(assistantReviewQuestionKey('topic:other',q,'request_error'),'');
});

test('bounds the entire persisted versioned key to the database field', () => {
 const key=assistantReviewQuestionKey('topic:product-details', 'оригинальность '.repeat(24).trim(), 'unresolved');
 assert.ok(key.length <= 160);
 assert.match(key,/^v1\|topic:product-details\|(?:оригинальность )*оригинальность$/u);
});
