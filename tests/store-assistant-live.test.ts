import test from 'node:test';
import assert from 'node:assert/strict';
import {faq} from '../src/shared/lib/store-assistant';
test('public order help never displays a synthetic status or echoes an order number',()=>{
  for(const [lang,q] of [['ru','Где посылка #10026?'],['de','Mein Paket #10027'],['de','Wo ist meine Bestellung?'],['de','Wo bleibt meine Bestellung?'],['de','Wann kommt meine Bestellung?']] as const){
    const answer=faq(q,lang,undefined,true);
    assert.equal(answer?.link,'profile');
    assert.doesNotMatch(answer!.text,/1002[67]|тест|testbestellung|отправлен|übergeben/i);
  }
  assert.match(faq('Где посылка #10026?','ru')!.text,/Тестовый заказ/);
});
test('public support never pretends that the conversation was forwarded',()=>{
  const answer=faq('Связаться с поддержкой','ru',undefined,true);
  assert.equal(answer?.support,true);
  assert.match(answer!.text,/открыть почту/);
  assert.doesNotMatch(answer!.text,/в тесте|отправлено/i);
});
