// Simple in-memory login throttle (single-process — resets when the server restarts).
const MAX_ATTEMPTS = 5;
const WINDOW_MS = 15 * 60 * 1000;

interface AttemptRecord {
  count: number;
  resetAt: number;
}

const attempts = new Map<string, AttemptRecord>();

/** Seconds remaining before another attempt is allowed, or 0 if not locked. */
export function loginLockRemaining(key: string): number {
  const record = attempts.get(key);
  if (!record) return 0;
  const now = Date.now();
  if (now > record.resetAt) {
    attempts.delete(key);
    return 0;
  }
  if (record.count < MAX_ATTEMPTS) return 0;
  return Math.ceil((record.resetAt - now) / 1000);
}

export function recordLoginFailure(key: string): void {
  const now = Date.now();
  const record = attempts.get(key);
  if (!record || now > record.resetAt) {
    attempts.set(key, { count: 1, resetAt: now + WINDOW_MS });
  } else {
    record.count += 1;
  }
  // Opportunistic cleanup so the map doesn't grow forever.
  if (attempts.size > 5000) {
    for (const [k, v] of attempts) if (now > v.resetAt) attempts.delete(k);
  }
}

export function clearLoginFailures(key: string): void {
  attempts.delete(key);
}
