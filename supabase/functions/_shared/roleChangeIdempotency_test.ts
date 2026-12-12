import { claimIdempotencyKey } from './roleChangeIdempotency.ts';

function assert(value: unknown, message: string): asserts value {
  if (!value) throw new Error(message);
}

Deno.test('admits a request key once and rejects its replay', async () => {
  const records = new Map<string, unknown>();
  const db = {
    async runTransaction<T>(work: (tx: {
      get: (key: string) => Promise<{ exists: boolean }>;
      create: (key: string, value: unknown) => void;
    }) => Promise<T>): Promise<T> {
      return work({
        get: async (key) => ({ exists: records.has(key) }),
        create: (key, value) => { records.set(key, value); },
      });
    },
  };
  const record = { actorUid: 'admin-a', targetUid: 'staff-b', status: 'processing' };
  assert(await claimIdempotencyKey(db, 'admin-a/request-1', record), 'first request must be admitted');
  assert(!(await claimIdempotencyKey(db, 'admin-a/request-1', record)), 'replay must be rejected');
  assert(records.size === 1, 'replay must not create a second record');
});

Deno.test('scopes request keys to the caller', async () => {
  const records = new Map<string, unknown>();
  const db = {
    async runTransaction<T>(work: (tx: {
      get: (key: string) => Promise<{ exists: boolean }>;
      create: (key: string, value: unknown) => void;
    }) => Promise<T>): Promise<T> {
      return work({
        get: async (key) => ({ exists: records.has(key) }),
        create: (key, value) => { records.set(key, value); },
      });
    },
  };
  assert(await claimIdempotencyKey(db, 'admin-a/request-1', { actorUid: 'admin-a' }), 'first caller admitted');
  assert(await claimIdempotencyKey(db, 'admin-b/request-1', { actorUid: 'admin-b' }), 'different caller has separate keyspace');
});

Deno.test('preserves failed claims as locked records rather than replaying them', async () => {
  const records = new Map<string, { status: string }>();
  const db = {
    async runTransaction<T>(work: (tx: {
      get: (key: string) => Promise<{ exists: boolean }>;
      create: (key: string, value: { status: string }) => void;
    }) => Promise<T>): Promise<T> {
      return work({
        get: async (key) => ({ exists: records.has(key) }),
        create: (key, value) => { records.set(key, value); },
      });
    },
  };
  await claimIdempotencyKey(db, 'admin-a/request-1', { status: 'processing' });
  records.set('admin-a/request-1', { status: 'requires_review' });
  assert(!(await claimIdempotencyKey(db, 'admin-a/request-1', { status: 'processing' })), 'failed request must remain locked');
  assert(records.get('admin-a/request-1')?.status === 'requires_review', 'reconciliation state must remain intact');
});


Deno.test('concurrent submissions of the same key admit exactly one request', async () => {
  const records = new Map<string, unknown>();
  let tail = Promise.resolve();
  const db = {
    async runTransaction<T>(work: (tx: {
      get: (key: string) => Promise<{ exists: boolean }>;
      create: (key: string, value: unknown) => void;
    }) => Promise<T>): Promise<T> {
      let release!: () => void;
      const previous = tail;
      tail = new Promise<void>((resolve) => { release = resolve; });
      await previous;
      try {
        return await work({
          get: async (key) => ({ exists: records.has(key) }),
          create: (key, value) => { records.set(key, value); },
        });
      } finally {
        release();
      }
    },
  };
  const outcomes = await Promise.all([
    claimIdempotencyKey(db, 'admin-a/request-concurrent', { actorUid: 'admin-a' }),
    claimIdempotencyKey(db, 'admin-a/request-concurrent', { actorUid: 'admin-a' }),
  ]);
  assert(outcomes.filter(Boolean).length === 1, 'exactly one concurrent request must be admitted');
  assert(records.size === 1, 'only one idempotency record may exist');
});


Deno.test('rejects reuse of a request ID with a different payload', async () => {
  const records = new Map<string, unknown>();
  const db = {
    async runTransaction<T>(work: (tx: {
      get: (key: string) => Promise<{ exists: boolean }>;
      create: (key: string, value: unknown) => void;
    }) => Promise<T>): Promise<T> {
      return work({
        get: async (key) => ({ exists: records.has(key) }),
        create: (key, value) => { records.set(key, value); },
      });
    },
  };
  assert(await claimIdempotencyKey(db, 'admin-a/request-payload', {
    actorUid: 'admin-a', targetUid: 'staff-a', requestedRole: 'viewer',
  }), 'initial payload must be admitted');
  assert(!(await claimIdempotencyKey(db, 'admin-a/request-payload', {
    actorUid: 'admin-a', targetUid: 'staff-b', requestedRole: 'dispatcher',
  })), 'same key with altered payload must be rejected');
  const saved = records.get('admin-a/request-payload') as { targetUid: string; requestedRole: string };
  assert(saved.targetUid === 'staff-a' && saved.requestedRole === 'viewer', 'original payload must remain unchanged');
});
