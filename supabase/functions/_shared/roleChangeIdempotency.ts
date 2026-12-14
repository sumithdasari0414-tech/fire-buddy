export interface IdempotencyTransaction<Ref, Data> {
  get(ref: Ref): Promise<{ exists: boolean }>;
  create(ref: Ref, data: Data): unknown;
}

export interface IdempotencyDatabase<Ref, Data> {
  runTransaction<T>(work: (tx: IdempotencyTransaction<Ref, Data>) => Promise<T>): Promise<T>;
}

/** Atomically admit a key once. A previously claimed key is never replayed. */
export async function claimIdempotencyKey<Ref, Data>(
  database: IdempotencyDatabase<Ref, Data>,
  ref: Ref,
  record: Data,
): Promise<boolean> {
  return database.runTransaction(async (tx) => {
    const existing = await tx.get(ref);
    if (existing.exists) return false;
    tx.create(ref, record);
    return true;
  });
}
