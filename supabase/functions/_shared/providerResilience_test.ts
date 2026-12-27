import {
  assessProviderTimestamp,
  classifyProviderException,
  classifyProviderHttpStatus,
  readProviderJson,
} from './providerResilience.ts';

Deno.test('provider status classification covers quota, timeout and server failures', () => {
  if (classifyProviderHttpStatus(429) !== 'rate_limited') throw new Error('429 must be rate limited');
  if (classifyProviderHttpStatus(504) !== 'timeout') throw new Error('504 must be timeout');
  if (classifyProviderHttpStatus(503) !== 'unavailable') throw new Error('5xx must be unavailable');
  if (classifyProviderHttpStatus(400) !== 'http_error') throw new Error('4xx must be classified');
  if (classifyProviderHttpStatus(200) !== null) throw new Error('2xx must pass');
});

Deno.test('provider exception classification distinguishes timeout from unavailable', () => {
  if (classifyProviderException(new DOMException('deadline', 'TimeoutError')) !== 'timeout') {
    throw new Error('timeout exception must be identified');
  }
  if (classifyProviderException(new Error('connection reset')) !== 'unavailable') {
    throw new Error('network exception must fail closed');
  }
});

Deno.test('provider JSON reader rejects malformed and non-object responses', async () => {
  const malformed = await readProviderJson(new Response('{bad json', { status: 200 }));
  if (malformed.ok || malformed.reason !== 'malformed_response') throw new Error('malformed JSON must be rejected');
  const scalar = await readProviderJson(new Response('42', { status: 200 }));
  if (scalar.ok || scalar.reason !== 'malformed_response') throw new Error('scalar response must be rejected');
  const quota = await readProviderJson(new Response('{}', { status: 429 }));
  if (quota.ok || quota.reason !== 'rate_limited') throw new Error('quota response must be rejected');
});

Deno.test('provider timestamp validation identifies stale and future data', () => {
  const now = Date.parse('2026-12-27T12:00:00.000Z');
  if (assessProviderTimestamp('2026-12-27T11:59:00.000Z', now) !== 'fresh') throw new Error('fresh timestamp failed');
  if (assessProviderTimestamp('2026-12-27T11:00:00.000Z', now) !== 'stale') throw new Error('stale timestamp failed');
  if (assessProviderTimestamp('2026-12-27T12:10:00.000Z', now) !== 'future-dated') throw new Error('future timestamp failed');
  if (assessProviderTimestamp('bad', now) !== 'unknown') throw new Error('invalid timestamp must be unknown');
});
