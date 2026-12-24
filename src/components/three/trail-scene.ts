import * as THREE from "three";
import { createBolts } from "./bolts";
import { createHeat } from "./heat";
import { createPass, live, pass } from "./live";
import { createLiquid, LIQUID_MIX, type Drop } from "./liquid";
import { createSky } from "./sky";
import {
  ART,
  createTrident,
  damp,
  fitPixelCamera,
  loadTrident,
  pixelCamera,
  type Place,
} from "./trident-live";

/*
 * The route through the work. Here the heat is on top and the storm runs under it: the ground opens
 * along the way from one product to the next, and the same rain and lightning as every other page go
 * by in the channel. It comes up covered in storm, which drains away and leaves the route.
 */

type Spot = { x: number; y: number };
/** Pieces the liquid and the lightning take each leg in. */
const PER = 12;

export type TrailHandle = {
  /** Open the ground between two stops only, or all of it; and what the trident leans to. */
  show: (from: number, to: number, toward: number | null, start: number) => void;
  destroy: () => void;
};

export async function mountTrail(o: {
  canvas: HTMLCanvasElement;
  /** Where each stop stands on the page, in order. */
  stops: HTMLElement[];
  /** What is written there, for the drop on the pointer to keep off. */
  words: () => HTMLElement[];
  /** Whether the route runs down the page, not across it. */
  down: () => boolean;
  /** Where the trident stands: its middle and its width. */
  stand: (w: number, h: number) => [number, number, number];
  /** The storm has begun to drain. */
  opened: () => void;
  reduced: boolean;
}): Promise<TrailHandle> {
  const { canvas, reduced } = o;
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: false,
    powerPreference: "high-performance",
  });
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
  renderer.autoClear = false;
  const maps = await loadTrident(renderer);
  const metal = createTrident(maps, { depth: 0.075 });
  const camera = pixelCamera(1, 1);
  const flat = new THREE.OrthographicCamera(0, 1, 0, -1, -10, 10);
  const solid = new THREE.Scene().add(metal.group);
  const heat = createHeat(renderer, metal, maps, true);
  const sky = createSky();
  const bolts = createBolts();
  const legsN = o.stops.length - 1;
  const liquid = createLiquid(renderer, { rows: 380, drops: legsN * PER + o.stops.length + 2 });
  const screen = createPass();
  const storm = new THREE.WebGLRenderTarget(1, 1, { samples: 4 });
  const mix = pass(`#define BEND 40.\n${LIQUID_MIX}`, {
    tTop: { value: heat.texture },
    tUnder: { value: storm.texture },
    tPhi: { value: null },
    tBody: { value: null },
    uSize: { value: new THREE.Vector2(1, 1) },
    uTime: { value: 0 },
    uSheen: { value: 0.5 },
    uPlain: { value: -1 },
  });
  // where the ground is closed the way is still marked, in ink
  const line = new THREE.Mesh(
    new THREE.BufferGeometry(),
    new THREE.ShaderMaterial({
      vertexShader:
        "attribute float along; varying float vS; void main() { vS = along; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
      fragmentShader:
        "varying float vS; void main() { float f = fract(vS / 13.); if (f > .56) discard; gl_FragColor = vec4(.05, .008, .01, 1.); }",
      side: THREE.DoubleSide,
      depthTest: false,
    }),
  );
  line.frustumCulled = false;
  const inkScene = new THREE.Scene().add(line);

  await Promise.all([
    heat.ready(camera),
    screen.ready(renderer, sky.material),
    screen.ready(renderer, mix),
    renderer.compileAsync(solid, camera),
    renderer.compileAsync(inkScene, flat),
  ]);

  const m = metal.uniforms;
  m.uKey.value.set(0.9, 1, 1.05);
  m.uRimL.value.set(0.5, 0.8, 1);
  m.uRimR.value.set(0.3, 0.55, 0.75);
  sky.uniforms.uArc.value.set(0, 0, 0);

  let at: Spot[] = [];
  let path: Spot[] = [];
  let box: [number, number, number] = [0, 0, 1];
  /** How open each piece of the way is, 0 to 1. */
  const open = Array.from({ length: legsN * PER }, () => 0);
  let from = 0;
  let to = legsN;
  let start = 0;
  let all = true;
  let toward: number | null = null;
  let lean = 0;
  let flash = 0;
  let run = 2;
  /** The storm over it: 1 until it is looked at, then it drains. */
  let cover = reduced ? 0 : 1;
  let seen = reduced;
  let dip = 0;
  const hand: Spot = { x: 0, y: 0 };

  const measure = (ratio: number, w: number, h: number) => {
    const c = canvas.getBoundingClientRect();
    at = o.stops.map((el) => {
      const b = el.getBoundingClientRect();
      return { x: b.left - c.left + b.width / 2, y: b.top - c.top + b.height / 2 };
    });
    const down = o.down();
    path = [];
    at.slice(1).forEach((b, i) => {
      const a = at[i]!;
      const mx = (a.x + b.x) / 2;
      const my = (a.y + b.y) / 2;
      const c1 = down ? { x: a.x, y: my } : { x: mx, y: a.y };
      const c2 = down ? { x: b.x, y: my } : { x: mx, y: b.y };
      for (let k = 0; k < PER; k++) {
        const s = k / PER;
        const q = 1 - s;
        const f = (p: "x" | "y") =>
          q * q * q * a[p] + 3 * q * q * s * c1[p] + 3 * q * s * s * c2[p] + s * s * s * b[p];
        path.push({ x: f("x"), y: f("y") });
      }
    });
    path.push(at.at(-1)!);
    // the inked way, as a ribbon with rounded turns
    const pos: number[] = [];
    const along: number[] = [];
    const idx: number[] = [];
    const curve = new THREE.CatmullRomCurve3(path.map((p) => new THREE.Vector3(p.x, -p.y, 0)));
    const N = path.length * 6;
    const pts = curve.getPoints(N);
    let s = 0;
    pts.forEach((p, i) => {
      const a = pts[Math.max(0, i - 1)]!;
      const b = pts[Math.min(N, i + 1)]!;
      const l = Math.hypot(b.x - a.x, b.y - a.y) || 1;
      const nx = (-(b.y - a.y) / l) * 1.25;
      const ny = ((b.x - a.x) / l) * 1.25;
      if (i) s += p.distanceTo(pts[i - 1]!);
      pos.push(p.x + nx, p.y + ny, 0, p.x - nx, p.y - ny, 0);
      along.push(s, s);
      if (i) idx.push(i * 2 - 2, i * 2 - 1, i * 2, i * 2 - 1, i * 2 + 1, i * 2);
    });
    line.geometry.dispose();
    line.geometry = new THREE.BufferGeometry();
    line.geometry.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    line.geometry.setAttribute("along", new THREE.Float32BufferAttribute(along, 1));
    line.geometry.setIndex(idx);
    box = o.stand(w, h);
    // its shaft runs off the foot of the map; on a tall one it ends partway, and fades
    if (box[1] + box[2] * 1.5 < h) m.uCut.value.set(0.87, 0.99);
    else m.uCut.value.set(3, 4);
    maps.sharpen(box[2] * ART.w * ratio);
  };

  const loop = live(renderer, canvas, {
    ease: 18,
    resize(w, h, ratio) {
      fitPixelCamera(camera, w, h);
      flat.right = w;
      flat.bottom = -h;
      flat.updateProjectionMatrix();
      // little of the storm shows at a time, so it is drawn a size down
      const less = Math.max(1, ratio * 0.7);
      storm.setSize(Math.round(w * less), Math.round(h * less));
      heat.resize(w, h, ratio);
      liquid.resize(w, h);
      bolts.resize(w, h, less);
      sky.uniforms.uSize.value.set(w, h);
      mix.uniforms.uSize!.value.set(w, h);
      measure(ratio, w, h);
    },
    frame({ dt, t, w, h, p }) {
      const tt = reduced ? 2.2 : t;
      if (!seen) {
        const b = canvas.getBoundingClientRect();
        const shows = Math.min(b.bottom, window.innerHeight) - Math.max(b.top, 0);
        if (shows > Math.min(window.innerHeight, b.height) * 0.42) {
          seen = true;
          o.opened();
        }
      }
      if (seen) cover = Math.max(0, cover - dt / 1.35);
      flash = damp(flash, 0, 4, dt);
      run = Math.min(2, run + dt * 0.95);

      // the trident is the needle: it leans to what is being asked about
      const [cx, cy, U] = box;
      const goalAt = toward === null ? null : at[Math.round(toward)];
      const want = goalAt
        ? THREE.MathUtils.clamp(-(goalAt.x - cx) / w, -0.5, 0.5) * 0.34
        : reduced
          ? 0
          : Math.sin(t * 0.4) * 0.012;
      lean += (want - lean) * (1 - Math.exp(-dt * 4));
      const G = metal.group;
      G.rotation.order = "ZYX";
      G.rotation.y = damp(
        G.rotation.y,
        reduced ? 0 : goalAt ? ((goalAt.x - cx) / w) * 0.8 : Math.sin(t * 0.5) * 0.16,
        4,
        dt,
      );
      G.rotation.z = lean;
      G.scale.setScalar(U);
      G.position.set(cx - w / 2, h / 2 - cy, 0);
      G.updateMatrixWorld();
      const tips = (["left", "tip", "right"] as Place[]).map((k) => metal.screen(k, camera, w, h));

      // the ground opens from where it was asked for, outwards, and closes everywhere at once
      const first = THREE.MathUtils.clamp(start * PER, 0, open.length - 1);
      const was = open.slice();
      open.forEach((v, i) => {
        const inside = seen && i >= from * PER && i < to * PER;
        const fed =
          i === first ||
          i === first - 1 ||
          (i > first ? (was[i - 1] ?? 0) : (was[i + 1] ?? 0)) > 0.5;
        const goal = inside && fed ? 1 : 0;
        open[i] = reduced ? (inside ? 1 : 0) : damp(v, goal, goal ? 48 : 9, dt);
      });
      const wide = (all ? 12.5 : 18) * (w < 861 ? 0.8 : 1);
      const drops: Drop[] = [];
      open.forEach((v, i) => {
        if (v < 0.06) return;
        const a = path[i]!;
        const b = path[i + 1]!;
        const swell = 1 + 0.08 * Math.sin(i * 0.35 - t * 1.6);
        drops.push({ ax: a.x, ay: a.y, bx: b.x, by: b.y, r: wide * v * swell });
      });
      at.forEach((s, i) => {
        const v = Math.max(open[i * PER] ?? 0, open[i * PER - 1] ?? 0);
        if (v > 0.06) drops.push({ ax: s.x, ay: s.y, bx: s.x, by: s.y, r: wide * 1.5 * v });
      });
      // a drop on the pointer, over the trident only: the storm's own shows through the black one
      const near =
        !reduced && p.on > 0.2 && Math.abs(p.x - cx) < U * 0.62 && p.y > cy - U * 0.95 && p.y < h;
      const R = U * 0.25;
      let hx = p.x;
      let hy = p.y;
      if (near) {
        const c = canvas.getBoundingClientRect();
        for (const el of o.words()) {
          const b = el.getBoundingClientRect();
          const nx = Math.min(b.right - c.left, Math.max(b.left - c.left, hx));
          const ny = Math.min(b.bottom - c.top, Math.max(b.top - c.top, hy));
          const d = Math.hypot(hx - nx, hy - ny);
          if (d >= R * 1.05 || d < 0.01) continue;
          hx = nx + ((hx - nx) / d) * R * 1.05;
          hy = ny + ((hy - ny) / d) * R * 1.05;
        }
        if (dip < 0.05) Object.assign(hand, { x: hx, y: hy });
      }
      dip = damp(dip, near && cover <= 0 ? 1 : 0, near ? 6 : 9, dt);
      if (dip > 0.05) {
        const old = { ...hand };
        if (near) {
          hand.x = damp(hand.x, hx, 20, dt);
          hand.y = damp(hand.y, hy, 20, dt);
        }
        const d = { ax: old.x, ay: old.y, bx: hand.x, by: hand.y, r: R * dip };
        drops.push(d);
        liquid.push(d, (hand.x - old.x) / dt, (hand.y - old.y) / dt, 0.01);
      }
      const reach = cover * cover * (3 - 2 * cover);
      liquid.step(dt, drops, { at: [cx, cy], reach }, 0.42);

      // the storm underneath
      bolts.begin();
      open.forEach((v, i) => {
        if (v < 0.3 || i % 3) return;
        const a = path[i]!;
        const b = path[Math.min(i + 3, path.length - 1)]!;
        bolts.strike(a.x, a.y, b.x, b.y, tt, {
          width: (all ? 1.5 : 2.4) + flash,
          jag: all ? 0.07 : 0.1,
          forks: 1,
          seed: 40 + i,
          power: v * (0.75 + 0.25 * Math.sin(i * 0.7 - t * 5)),
        });
      });
      const beat = Math.floor(t / 1.3);
      if (!reduced && (t / 1.3) % 1 < 0.24) {
        const [a, b] = beat % 2 ? [tips[0]!, tips[1]!] : [tips[1]!, tips[2]!];
        bolts.strike(a.x, a.y, b.x, b.y, t, { width: 1.4, jag: 0.16, forks: 2, seed: beat });
      }
      m.uTime.value = tt;
      m.uUnit.value = U;
      m.uCam.value.copy(camera.position);
      m.uRun.value = reduced ? 2 : run;
      m.uCharge.value = 1.1 + flash;
      m.uFlash.value = flash * 0.4;
      m.uPos.value.set(p.x - w / 2, h / 2 - p.y, U * 0.42);
      m.uPosCol.value.setScalar(p.on * 3);
      sky.uniforms.uTime.value = tt;
      sky.uniforms.uFlash.value = flash;
      sky.uniforms.uRain.value = reduced ? 0 : 2.4;
      sky.uniforms.uRing.value.set(cx, cy, h * 0.4);
      renderer.setRenderTarget(storm);
      renderer.clear();
      screen.render(renderer, sky.material, storm);
      renderer.render(solid, camera);
      bolts.draw(renderer, storm);

      heat.draw(camera, [cx, cy, U, lean], () => renderer.render(inkScene, flat));
      const mu = mix.uniforms;
      mu.tPhi!.value = liquid.field;
      mu.tBody!.value = liquid.body;
      mu.uTime!.value = tt;
      screen.render(renderer, mix, null);
    },
  });
  await loop.first;
  let gone = false;
  void document.fonts?.ready.then(() => {
    if (!gone) loop.refresh();
  });
  if (reduced) o.opened();

  return {
    show(a, b, needle, origin) {
      all = a === 0 && b === legsN && needle === null;
      from = a;
      to = b;
      toward = needle;
      start = origin;
      if (!all) {
        flash = Math.max(flash, reduced ? 0 : 0.5);
        run = -0.05;
      }
    },
    destroy() {
      gone = true;
      loop.stop();
      liquid.dispose();
      heat.dispose();
      sky.dispose();
      bolts.dispose();
      storm.dispose();
      mix.dispose();
      line.geometry.dispose();
      line.material.dispose();
      screen.dispose();
      metal.dispose();
      maps.dispose();
      renderer.dispose();
    },
  };
}
