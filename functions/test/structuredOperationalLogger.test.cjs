const test = require('node:test');
const assert = require('node:assert/strict');
const { createOperationalLogRecord, writeOperationalLog } = require('../lib/structuredOperationalLogger');

const base = {
  eventName: 'dispatch.command',
  requestId: 'request-0001',
  action: 'dispatch.approve',
  resourceType: 'dispatch',
  outcome: 'success',
};

test('logger emits only allowlisted bounded scalar metadata', () => {
  const record = createOperationalLogRecord({
    ...base, durationMs: 125, dependency: 'firestore', errorCode: 'OK',
    phone: 'PRIVATE', email: 'PRIVATE', location: 'PRIVATE',
  });
  assert.deepEqual(record, {
    ...base, durationMs: 125, dependency: 'firestore', errorCode: 'OK',
  });
  assert.equal(Object.isFrozen(record), true);
  assert.equal(JSON.stringify(record).includes('PRIVATE'), false);
});

test('free text, malformed tokens and invalid durations are rejected', () => {
  const invalid = [
    { ...base, action: 'dispatch approve with caller phone 1234567890' },
    { ...base, requestId: 'request\nforged' },
    { ...base, durationMs: -1 },
    { ...base, durationMs: 3_600_001 },
    { ...base, dependency: 'https://example.invalid/private' },
    { ...base, errorCode: 'private details' },
  ];
  for (const input of invalid) assert.equal(createOperationalLogRecord(input), null);
});

test('write boundary does not call the sink for rejected records', () => {
  const writes = [];
  const sink = { write: (...args) => writes.push(args) };
  assert.equal(writeOperationalLog(sink, 'info', base), true);
  assert.equal(writeOperationalLog(sink, 'info', { ...base, action: 'caller: private data' }), false);
  assert.equal(writes.length, 1);
  assert.equal(Object.isFrozen(writes[0][1]), true);
});
