import * as THREE from "three";
import { createBolts } from "./bolts";
import { createLiquid, LIQUID_MIX, type Drop } from "./liquid";
import { createPass, live, pass } from "./live";
import { createShadow, OBSIDIAN_FRAG } from "./obsidian";
import { createSky } from "./sky";
import {
  clamp01,
  createTrident,
  cutFor,
  damp,
  fitPixelCamera,
  loadTrident,
  pixelCamera,
  smooth,
  type Place,
} from "./trident-live";
import { createWords } from "./words";

/*
 * Two worlds in one place. On top, the calm: a pale room, the name, the trident in black steel.
 * Under it, the storm: rain, half a ring of light, and the same trident awake. Nothing has to be
 * found or held: the lightning strikes by itself and breaks the calm open for a moment, a liquid on
 * the pointer does the same by hand, and scrolling floods the page with it.
 */

const CALM = new THREE.Color().setRGB(0.925, 0.933, 0.941);

/** Where everything stands at one step of the page. Lengths are shares of the screen. */
export type Pose = {
  x: number;
  y: number;
  /** The trident's width against its size on the first screen. */
  size: number;
  lean: number;
  turn: number;
  ring: { x: number; y: number; r: number; arc: number; lean: number };
  /** 0 in the calm, 1 in the storm. */
  storm: number;
};

export type HomeHandle = { charge: () => void; strike: (on: boolean) => void; destroy: () => void };

const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const mixPose = (a: Pose, b: Pose, k: number): Pose => ({
  x: lerp(a.x, b.x, k),
  y: lerp(a.y, b.y, k),
  size: lerp(a.size, b.size, k),
  lean: lerp(a.lean, b.lean, k),
  turn: lerp(a.turn, b.turn, k),
  ring: {
    x: lerp(a.ring.x, b.ring.x, k),
    y: lerp(a.ring.y, b.ring.y, k),
    r: lerp(a.ring.r, b.ring.r, k),
    arc: lerp(a.ring.arc, b.ring.arc, k),
    lean: lerp(a.ring.lean, b.ring.lean, k),
  },
  storm: lerp(a.storm, b.storm, k),
});

export async function mountHome(o: {
  canvas: HTMLCanvasElement;
  stage: HTMLElement;
  /** The words that stand behind the trident. They scroll with the page, a little slower than it. */
  words: HTMLElement[];
  /** The one the lightning goes to when it is reached for. */
  door?: HTMLElement | null;
  /** Whether the storm breaks through by itself while the page rests in the calm. */
  alive?: boolean;
  /** 1 while a screen rests, 0 while its words are passing: on a phone they pass over the trident. */
  rest?: () => number;
  /** Done once the page's words have settled where they stand and can be measured. */
  settled?: Promise<unknown>;
  poses: (narrow: boolean) => Pose[];
  /** Which step the page is on, with fractions between. */
  at: () => number;
  /** The trident's width on the first screen, in pixels. */
  unit: (w: number, h: number) => number;
  reduced: boolean;
}): Promise<HomeHandle> {
  const { canvas, stage, reduced } = o;
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: false,
    powerPreference: "high-performance",
  });
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
  renderer.autoClear = false;
  const [maps] = await Promise.all([loadTrident(renderer), o.settled]);
  const glass = createTrident(maps, { depth: 0.085, frag: OBSIDIAN_FRAG });
  const metal = createTrident(maps, { depth: 0.085 });
  const shadow = createShadow(maps.color, glass.front.geometry);
  const camera = pixelCamera(1, 1);
  const flat = new THREE.OrthographicCamera(0, 1, 0, -1, -10, 10);
  const calmScene = new THREE.Scene().add(glass.group);
  const shadowScene = new THREE.Scene().add(shadow.mesh);
  const stormScene = new THREE.Scene().add(metal.group);
  const calmWords = o.words.map((el) => createWords(el, "#0a0b0d"));
  const stormWords = o.words.map((el) => createWords(el, "#eef4fb"));
  const calmFlat = new THREE.Scene();
  const stormFlat = new THREE.Scene();
  calmWords.forEach((x) => calmFlat.add(x.mesh));
  stormWords.forEach((x) => stormFlat.add(x.mesh));
  const sky = createSky();
  const bolts = createBolts();
  const liquid = createLiquid(renderer);
  const screen = createPass();
  const rt = () => new THREE.WebGLRenderTarget(1, 1, { samples: 4, depthBuffer: true });
  const rCalm = rt();
  const rStorm = rt();
  const mu = {
    tTop: { value: rCalm.texture },
    tUnder: { value: rStorm.texture },
    tPhi: { value: null as THREE.Texture | null },
    tBody: { value: null as THREE.Texture | null },
    uSize: { value: new THREE.Vector2(1, 1) },
    uTime: { value: 0 },
    uSheen: { value: 1 },
    uPlain: { value: -1 },
  };
  const mix = pass(LIQUID_MIX, mu);

  const g = glass.uniforms;
  g.uAmb.value.setScalar(0.1);
  g.uKey.value.set(1.15, 1.15, 1.15);
  g.uRough.value = 0.4;
  const m = metal.uniforms;
  m.uAmb.value.set(0.05, 0.065, 0.08);
  m.uKeyDir.value.set(-0.2, 0.9, 0.45);
  m.uRough.value = 0.44;

  let unit = 1;
  let narrow = false;
  let poses: Pose[] = o.poses(false);
  let s = o.at();
  let burst = -1;
  /** A small opening: the storm shows round one point, then the calm closes over it. */
  let gash = -1;
  let gashDue = 1.25;
  const gashAt: [number, number] = [0, 0];
  let flash = 0;
  let shake = 0;
  let called = 0;
  let struck = false;
  let lastStep = Math.round(s);
  let calmOff = false;
  const burstAt: [number, number] = [0, 0];
  const last = { x: 0, y: 0, on: false };
  const beads = Array.from({ length: 6 }, (_, i) => ({
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    k: 26 + i * 9,
    c: 5.2 + i * 0.7,
    a: i * 1.05,
    w: (i % 2 ? -1 : 1) * (0.7 + i * 0.16),
    d: 0.5 + i * 0.14,
    r: 0.52 - i * 0.055,
  }));
  let set = false;
  const spot = new THREE.Vector3();

  const setOff = (x: number, y: number) => {
    burst = 0;
    burstAt[0] = x;
    burstAt[1] = y;
    flash = reduced ? 0.4 : 1.4;
    shake = reduced ? 0 : 1;
  };
  const crack = (x: number, y: number) => {
    gash = 0;
    gashAt[0] = x;
    gashAt[1] = y;
    flash = Math.max(flash, 0.75);
    shake = Math.max(shake, 0.45);
  };
  // a click is answered where it lands
  const onClick = (e: MouseEvent) => {
    if (reduced || (e.target as Element).closest("a, button, input, textarea, label")) return;
    const c = canvas.getBoundingClientRect();
    crack(e.clientX - c.left, e.clientY - c.top);
  };
  stage.addEventListener("click", onClick);
  // the liquid keeps off anything being used or filled in, and goes back to the trident meanwhile
  let busy = false;
  let grip = 0;
  const onMove = (e: PointerEvent) => {
    // the gaps between a form's fields let the pointer through, so its whole box counts
    const f = stage.querySelector("form")?.getBoundingClientRect();
    busy =
      !!(e.target as Element).closest("a, button") ||
      (!!f &&
        e.clientX > f.left - 40 &&
        e.clientX < f.right + 40 &&
        e.clientY > f.top - 40 &&
        e.clientY < f.bottom + 40);
  };
  stage.addEventListener("pointermove", onMove);

  const readWords = (ratio: number) => {
    calmWords.forEach((x, i) => {
      x.draw(ratio);
      stormWords[i]!.draw(ratio);
    });
  };

  const loop = live(renderer, canvas, {
    maxRatio: 2,
    ease: 20,
    resize(w, h, ratio) {
      fitPixelCamera(camera, w, h);
      flat.right = w;
      flat.bottom = -h;
      flat.updateProjectionMatrix();
      for (const r of [rCalm, rStorm]) r.setSize(Math.round(w * ratio), Math.round(h * ratio));
      bolts.resize(w, h, ratio);
      liquid.resize(w, h);
      mu.uSize.value.set(w, h);
      sky.uniforms.uSize.value.set(w, h);
      narrow = w <= 860;
      poses = o.poses(narrow);
      unit = o.unit(w, h);
      for (const u of [g, m, shadow.uniforms]) cutFor(narrow, u.uCut!.value as THREE.Vector2);
      readWords(ratio);
    },
    frame({ dt, t, w, h, p }) {
      const tt = reduced ? 2.2 : t;
      const goal = o.at();
      s = reduced ? goal : damp(s, goal, 7.5, dt);
      const i = Math.min(poses.length - 1, Math.max(0, Math.floor(s)));
      const P = mixPose(poses[i]!, poses[Math.min(poses.length - 1, i + 1)]!, clamp01(s - i));
      const step = Math.round(goal);
      if (step !== lastStep) {
        // each place it comes to rest, it strikes
        if (poses[step]!.storm > 0.5) flash = Math.max(flash, reduced ? 0.15 : 0.7);
        lastStep = step;
      }

      let wave = 0;
      if (burst >= 0) {
        burst += dt;
        wave =
          burst < 0.95
            ? 1 - Math.pow(1 - burst / 0.95, 2.4)
            : burst < 2.2
              ? 1
              : 1 - smooth((burst - 2.2) / 1.5);
        if (burst > 3.7) burst = -1;
      }
      // by itself: as the trident lands, then every so often
      if (o.alive && !reduced && goal < 0.05 && t > gashDue) {
        gashDue = t + 8.5;
        const c = glass.screen("junction", camera, w, h);
        crack(c.x, c.y);
      }
      // as wide as the trident, whatever the screen
      const gape = ((narrow ? 0.62 : 0.8) * unit) / (Math.hypot(w, h) * 1.25);
      let open = 0;
      if (gash >= 0) {
        gash += dt;
        open =
          gape *
          (gash < 0.5
            ? 1 - Math.pow(1 - gash / 0.5, 3)
            : gash < 1.5
              ? 1
              : 1 - smooth((gash - 1.5) / 1.1));
        if (gash > 2.6) gash = -1;
      }
      flash = damp(flash, 0, 4, dt);
      shake = damp(shake, 0, 6, dt);
      called = damp(called, struck ? 1 : 0, 9, dt);
      const storm = clamp01(P.storm);
      const deep = Math.max(storm, wave);
      const wake = reduced ? 1 : smooth((t - 0.2) / 1.5);

      // both tridents stand in the same place
      const U = unit * P.size;
      const cx = P.x * w;
      const cy = P.y * h;
      const sx = (Math.random() - 0.5) * shake * 14;
      const sy = (Math.random() - 0.5) * shake * 14;
      const rise = reduced ? 0 : Math.pow(1 - clamp01(t / 1.5), 4);
      const rx = p.on > 0.05 && !reduced ? (p.y / h - 0.5) * 0.2 : 0;
      const ry = reduced ? 0 : p.on > 0.05 ? (p.x / w - 0.5) * 0.62 : Math.sin(t * 0.5) * 0.24;
      const G = glass.group;
      G.rotation.order = "ZYX";
      G.rotation.x = damp(G.rotation.x, rx, 5, dt);
      G.rotation.y = damp(G.rotation.y, ry + P.turn, 5, dt);
      G.rotation.z = P.lean + (reduced ? 0 : Math.sin(t * 0.62) * 0.008) + rise * 0.1;
      G.scale.setScalar(U);
      G.position.set(
        cx - w / 2 + sx,
        h / 2 - cy + sy + (reduced ? 0 : Math.sin(t * 0.85) * 5) - rise * h * 0.62,
        0,
      );
      metal.group.rotation.copy(G.rotation);
      metal.group.scale.copy(G.scale);
      metal.group.position.copy(G.position);
      shadow.mesh.rotation.copy(G.rotation);
      shadow.mesh.scale.copy(G.scale);
      shadow.mesh.position.copy(G.position).add(spot.set(U * 0.1, -U * 0.09, 0));
      G.updateMatrixWorld();
      metal.group.updateMatrixWorld();

      // the words go with the page, and fall a little behind it, being further back
      const view = canvas.getBoundingClientRect();
      calmWords.forEach((x, k) => {
        x.place(view);
        const y = x.mesh.position.y;
        const off = -y - h / 2;
        const lag = reduced
          ? 0
          : clamp01((Math.abs(off) - h * 0.32) / h) * Math.sign(off) * h * 0.1;
        const here = Math.abs(off) < h * 1.1;
        for (const m of [x, stormWords[k]!]) {
          m.mesh.visible = here;
          m.mesh.position.set(x.mesh.position.x, y + lag, 0);
        }
      });

      // where the lightning goes
      const tips = (["tip", "left", "right"] as Place[]).map((k) => metal.screen(k, camera, w, h));
      const near = (x: number, y: number) =>
        tips.reduce((a, b) =>
          Math.hypot(a.x - x, a.y - y) < Math.hypot(b.x - x, b.y - y) ? a : b,
        );
      bolts.begin();
      let power = 0;
      const reach = Math.max(storm > 0.6 ? 0.85 : 0, wave);
      if (p.on > 0.05 && wake > 0.6 && reach > 0.05) {
        const from = near(p.x, p.y);
        const d = Math.hypot(from.x - p.x, from.y - p.y);
        power = p.on * Math.min(1, reach);
        const thin = 1 - 0.45 * clamp01(d / (w * 0.6));
        bolts.strike(from.x, from.y, p.x, p.y, tt, {
          width: 2.3 * thin,
          jag: 0.09,
          forks: 4,
          seed: 1,
          power,
        });
        bolts.strike(from.x, from.y, p.x, p.y, tt, {
          width: 1.1,
          jag: 0.19,
          forks: 2,
          seed: 17,
          power: power * 0.5,
        });
      }
      // the opening strikes out of the tines
      if (gash >= 0 && gash < 0.7) {
        const f = 1 - gash / 0.7;
        const R = Math.hypot(w, h) * 0.2;
        for (let n = 0; n < 5; n++) {
          const from = tips[n % 3]!;
          const a = (n / 5) * Math.PI * 2 + gashDue;
          bolts.strike(
            from.x,
            from.y,
            gashAt[0] + Math.cos(a) * R,
            gashAt[1] + Math.sin(a) * R,
            tt,
            {
              width: 3 * f + 0.6,
              jag: 0.12,
              forks: 4,
              seed: 120 + n,
              power: f,
            },
          );
        }
        power = Math.max(power, f);
      }
      const beat = Math.floor(t / 1.3);
      const phase = (t / 1.3) % 1;
      const pick = Math.abs(Math.sin(beat * 91.7)) % 1;
      if (!reduced && wake > 0.9 && (phase < 0.22 || pick > 0.72)) {
        const [a, b] = pick > 0.5 ? [tips[1]!, tips[0]!] : [tips[0]!, tips[2]!];
        bolts.strike(a.x, a.y, b.x, b.y, t, {
          width: 1.3,
          jag: 0.16,
          forks: 2,
          seed: beat,
          power: 0.7 * (1 - phase * 0.6),
        });
      }
      // the way into the work: it strikes the word when you reach for it
      if (called > 0.03 && o.door) {
        const b = o.door.getBoundingClientRect();
        const c = view;
        const l = b.left - c.left;
        [
          [l + b.width * 0.1, 0.32],
          [l + b.width * 0.36, 0.5],
          [l + b.width * 0.66, 0.5],
          [l + b.width * 0.93, 0.4],
        ].forEach(([x, y], n) => {
          const a = tips[n < 2 ? 1 : 2]!;
          bolts.strike(a.x, a.y, x!, b.top - c.top + b.height * y!, tt, {
            width: 2.4,
            jag: 0.13,
            forks: 4,
            seed: 30 + n,
            power: called,
          });
        });
        power = Math.max(power, called);
      }
      if (burst >= 0 && burst < 1) {
        const f = 1 - burst;
        for (let n = 0; n < 7; n++) {
          const a = (n / 7) * Math.PI * 2 + 0.3;
          const from = tips[n % 3]!;
          bolts.strike(
            from.x,
            from.y,
            from.x + Math.cos(a) * w * 0.55,
            from.y + Math.sin(a) * h * 0.6,
            tt,
            { width: 5 * f + 0.8, jag: 0.11, forks: 6, seed: 80 + n, power: f },
          );
        }
        power = 1;
      }

      // the liquid: one drop on the pointer and a few that follow it, or that circle the trident
      const calm = 1 - deep;
      const wet = !reduced && calm > 0.001;
      const plain = reduced ? deep : wet ? -1 : 1;
      if (wet) {
        const drops: Drop[] = [];
        const K = narrow ? 0.62 : 1;
        const led = !busy && p.on > 0.3 && (p.mouse || p.down);
        grip = led ? Math.min(1, grip + dt * 2.2) : 0;
        const roam = t * 0.62;
        const hx = led ? p.x : cx + Math.sin(roam) * U * 0.5;
        const hy = led ? p.y : cy - U * 0.12 + Math.sin(roam * 1.7 + 0.6) * U * 0.44;
        if (!last.on) Object.assign(last, { x: hx, y: hy, on: true });
        // it goes from where it is to where it is wanted, never by a jump
        const kk = led ? Math.max(grip ** 3, 1 - Math.exp(-dt * 9)) : 1 - Math.exp(-dt * 3);
        const nx = last.x + (hx - last.x) * kk;
        const ny = last.y + (hy - last.y) * kk;
        const vx = (nx - last.x) / dt;
        const vy = (ny - last.y) / dt;
        const sp = Math.hypot(vx, vy);
        const breath = 1 + Math.sin(t * 2.1) * 0.07 + Math.sin(t * 3.7 + 1) * 0.04;
        const R = (56 + Math.min(44, sp * 0.03)) * K * breath * smooth((t - 0.9) / 0.9);
        const head: Drop = { ax: last.x, ay: last.y, bx: nx, by: ny, r: R };
        drops.push(head);
        if (sp > 4) {
          const most = Math.min(1, 1500 / sp);
          liquid.push(head, vx * most, vy * most, 0.02);
        }
        Object.assign(last, { x: nx, y: ny });
        for (const b of beads) {
          if (!set) Object.assign(b, { x: nx, y: ny });
          b.a += b.w * dt;
          const orbit = R * (1.1 + b.d * (0.8 + 0.5 * Math.sin(t * 0.9 + b.d * 9)));
          const gx = nx + Math.cos(b.a) * orbit * 1.25;
          const gy = ny + Math.sin(b.a) * orbit;
          b.vx += ((gx - b.x) * b.k - b.vx * b.c) * dt;
          b.vy += ((gy - b.y) * b.k - b.vy * b.c) * dt;
          const x = b.x + b.vx * dt;
          const y = b.y + b.vy * dt;
          drops.push({ ax: b.x, ay: b.y, bx: x, by: y, r: R * b.r });
          b.x = x;
          b.y = y;
        }
        set = true;
        const flood =
          wave > storm
            ? { at: burstAt, reach: wave }
            : open > storm
              ? { at: gashAt, reach: open }
              : { at: [cx, cy - U * 0.1] as [number, number], reach: storm };
        liquid.step(dt, drops, flood, 0.27);
      }
      mu.tPhi.value = liquid.field;
      mu.tBody.value = liquid.body;
      mu.uPlain.value = plain;
      mu.uTime.value = tt;

      // on a phone it dims for the words that pass over it
      const seen = narrow && o.rest ? 0.16 + 0.84 * o.rest() : 1;
      shadow.uniforms.uAlpha.value = 0.3 * seen;
      for (const u of [g, m]) {
        u.uAlpha.value = seen;
        u.uTime.value = tt;
        u.uUnit.value = U;
        u.uCam.value.copy(camera.position);
        u.uRun.value = reduced ? 2 : 0.02 + smooth((t - 0.5) / 1.6) * 1.3;
        u.uPos.value.set(p.x - w / 2, h / 2 - p.y, U * 0.42);
      }
      g.uPosCol.value.setScalar(0.9 * p.on);
      g.uCharge.value = 0.42 + flash * 0.8;
      m.uCharge.value = (0.85 + 0.3 * power + called * 0.5) * wake + flash * 0.6;
      m.uFlash.value = flash * 0.7;
      const pb = Math.max(power, p.on * 0.5) * (2.2 + (reduced ? 0 : Math.sin(t * 41) * 0.3));
      m.uPosCol.value.set(pb * 0.55, pb * 0.88, pb * 1.05);
      // the half ring lights it from above and behind
      const arc = P.ring.arc;
      m.uKey.value.set(0.55, 0.72, 0.9).multiplyScalar(0.55 + arc * 0.75);
      m.uRimL.value.set(0.95, 1.2, 1.5).multiplyScalar(0.5 + arc * 0.75);
      m.uRimR.value.set(0.75, 1.0, 1.3).multiplyScalar(0.5 + arc * 0.75);

      const S = sky.uniforms;
      // on the way between the two worlds its light is down, so it doesn't colour the writing it passes
      const lit = 1 - smooth((storm - 0.03) / 0.15) * (1 - smooth((storm - 0.74) / 0.2));
      S.uTime.value = tt;
      S.uRing.value.set(
        P.ring.x * w,
        P.ring.y * h,
        P.ring.r * (narrow ? Math.min(w * 1.25, h) : h),
      );
      S.uArc.value.set(
        arc,
        P.ring.lean + (reduced ? 0 : Math.sin(t * 0.3) * 0.02),
        wake *
          lit *
          seen *
          (1 + flash * 0.5) *
          (reduced ? 1 : 0.96 + 0.04 * Math.sin(t * 23) * Math.sin(t * 3.1)),
      );
      S.uFlash.value = flash;
      S.uHit.value.set(p.x, p.y);
      S.uHitOn.value = power;
      S.uRain.value = reduced ? 0 : 1;

      const needCalm = plain < 0.999;
      if (needCalm) {
        renderer.setRenderTarget(rCalm);
        renderer.setClearColor(CALM, 1);
        renderer.clear();
        renderer.render(shadowScene, camera);
        renderer.render(calmFlat, flat);
        renderer.render(calmScene, camera);
      }
      // the writing turns plain white as soon as the storm has covered it, before its blue can tint it
      const covered = deep > 0.76;
      if (calmOff !== covered) {
        calmOff = covered;
        stage.toggleAttribute("data-storm", calmOff);
      }
      renderer.setRenderTarget(rStorm);
      renderer.clear();
      screen.render(renderer, sky.material, rStorm);
      renderer.render(stormFlat, flat);
      renderer.render(stormScene, camera);
      bolts.draw(renderer, rStorm);
      screen.render(renderer, mix, null);
    },
  });
  let gone = false;
  void document.fonts?.ready.then(() => {
    if (!gone) loop.refresh();
  });

  return {
    charge() {
      const c = canvas.getBoundingClientRect();
      setOff(c.width / 2, c.height * 0.45);
    },
    strike(on) {
      struck = on;
      if (on) flash = Math.max(flash, 0.5);
    },
    destroy() {
      gone = true;
      loop.stop();
      stage.removeEventListener("click", onClick);
      stage.removeEventListener("pointermove", onMove);
      [...calmWords, ...stormWords].forEach((x) => x.dispose());
      rCalm.dispose();
      rStorm.dispose();
      liquid.dispose();
      bolts.dispose();
      sky.dispose();
      shadow.dispose();
      mix.dispose();
      screen.dispose();
      glass.dispose();
      metal.dispose();
      maps.dispose();
      renderer.dispose();
    },
  };
}
