import * as THREE from "three";
import { createHeat } from "./heat";
import { createPass, pass } from "./live";
import { createLiquid, LIQUID_MIX, type Drop } from "./liquid";
import type { createTrident, TridentMaps } from "./trident-live";

/*
 * The storm with the heat under it, and a liquid on the pointer that lets it through. Left alone it
 * wanders over the prongs; it keeps off everything written, so every word stays whole.
 */

type Spot = { x: number; y: number };
export type Box = { l: number; r: number; t: number; b: number };

export function createUnder(
  renderer: THREE.WebGLRenderer,
  metal: ReturnType<typeof createTrident>,
  maps: TridentMaps,
  storm: THREE.WebGLRenderTarget,
) {
  const heat = createHeat(renderer, metal, maps, false);
  const liquid = createLiquid(renderer, { rows: 380 });
  const screen = createPass();
  const mix = pass(`#define BEND 90.\n${LIQUID_MIX}`, {
    tTop: { value: storm.texture },
    tUnder: { value: heat.texture },
    tPhi: { value: null },
    tBody: { value: null },
    uSize: { value: new THREE.Vector2(1, 1) },
    uTime: { value: 0 },
    uSheen: { value: 0.55 },
    uPlain: { value: -1 },
  });
  let head: Spot | null = null;
  const tail = [9, 5, 3].map((k) => ({ x: 0, y: 0, k }));
  let size = 0;

  return {
    /** Build everything it draws with ahead of time, so nothing stops when it is first shown. */
    async ready(camera: THREE.Camera) {
      await Promise.all([heat.ready(camera), screen.ready(renderer, mix)]);
      liquid.step(0.016, [], { at: [0, 0], reach: 0 }, 0.2);
      liquid.clear();
    },
    resize(w: number, h: number, ratio: number) {
      liquid.resize(w, h);
      heat.resize(w, h, ratio);
      mix.uniforms.uSize!.value.set(w, h);
    },
    /** Lay the storm on the screen with the heat under it. */
    draw(o: {
      dt: number;
      t: number;
      w: number;
      h: number;
      camera: THREE.Camera;
      /** Where the trident stands: its middle, its width, its lean. */
      stand: [number, number, number, number];
      /** The end of its middle prong. */
      tip: Spot;
      /** The foot of the row of ways: it stays under it. */
      roof: number;
      words: Box[];
      hand: { x: number; y: number; on: boolean };
      /** The trident has landed; until then, and once it leaves, there is only the storm. */
      open: boolean;
      reduced: boolean;
    }) {
      const { dt, t, w, h, tip } = o;
      size += ((o.open ? 1 : 0) - size) * (1 - Math.exp(-dt * 4));
      const R = Math.min(h * 0.19, w * 0.22) * (1 + 0.05 * Math.sin(t * 1.9));
      const clear = (x: number, y: number, r: number): Spot => {
        for (const b of o.words) {
          const nx = Math.min(b.r, Math.max(b.l, x));
          const ny = Math.min(b.b, Math.max(b.t, y));
          const d = Math.hypot(x - nx, y - ny);
          if (d >= r) continue;
          if (d > 0.01) {
            x = nx + ((x - nx) / d) * r;
            y = ny + ((y - ny) / d) * r;
          } else x = b.r < tip.x ? b.r + r : b.l - r;
        }
        return { x, y: Math.max(y, o.roof + r) };
      };
      const goal = o.hand.on
        ? o.hand
        : {
            x: tip.x + Math.sin(t * 0.52) * R * 0.95,
            y: tip.y + R * (0.95 + 0.4 * Math.sin(t * 0.83 + 1)),
          };
      const { x, y } = clear(goal.x, goal.y, R * 1.06);
      if (!head) {
        head = { x, y };
        tail.forEach((b) => Object.assign(b, { x, y }));
      }
      const k = o.reduced ? 1 : 1 - Math.exp(-dt * (o.hand.on ? 20 : 2.4));
      const was = { ...head };
      head.x += (x - head.x) * k;
      head.y += (y - head.y) * k;
      const drops: Drop[] = [];
      if (size > 0.05) {
        const a = { ax: was.x, ay: was.y, bx: head.x, by: head.y, r: R * size };
        drops.push(a);
        const vx = (head.x - was.x) / dt;
        const vy = (head.y - was.y) / dt;
        const most = Math.min(1, 1500 / (Math.hypot(vx, vy) || 1));
        if (!o.reduced) {
          liquid.push(a, vx * most, vy * most, 0.012);
          tail.forEach((b, i) => {
            const old = { ...b };
            const e = 1 - Math.exp(-dt * b.k * (o.hand.on ? 1 : 0.4));
            const swing = R * 0.7 * Math.sin(t * (0.7 + i * 0.3) + i * 2);
            const r = R * [0.7, 0.48, 0.32][i]!;
            const g = clear(head!.x + swing, head!.y - swing * 0.6, r * 1.1);
            b.x += (g.x - b.x) * e;
            b.y += (g.y - b.y) * e;
            drops.push({ ax: old.x, ay: old.y, bx: b.x, by: b.y, r: r * size });
          });
        }
      }
      liquid.step(dt, drops, { at: [0, 0], reach: 0 }, 0.46);
      heat.draw(o.camera, o.stand);
      const m = mix.uniforms;
      m.tPhi!.value = liquid.field;
      m.tBody!.value = liquid.body;
      m.uTime!.value = t;
      screen.render(renderer, mix, null);
    },
    dispose() {
      liquid.dispose();
      heat.dispose();
      screen.dispose();
      mix.dispose();
    },
  };
}
