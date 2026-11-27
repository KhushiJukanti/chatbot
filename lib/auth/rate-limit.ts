// Login rate limit: 5 failed attempts per (email + IP) in a sliding 15-minute window.
// Once the limit is reached, every attempt for that key gets 429 until the window passes,
// even with the right password. In-memory for the demo (single process); see DECISIONS.md.

export const LOGIN_MAX_FAILURES = 5;
export const LOGIN_WINDOW_MS = 15 * 60 * 1000;

const store = (globalThis as unknown as { __sethuLoginFailures?: Map<string, number[]> });
const failures: Map<string, number[]> = (store.__sethuLoginFailures ??= new Map());

export function loginKey(email: string, ip: string): string {
  return `${email.trim().toLowerCase()}|${ip}`;
}

function recent(key: string, now: number): number[] {
  const list = (failures.get(key) ?? []).filter((t) => now - t < LOGIN_WINDOW_MS);
  if (list.length) failures.set(key, list);
  else failures.delete(key);
  return list;
}

export function isLimited(key: string, now = Date.now()): boolean {
  return recent(key, now).length >= LOGIN_MAX_FAILURES;
}

export function recordFailure(key: string, now = Date.now()): void {
  failures.set(key, [...recent(key, now), now]);
}

export function clearFailures(key: string): void {
  failures.delete(key);
}

export function resetRateLimitForTests(): void {
  failures.clear();
}
