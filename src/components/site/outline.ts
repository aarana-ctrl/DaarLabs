/*
 * The outlines of things on the page, as lines a current can run along: the letters of a word, or the
 * edge of a box. Letters are read off a drawing of them, so any face works and nothing is shipped.
 */

export type Point = [number, number];

/** Repeatable chance, so a bolt keeps the shape it struck with. */
export function dice(seed: number) {
  let s = seed * 9301 + 49297;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

/** A jagged way from one point to another: the middle of every stretch is knocked aside, then again. */
export function jagged(a: Point, b: Point, stray: number, roll: () => number): Point[] {
  let path = [a, b];
  let s = Math.hypot(b[0] - a[0], b[1] - a[1]) * stray;
  while (s > 1.4) {
    path = path.flatMap((p, i) => {
      const q = path[i + 1];
      if (!q) return [p];
      const l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1;
      const o = (roll() - 0.5) * 2 * s;
      return [
        p,
        [(p[0] + q[0]) / 2 - ((q[1] - p[1]) / l) * o, (p[1] + q[1]) / 2 + ((q[0] - p[0]) / l) * o],
      ] as Point[];
    });
    s *= 0.5;
  }
  return path;
}

export const line = (points: Point[], shut = false) =>
  points.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`).join("") +
  (shut ? "Z" : "");

/** Drop the points a straight line would have passed through anyway. */
function thin(points: Point[], off: number): Point[] {
  if (points.length < 3) return points;
  const [a, b] = [points[0]!, points[points.length - 1]!];
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
  let far = 0;
  let at = 0;
  for (let i = 1; i < points.length - 1; i++) {
    const p = points[i]!;
    const d = l
      ? Math.abs((b[0] - a[0]) * (a[1] - p[1]) - (a[0] - p[0]) * (b[1] - a[1])) / l
      : Math.hypot(p[0] - a[0], p[1] - a[1]);
    if (d > far) [far, at] = [d, i];
  }
  if (far <= off) return [a, b];
  return [...thin(points.slice(0, at + 1), off).slice(0, -1), ...thin(points.slice(at), off)];
}

/** The edges of a shape drawn in a canvas, as closed lines in its own pixels. */
function edges(data: Uint8ClampedArray, w: number, h: number): Point[][] {
  const at = (x: number, y: number) => data[(y * w + x) * 4 + 3]! - 127.5;
  const next = new Map<string, Point>();
  const key = (p: Point) => `${p[0].toFixed(3)},${p[1].toFixed(3)}`;
  for (let y = 0; y < h - 1; y++)
    for (let x = 0; x < w - 1; x++) {
      const [a, b, c, d] = [at(x, y), at(x + 1, y), at(x + 1, y + 1), at(x, y + 1)];
      const kind = (a > 0 ? 8 : 0) | (b > 0 ? 4 : 0) | (c > 0 ? 2 : 0) | (d > 0 ? 1 : 0);
      if (kind === 0 || kind === 15) continue;
      const T: Point = [x + a / (a - b), y];
      const R: Point = [x + 1, y + b / (b - c)];
      const B: Point = [x + d / (d - c), y + 1];
      const L: Point = [x, y + a / (a - d)];
      // the inside always on the same hand, so every piece leads to the next
      const go = (p: Point, q: Point) => next.set(key(p), q);
      if (kind === 1) go(B, L);
      else if (kind === 2) go(R, B);
      else if (kind === 3) go(R, L);
      else if (kind === 4) go(T, R);
      else if (kind === 5) {
        go(T, L);
        go(B, R);
      } else if (kind === 6) go(T, B);
      else if (kind === 7) go(T, L);
      else if (kind === 8) go(L, T);
      else if (kind === 9) go(B, T);
      else if (kind === 10) {
        go(L, B);
        go(R, T);
      } else if (kind === 11) go(R, T);
      else if (kind === 12) go(L, R);
      else if (kind === 13) go(B, R);
      else go(L, B);
    }
  const out: Point[][] = [];
  while (next.size) {
    const [start, second] = next.entries().next().value!;
    const loop: Point[] = [];
    let k = start;
    let p: Point | undefined = second;
    while (p) {
      next.delete(k);
      loop.push(p);
      k = key(p);
      p = next.get(k);
    }
    if (loop.length > 8) out.push(loop);
  }
  return out;
}

export type Letter = { d: string; x: number; loop: Point[] };

/** The outline of every letter in an element, in pixels from another element's corner. */
export function lettersOf(el: HTMLElement, from: DOMRect): Letter[] {
  const canvas = document.createElement("canvas");
  const c = canvas.getContext("2d", { willReadFrequently: true });
  const walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  const out: Letter[] = [];
  if (!c) return out;
  const range = document.createRange();
  for (let node = walk.nextNode(); node; node = walk.nextNode()) {
    const css = getComputedStyle(node.parentElement!);
    const size = parseFloat(css.fontSize);
    // small letters are read from a larger drawing
    const k = Math.max(1, Math.min(4, 160 / size));
    const font = `${css.fontWeight} ${size * k}px ${css.fontFamily}`;
    [...node.textContent!].forEach((ch, i) => {
      if (!ch.trim()) return;
      range.setStart(node!, i);
      range.setEnd(node!, i + 1);
      const b = range.getBoundingClientRect();
      c.font = font;
      const m = c.measureText(ch);
      const pad = 6;
      const w = Math.ceil(m.actualBoundingBoxLeft + m.actualBoundingBoxRight) + pad * 2;
      const h = Math.ceil(m.actualBoundingBoxAscent + m.actualBoundingBoxDescent) + pad * 2;
      canvas.width = w;
      canvas.height = h;
      c.font = font;
      c.fillText(ch, pad + m.actualBoundingBoxLeft, pad + m.actualBoundingBoxAscent);
      const x0 = b.left - from.left - (pad + m.actualBoundingBoxLeft) / k;
      const y0 = b.top - from.top + (m.fontBoundingBoxAscent - m.actualBoundingBoxAscent - pad) / k;
      for (const raw of edges(c.getImageData(0, 0, w, h).data, w, h)) {
        const loop = thin(raw, 0.5).map(
          (p) => [x0 + (p[0] + 0.5) / k, y0 + (p[1] + 0.5) / k] as Point,
        );
        out.push({ d: line(loop, true), x: x0, loop });
      }
    });
  }
  return out;
}

/** The two ways round a box from the middle of its top to the middle of its foot. */
export function roundBox(x: number, y: number, w: number, h: number, r: number): string[] {
  const q = Math.min(r, w / 2, h / 2);
  const side = (s: 1 | -1) => {
    const e = x + w / 2 + (s * w) / 2;
    return `M${x + w / 2} ${y}H${e - s * q}Q${e} ${y} ${e} ${y + q}V${y + h - q}Q${e} ${y + h} ${e - s * q} ${y + h}H${x + w / 2}`;
  };
  return [side(1), side(-1)];
}
