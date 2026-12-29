import { readBoundedJson } from './bounded-json.ts';

Deno.test('bounded JSON accepts a small valid request', async () => {
  const req = new Request('http://localhost', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ action: 'create' }),
  });
  const result = await readBoundedJson(req, 64);
  if (!result.ok || (result.value as { action?: string }).action !== 'create') {
    throw new Error('Expected valid JSON payload to be accepted');
  }
});

Deno.test('bounded JSON rejects a declared oversized request before reading it', async () => {
  const req = new Request('http://localhost', {
    method: 'POST',
    headers: { 'content-length': '1000' },
    body: '{}',
  });
  const result = await readBoundedJson(req, 64);
  if (result.ok || result.status !== 413) throw new Error('Expected oversized request to be rejected');
});

Deno.test('bounded JSON rejects a streamed body that crosses the limit', async () => {
  const req = new Request('http://localhost', {
    method: 'POST',
    body: new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(new TextEncoder().encode('{"value":"'));
        controller.enqueue(new Uint8Array(80).fill(97));
        controller.enqueue(new TextEncoder().encode('"}'));
        controller.close();
      },
    }),
  });
  const result = await readBoundedJson(req, 64);
  if (result.ok || result.status !== 413) throw new Error('Expected streamed body to be rejected');
});

Deno.test('bounded JSON rejects malformed JSON', async () => {
  const req = new Request('http://localhost', { method: 'POST', body: '{invalid' });
  const result = await readBoundedJson(req, 64);
  if (result.ok || result.status !== 400) throw new Error('Expected malformed JSON to be rejected');
});
