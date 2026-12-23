import type { createBolts } from "./bolts";

type Spot = { x: number; y: number };

/** The storm answers a click anywhere there is nothing to press: lightning from the nearest prong. */
export function createZap(stage: HTMLElement, canvas: HTMLElement, hit: () => void) {
  const at = { x: 0, y: 0 };
  let on = 0;
  let seed = 0;
  const click = (e: MouseEvent) => {
    if ((e.target as Element).closest("a, button, input, textarea, label")) return;
    if (window.getSelection()?.toString()) return;
    const b = canvas.getBoundingClientRect();
    at.x = e.clientX - b.left;
    at.y = e.clientY - b.top;
    on = 1;
    seed++;
    hit();
  };
  stage.addEventListener("click", click);
  return {
    /** Draw what is left of the last one; says how strong it still is. */
    draw(bolts: ReturnType<typeof createBolts>, tips: Spot[], t: number, dt: number) {
      if (on <= 0) return 0;
      on = Math.max(0, on - dt / 0.55);
      const far = (s: Spot) => Math.hypot(s.x - at.x, s.y - at.y);
      const from = tips.reduce((a, b) => (far(a) < far(b) ? a : b));
      for (let n = 0; n < 2; n++)
        bolts.strike(from.x, from.y, at.x, at.y, t, {
          width: (n ? 2 : 4.4) * on + 0.6,
          jag: n ? 0.18 : 0.1,
          forks: 6 - n * 3,
          seed: 160 + n * 7 + seed,
          power: on,
        });
      // and it scatters where it lands
      for (let n = 0; n < 5; n++) {
        const a = n * 1.256 + seed;
        const l = 34 + 26 * Math.abs(Math.sin(n * 7 + seed));
        bolts.strike(at.x, at.y, at.x + Math.cos(a) * l, at.y + Math.sin(a) * l, t, {
          width: 1.2,
          jag: 0.25,
          forks: 1,
          seed: 180 + n,
          power: on * 0.8,
        });
      }
      return on;
    },
    dispose: () => stage.removeEventListener("click", click),
  };
}
