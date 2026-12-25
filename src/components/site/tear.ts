/*
 * A hole torn in the paper, as a clip-path: the same number of points whether it is a crack or wide
 * open, so one can turn into the other. Its right side runs off the page.
 */

const TOP = 26;
const SIDE = 14;

const random = (seed: number) => {
  let s = seed;
  return () => (s = (s * 16807) % 2147483647) / 2147483647 - 0.5;
};
const clamp01 = (x: number) => Math.min(1, Math.max(0, x));

/** One edge of paper, `inset` percent in from its box, `open` from 0 (a crack at `y` percent) to 1. */
export function tear(seed: number, inset: number, open = 1, y = 50) {
  const r = random(seed);
  const points: string[] = [];
  const put = (x: number, to: number, thick: number) => {
    // it gives way from the list's side first
    const k = clamp01(open * 1.7 - (x / 100) * 0.7);
    const e = 1 - (1 - k) ** 3;
    points.push(`${x.toFixed(2)}% ${(y + thick + (to - y - thick) * e).toFixed(2)}%`);
  };
  const crack = open > 0 ? 0.35 : 0;
  for (let i = 0; i <= TOP; i++) {
    const u = i / TOP;
    put(inset + (100 - inset) * u, inset + r() * 2.6, -crack + r() * 1.6);
  }
  for (let i = TOP; i >= 0; i--) {
    const u = i / TOP;
    put(inset + (100 - inset) * u, 100 - inset + r() * 2.6, crack + r() * 1.6);
  }
  for (let i = SIDE - 1; i > 0; i--) {
    const u = i / SIDE;
    put(Math.max(0, inset + r() * 1.9), inset + (100 - 2 * inset) * u, 0);
  }
  return `polygon(${points.join(",")})`;
}

/** The three sheets the hole goes through, outermost first. */
export const SHEETS = [
  { seed: 11, inset: 1.3 },
  { seed: 29, inset: 2.6 },
  { seed: 47, inset: 4 },
] as const;
