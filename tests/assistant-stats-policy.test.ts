import {test} from 'node:test';
import assert from 'node:assert/strict';
import {shouldRecordAssistantStats} from '../src/shared/lib/assistant-stats-policy';

test('only production visitor and customer traffic is eligible', () => {
  for (const role of [null, 'USER']) {
    assert.equal(shouldRecordAssistantStats('production', role, 'ADMIN'), true);
    for (const env of ['preview', 'development', undefined]) {
      assert.equal(shouldRecordAssistantStats(env, role, 'ADMIN'), false);
    }
  }
  assert.equal(shouldRecordAssistantStats('production', 'ADMIN', 'ADMIN'), false);
  assert.equal(shouldRecordAssistantStats('production', undefined, 'ADMIN'), false);
});
