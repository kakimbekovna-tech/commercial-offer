type Bucket = number[];

const store = new Map<string, Bucket>();

const MAX_KEYS = 10_000;

export type RateLimitResult =
  | { ok: true }
  | { ok: false; retryAfterSec: number };

function pruneBucket(timestamps: Bucket, windowStart: number): Bucket {
  return timestamps.filter((t) => t > windowStart);
}

function maybeEvictOldest() {
  if (store.size <= MAX_KEYS) return;
  const first = store.keys().next().value;
  if (first !== undefined) store.delete(first);
}

/**
 * Fixed-window counter per key (in-memory, per process).
 * Suitable for MVP single-node Docker; not shared across replicas.
 */
export function checkRateLimit(input: {
  key: string;
  limit: number;
  windowMs: number;
  now?: number;
}): RateLimitResult {
  const now = input.now ?? Date.now();
  const windowStart = now - input.windowMs;
  const prev = store.get(input.key) ?? [];
  const recent = pruneBucket(prev, windowStart);

  if (recent.length >= input.limit) {
    const oldest = recent[0] ?? now;
    const retryAfterSec = Math.max(
      1,
      Math.ceil((oldest + input.windowMs - now) / 1000)
    );
    store.set(input.key, recent);
    return { ok: false, retryAfterSec };
  }

  recent.push(now);
  store.set(input.key, recent);
  maybeEvictOldest();
  return { ok: true };
}

/** Test helper — clears all buckets. */
export function resetRateLimitStore() {
  store.clear();
}
