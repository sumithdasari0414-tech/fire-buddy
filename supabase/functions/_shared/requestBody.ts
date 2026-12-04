export type RequestBodySizeResult = 'ok' | 'too_large' | 'unreadable';

/**
 * Counts request bytes without buffering the body. A clone preserves the original
 * stream for the handler to parse after authorization succeeds.
 */
export async function inspectRequestBodySize(
  req: Request,
  maxBytes: number,
): Promise<RequestBodySizeResult> {
  if (!Number.isSafeInteger(maxBytes) || maxBytes < 0) {
    throw new RangeError('maxBytes must be a non-negative safe integer');
  }
  if (!req.body) return 'ok';
  let reader: ReadableStreamDefaultReader<Uint8Array> | undefined;
  let total = 0;
  try {
    reader = req.clone().body?.getReader();
    if (!reader) return 'unreadable';
    for (;;) {
      const { done, value } = await reader.read();
      if (done) return 'ok';
      total += value.byteLength;
      if (total > maxBytes) {
        // A cloned request body is a tee; awaiting cancellation can wait for the
        // untouched original branch. The handler returns immediately on this result.
        void reader.cancel().catch(() => undefined);
        return 'too_large';
      }
    }
  } catch {
    return 'unreadable';
  } finally {
    reader?.releaseLock();
  }
}
