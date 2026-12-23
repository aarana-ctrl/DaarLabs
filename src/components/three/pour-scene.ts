import * as THREE from "three";
import { loadImage } from "./cards";
import { createLiquid, LIQUID_MIX, type Drop } from "./liquid";
import { createPass, live, pass } from "./live";

/*
 * One screen of a product in two of its themes, and a liquid that carries the other one. It follows
 * the pointer; left alone it drifts, so there is always some of each to see. pour() floods the
 * picture from a point, and the two change places.
 */

export type PourHandle = {
  /** Show picture 0 or 1, running out from a place in the frame. */
  pour: (which: 0 | 1, x: number, y: number) => void;
  destroy: () => void;
};

/** The drops behind the first: how quickly each follows, and its size against the first. */
const TAIL = [
  { k: 9, r: 0.72 },
  { k: 5.5, r: 0.5 },
  { k: 3.4, r: 0.34 },
];

export async function mountPour(o: {
  canvas: HTMLCanvasElement;
  images: [string, string];
  first: 0 | 1;
}): Promise<PourHandle> {
  const { canvas } = o;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false });
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
  renderer.autoClear = false;
  const pics = await Promise.all(
    o.images.map(async (src) => {
      const img = await loadImage(src);
      await img.decode().catch(() => undefined);
      const t = new THREE.Texture(img);
      t.colorSpace = THREE.NoColorSpace;
      t.generateMipmaps = true;
      t.minFilter = THREE.LinearMipmapLinearFilter;
      t.anisotropy = 4;
      t.needsUpdate = true;
      renderer.initTexture(t);
      return t;
    }),
  );
  const liquid = createLiquid(renderer, { rows: 360 });
  const screen = createPass();
  const u = {
    tTop: { value: pics[o.first]! },
    tUnder: { value: pics[1 - o.first]! },
    tPhi: { value: null as THREE.Texture | null },
    tBody: { value: null as THREE.Texture | null },
    uSize: { value: new THREE.Vector2(1, 1) },
    uTime: { value: 0 },
    uSheen: { value: 0.5 },
    uPlain: { value: -1 },
  };
  const mix = pass(LIQUID_MIX, u);
  let shown = o.first;
  let reach = 0;
  let flooding = false;
  let at: [number, number] = [0, 0];
  let head: { x: number; y: number } | null = null;
  const tail = TAIL.map(() => ({ x: 0, y: 0 }));

  const loop = live(renderer, canvas, {
    maxRatio: 2,
    ease: 16,
    resize(w, h) {
      liquid.resize(w, h);
      u.uSize.value.set(w, h);
    },
    frame({ dt, t, w, h, p }) {
      const inside = p.on > 0.3 && p.rx > 0 && p.ry > 0 && p.rx < w && p.ry < h;
      // by itself it wanders the right half of the picture
      const x = inside ? p.x : w * (0.7 + 0.15 * Math.sin(t * 0.43));
      const y = inside ? p.y : h * (0.46 + 0.24 * Math.sin(t * 0.61 + 1));
      const R = Math.min(h * 0.24, w * 0.13);
      if (!head) {
        head = { x, y };
        tail.forEach((b) => Object.assign(b, { x, y }));
      }
      const k = 1 - Math.exp(-dt * (inside ? 22 : 2.6));
      const was = { ...head };
      head.x += (x - head.x) * k;
      head.y += (y - head.y) * k;
      const drops: Drop[] = [];
      const quiet = flooding ? 0 : 1;
      const breathe = 1 + 0.06 * Math.sin(t * 1.9);
      const first = { ax: was.x, ay: was.y, bx: head.x, by: head.y, r: R * breathe * quiet };
      if (quiet) {
        drops.push(first);
        const vx = (head.x - was.x) / dt;
        const vy = (head.y - was.y) / dt;
        const most = Math.min(1, 1400 / (Math.hypot(vx, vy) || 1));
        liquid.push(first, vx * most, vy * most, 0.03);
      }
      tail.forEach((b, i) => {
        const s = TAIL[i]!;
        const old = { ...b };
        const e = 1 - Math.exp(-dt * s.k * (inside ? 1 : 0.35));
        const swing = R * 0.7 * Math.sin(t * (0.7 + i * 0.3) + i * 2);
        b.x += (head!.x + swing - b.x) * e;
        b.y += (head!.y - swing * 0.6 - b.y) * e;
        if (quiet) drops.push({ ax: old.x, ay: old.y, bx: b.x, by: b.y, r: R * s.r });
      });
      if (flooding) {
        reach = Math.min(1, reach + dt / 1.05);
        if (reach >= 1) {
          // all of it is the other picture now: that one becomes the ground, and the liquid the first
          flooding = false;
          reach = 0;
          shown = shown ? 0 : 1;
          u.tTop.value = pics[shown]!;
          u.tUnder.value = pics[1 - shown]!;
          liquid.clear();
        }
      }
      const run = 1 - Math.pow(1 - reach, 1.6);
      liquid.step(dt, drops, { at, reach: run }, 0.2);
      u.tPhi.value = liquid.field;
      u.tBody.value = liquid.body;
      u.uTime.value = t;
      screen.render(renderer, mix, null);
    },
  });
  await loop.first;
  return {
    pour(which, x, y) {
      if (which === shown || flooding) return;
      at = [x, y];
      reach = 0;
      flooding = true;
    },
    destroy() {
      loop.stop();
      liquid.dispose();
      mix.dispose();
      screen.dispose();
      pics.forEach((t) => t.dispose());
      renderer.dispose();
    },
  };
}
