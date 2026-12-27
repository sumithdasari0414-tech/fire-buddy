const MAX_SERIALIZED_BYTES = 32 * 1024;
const MAX_DEPTH = 8;
const MAX_NODES = 512;
const MAX_OBJECT_KEYS = 64;
const MAX_ARRAY_ITEMS = 100;
const MAX_STRING_LENGTH = 16 * 1024;

function visit(value: unknown, depth: number, budget: { nodes: number }): boolean {
  budget.nodes += 1;
  if (budget.nodes > MAX_NODES || depth > MAX_DEPTH) return false;
  if (value === null || typeof value === 'boolean') return true;
  if (typeof value === 'string') return value.length <= MAX_STRING_LENGTH;
  if (typeof value === 'number') return Number.isFinite(value);
  if (Array.isArray(value)) {
    if (value.length > MAX_ARRAY_ITEMS) return false;
    return value.every((item) => visit(item, depth + 1, budget));
  }
  if (typeof value !== 'object') return false;
  const prototype = Object.getPrototypeOf(value);
  if (prototype !== Object.prototype && prototype !== null) return false;
  const entries = Object.entries(value as Record<string, unknown>);
  if (entries.length > MAX_OBJECT_KEYS) return false;
  return entries.every(([key, child]) =>
    key.length <= 128 && visit(child, depth + 1, budget));
}

/**
 * Bounds untrusted callable data before any database access.
 * Undefined is accepted for read-only callables with no input.
 */
export function isBoundedCallablePayload(value: unknown): boolean {
  if (value === undefined) return true;
  try {
    const serialized = JSON.stringify(value);
    if (typeof serialized !== 'string' ||
        new TextEncoder().encode(serialized).byteLength > MAX_SERIALIZED_BYTES) return false;
    return visit(value, 0, { nodes: 0 });
  } catch {
    return false;
  }
}
