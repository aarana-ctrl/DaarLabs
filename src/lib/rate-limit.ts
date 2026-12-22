/**
 * A few messages per address every ten minutes. It lives in the server's memory: each instance keeps
 * its own count and forgets it when it stops, which is enough to stop a form being hammered.
 */
const WINDOW = 10 * 60_000;
const MOST = 5;
const seen = new Map<string, number[]>();

export function allow(who: string, now = Date.now()): boolean {
  for (const [k, times] of seen) if (now - times[times.length - 1]! > WINDOW) seen.delete(k);
  const recent = (seen.get(who) ?? []).filter((t) => now - t < WINDOW);
  if (recent.length >= MOST) return false;
  seen.set(who, [...recent, now]);
  return true;
}
