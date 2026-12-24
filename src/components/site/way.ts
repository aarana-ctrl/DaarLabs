/*
 * The route between two stops, in shares of the box it crosses: straight down beside the product,
 * then over to the other side of the page before the next one begins, and down to its stop.
 */

/** Where the turn across begins and ends: under one product's caption, above the next product. */
const TURN = 77;
const OVER = 90;
/** About how large the box is drawn, so the lightning is jagged by the same amount both ways. */
const W = 440;
const H = 860;

const curve = (t: number): [number, number] => {
  if (t < 0.5) return [0, (t / 0.5) * TURN];
  if (t > 0.88) return [100, OVER + ((t - 0.88) / 0.12) * (100 - OVER)];
  const k = (t - 0.5) / 0.38;
  const s = k * k * (3 - 2 * k);
  return [100 * s, TURN + (OVER - TURN) * k];
};

/** The same scatter on the server and in the browser. */
const scatter = (seed: number) => {
  let s = seed * 7919 + 13;
  return () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647 - 0.5;
  };
};

export function way(n: number) {
  const over = (x: number) => (n % 2 ? x : 100 - x);
  const at = (t: number) => {
    const [x, y] = curve(t);
    return `${over(x).toFixed(2)} ${y.toFixed(2)}`;
  };
  const path = `M${Array.from({ length: 41 }, (_, i) => at(i / 40)).join("L")}`;
  const bolts = [1, 2, 3].map((v) => {
    const r = scatter(n * 3 + v);
    const steps = 64;
    const points = Array.from({ length: steps + 1 }, (_, i) => {
      const [x, y] = curve(i / steps);
      const out = i && i < steps ? 9 : 0;
      return `${(over(x) + ((r() * out) / W) * 100).toFixed(2)} ${(y + ((r() * out) / H) * 100).toFixed(2)}`;
    });
    return `M${points.join("L")}`;
  });
  return { path, bolts };
}
