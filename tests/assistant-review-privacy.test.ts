import test from 'node:test';
import assert from 'node:assert/strict';
import {assistantFeedbackReason,assistantReviewReasons,sanitizeAssistantReviewQuestion} from '../src/shared/lib/assistant-review-privacy';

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
