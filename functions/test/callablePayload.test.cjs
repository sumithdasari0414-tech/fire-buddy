const test = require('node:test');
const assert = require('node:assert/strict');
const { isBoundedCallablePayload } = require('../lib/callablePayload');

test('accepts undefined and bounded JSON payloads', () => {
  assert.equal(isBoundedCallablePayload(undefined), true);
  assert.equal(isBoundedCallablePayload({
    requestId: 'request-001',
    draft: { category: 'fire', location: { description: 'North entrance' } },
  }), true);
});

test('rejects oversized serialized payloads and strings', () => {
  assert.equal(isBoundedCallablePayload({ note: 'x'.repeat(33 * 1024) }), false);
  assert.equal(isBoundedCallablePayload({ note: 'x'.repeat(17 * 1024) }), false);
});

test('rejects excessive nesting, node counts, object keys and array items', () => {
  let nested = 'leaf';
  for (let i = 0; i < 10; i += 1) nested = { child: nested };
  assert.equal(isBoundedCallablePayload(nested), false);
  assert.equal(isBoundedCallablePayload(Array.from({ length: 101 }, () => 1)), false);
  assert.equal(isBoundedCallablePayload(Object.fromEntries(
    Array.from({ length: 65 }, (_, i) => ['k' + i, i]),
  )), false);
  assert.equal(isBoundedCallablePayload(Array.from({ length: 513 }, () => 1)), false);
});

test('rejects unsupported values and non-finite numbers', () => {
  assert.equal(isBoundedCallablePayload({ value: Number.NaN }), false);
  assert.equal(isBoundedCallablePayload({ value: Number.POSITIVE_INFINITY }), false);
  assert.equal(isBoundedCallablePayload({ value: () => undefined }), false);
  assert.equal(isBoundedCallablePayload({ value: 1n }), false);
});
