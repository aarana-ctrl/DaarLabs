import { useEffect, useRef } from "react";
import { reducedMotion } from "./hooks";

type Point = [number, number];

/** A jagged path from one point to another: the middle of every stretch is knocked aside, then again. */
function jagged(a: Point, b: Point, stray: number): Point[] {
  let path = [a, b];
  let s = Math.hypot(b[0] - a[0], b[1] - a[1]) * stray;
  while (path.length < 60 && s > 1) {
    path = path.flatMap((p, i) => {
      const q = path[i + 1];
      if (!q) return [p];
      const l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1;
      const o = (Math.random() - 0.5) * 2 * s;
      return [
        p,
        [(p[0] + q[0]) / 2 - ((q[1] - p[1]) / l) * o, (p[1] + q[1]) / 2 + ((q[0] - p[0]) / l) * o],
      ] as Point[];
    });
    s *= 0.52;
  }
  return path;
}

/**
 * The home page's storm for the pages without the trident: the half ring, the rain, and lightning
 * that leaves the ring for whatever is about to be pressed (data-strike) or wherever the storm is
 * clicked. It sits behind its parent's content and listens there; it draws only while something is
 * striking. Each page places the ring in its own styles (site.css, .dl-storm).
 */
export function Storm() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const ringRef = useRef<HTMLElement>(null);
  useEffect(() => {
    const canvas = canvasRef.current;
    const ring = ringRef.current;
    const home = canvas?.parentElement?.parentElement;
    const c = canvas?.getContext("2d");
    if (!canvas || !ring || !home || !c) return;
    const still = reducedMotion();
    let raf = 0;
    let then = 0;
    let target: HTMLElement | null = null;
    let hold = 0;
    /** A strike that lands once and is gone. */
    let shot: { from: Point; to: Point; left: number } | null = null;
    let paths: [Point[], number][] = [];
    let next = 0;

    const size = () => {
      const k = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = Math.round(canvas.clientWidth * k);
      canvas.height = Math.round(canvas.clientHeight * k);
      c.setTransform(k, 0, 0, k, 0, 0);
      c.lineJoin = "round";
      c.globalCompositeOperation = "lighter";
    };
    /** The point of the half ring nearest to a place. */
    const nearest = (x: number, y: number): Point => {
      const o = canvas.getBoundingClientRect();
      const b = ring.getBoundingClientRect();
      const r = b.width / 2;
      const cx = b.left - o.left + r;
      const cy = b.top - o.top + r;
      let a = Math.atan2(x - cx, cy - y);
      a = Math.max(-1.3, Math.min(1.3, a));
      return [cx + Math.sin(a) * r, cy - Math.cos(a) * r];
    };
    const bolt = (from: Point, to: Point, width: number) => {
      const path = jagged(from, to, 0.13);
      paths.push([path, width]);
      const far = Math.hypot(to[0] - from[0], to[1] - from[1]);
      for (let n = 0; n < 4; n++) {
        const i = 2 + Math.floor(Math.random() * (path.length * 0.8));
        const p = path[i];
        if (!p) continue;
        const a =
          Math.atan2(to[1] - from[1], to[0] - from[0]) +
          (Math.random() < 0.5 ? -1 : 1) * (0.4 + Math.random() * 0.6);
        const l = Math.min(130, far * (0.12 + Math.random() * 0.2));
        paths.push([
          jagged(p, [p[0] + Math.cos(a) * l, p[1] + Math.sin(a) * l], 0.16),
          width * 0.5,
        ]);
      }
    };
    const draw = (now: number) => {
      const dt = Math.min(0.05, (now - then) / 1000 || 0.016);
      then = now;
      hold += ((target ? 1 : 0) - hold) * (1 - Math.exp(-dt * 11));
      if (shot) {
        shot.left -= dt / 0.5;
        if (shot.left <= 0) shot = null;
      }
      const w = canvas.clientWidth;
      c.clearRect(0, 0, w, canvas.clientHeight);
      const on = Math.max(shot?.left ?? 0, hold);
      if (on < 0.02 && !target) {
        raf = 0;
        return;
      }
      // it holds a shape for a moment, then jumps to another
      if (now > next) {
        next = now + (still ? 1e9 : 62);
        paths = [];
        if (shot) bolt(shot.from, shot.to, 2.8);
        if (target?.isConnected) {
          const o = canvas.getBoundingClientRect();
          const b = target.getBoundingClientRect();
          const y = b.top - o.top + 1;
          const from = nearest(b.left - o.left + b.width / 2, y);
          const x = b.left - o.left + (from[0] > b.left - o.left + b.width / 2 ? b.width - 18 : 18);
          bolt(from, [x, y], 2);
        }
      }
      for (const [width, color, alpha] of [
        [9, "#2f8fd8", 0.16],
        [3.4, "#58c4ff", 0.42],
        [1, "#f2fbff", 1],
      ] as const) {
        c.strokeStyle = color;
        c.globalAlpha = alpha * on;
        for (const [path, k] of paths) {
          c.lineWidth = width * k * 0.75;
          c.beginPath();
          path.forEach((p, i) => (i ? c.lineTo(...p) : c.moveTo(...p)));
          c.stroke();
        }
      }
      raf = requestAnimationFrame(draw);
    };
    const wake = () => {
      next = 0;
      if (raf) return;
      then = performance.now();
      raf = requestAnimationFrame(draw);
    };
    const call = (el: Element | null) => {
      const now = el?.closest<HTMLElement>("[data-strike]") ?? null;
      if (now === target) return;
      if (now) {
        target = now;
        wake();
      } else target = null;
    };
    const over = (e: PointerEvent) => {
      if (e.pointerType === "mouse") call(e.target as Element);
    };
    const focus = (e: FocusEvent) => {
      if ((e.target as Element).matches(":focus-visible")) call(e.target as Element);
    };
    const away = () => call(null);
    const click = (e: MouseEvent) => {
      if ((e.target as Element).closest("a, button, dialog, input, textarea, label")) return;
      if (window.getSelection()?.toString()) return;
      const o = canvas.getBoundingClientRect();
      const to: Point = [e.clientX - o.left, e.clientY - o.top];
      shot = { from: nearest(...to), to, left: 1 };
      wake();
    };
    const land = () => {
      const top = nearest(canvas.clientWidth * 2 * Math.random() - canvas.clientWidth / 2, -1e4);
      shot = { from: [top[0] + (Math.random() - 0.5) * 260, -20], to: top, left: 1 };
      wake();
    };
    size();
    const ro = new ResizeObserver(size);
    ro.observe(canvas);
    // one out of the sky onto the ring as the page opens
    const first = still ? 0 : window.setTimeout(land, 500);
    home.addEventListener("pointerover", over);
    home.addEventListener("pointerleave", away);
    home.addEventListener("focusin", focus);
    home.addEventListener("focusout", away);
    home.addEventListener("click", click);
    return () => {
      window.clearTimeout(first);
      cancelAnimationFrame(raf);
      ro.disconnect();
      home.removeEventListener("pointerover", over);
      home.removeEventListener("pointerleave", away);
      home.removeEventListener("focusin", focus);
      home.removeEventListener("focusout", away);
      home.removeEventListener("click", click);
    };
  }, []);
  return (
    <div className="dl-storm" aria-hidden>
      <i className="dl-halo" />
      <i className="dl-rain" />
      <b ref={ringRef} />
      <canvas ref={canvasRef} />
    </div>
  );
}
