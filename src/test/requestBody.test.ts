// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { inspectRequestBodySize } from '../../supabase/functions/_shared/requestBody';

describe('inspectRequestBodySize', () => {
  it('accepts a body at the configured limit and preserves it for parsing', async () => {
    const req = new Request('https://example.test/function', {
      method: 'POST',
      body: JSON.stringify({ value: 'ok' }),
    });
    expect(await inspectRequestBodySize(req, new TextEncoder().encode(JSON.stringify({ value: 'ok' })).byteLength)).toBe('ok');
    await expect(req.json()).resolves.toEqual({ value: 'ok' });
  });

  it('rejects a body larger than the limit even without Content-Length', async () => {
    const req = new Request('https://example.test/function', {
      method: 'POST',
      body: 'x'.repeat(1024),
    });
    expect(req.headers.has('content-length')).toBe(false);
    expect(await inspectRequestBodySize(req, 32)).toBe('too_large');
  });

  it('accepts requests with no body', async () => {
    const req = new Request('https://example.test/function', { method: 'POST' });
    expect(await inspectRequestBodySize(req, 0)).toBe('ok');
  });

  it('reports an unreadable stream without throwing', async () => {
    const stream = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.error(new Error('synthetic stream failure'));
      },
    });
    const req = new Request('https://example.test/function', { method: 'POST', body: stream, duplex: 'half' } as RequestInit);
    expect(await inspectRequestBodySize(req, 32)).toBe('unreadable');
  });

  it('rejects an invalid byte limit', async () => {
    const req = new Request('https://example.test/function', { method: 'POST' });
    await expect(inspectRequestBodySize(req, -1)).rejects.toThrow(RangeError);
  });
});
