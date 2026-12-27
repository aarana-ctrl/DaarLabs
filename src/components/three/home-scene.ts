import * as THREE from "three";
import { createBolts } from "./bolts";
import { compile, createPass, known, live, pass } from "./live";
import { createSky } from "./sky";
import {
  ART,
  clamp01,
  createTrident,
  damp,
  fitPixelCamera,
  loadTrident,
  longFor,
  pixelCamera,
  type Place,
} from "./trident-live";
import { createWords } from "./words";
import { createZap } from "./zap";

/*
 * The storm: rain, half a ring of light, and the trident awake in it. All of it is there from the
 * start; nothing has to be found. The pointer is a light: the carving shows where it goes, and the
 * trident turns to it. The lightning goes to whatever is about to be pressed.
 */

/** Marks a control the lightning goes to; "letters" has it land along a word. */
const MARK = "[data-strike]";

/** Where everything stands at one step of the page. Lengths are shares of the screen. */
export type Pose = {
  x: number;
  y: number;
  /** The trident's width against its size on the first screen. */
  size: number;
  lean: number;
  turn: number;
  ring: { x: number; y: number; r: number; arc: number; lean: number };
};

export type HomeHandle = {
  charge: () => void;
  /** Done once everything it holds has been let go. */
  destroy: () => Promise<void>;
};

/** Where on the trident the lightning can leave from, to a button. */
const GROUNDS: Place[] = ["left", "right", "drumBack", "drum"];

/** When the page stands its words over each other. The styles ask the same. */
const NARROW = "(max-width: 860px) and (max-aspect-ratio: 1/1)";

export async function mountHome(o: {
  canvas: HTMLCanvasElement;
  stage: HTMLElement;
  /** The words that stand behind the trident. They scroll with the page, a little slower than it. */
  words: HTMLElement[];
  /** Done once the page's words have settled where they stand and can be measured. */
  settled?: Promise<unknown>;
  /** Where it stands on the first screen. */
  pose: (narrow: boolean) => Pose;
  /** The first screen itself, when the canvas stays put while it scrolls away: the trident leaves with it. */
  lead?: HTMLElement;
  /** A second screen it floats up under, on its own clock however fast the page got there. */
  under?: {
    /** What the left, middle and right prong each hold a current to. */
    ways: HTMLElement[];
    /** Its width there, in pixels. */
    width: (w: number, h: number, narrow: boolean) => number;
    /** It has landed, and struck. */
    landed: () => void;
  };
  /** The trident's width on the first screen, in pixels. */
  unit: (w: number, h: number, narrow: boolean) => number;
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
  // asking each program how it went makes the page wait for the answer
  renderer.debug.checkShaderErrors = import.meta.env.DEV;
  const maps = await loadTrident(renderer);
  const metal = createTrident(maps, { depth: 0.075 });
  const camera = pixelCamera(1, 1);
  const flat = new THREE.OrthographicCamera(0, 1, 0, -1, -10, 10);
  const solid = new THREE.Scene().add(metal.group);
  const words = o.words.map((el) => createWords(el, "#eef4fb", "#040608"));
  const sky = createSky();
  const bolts = createBolts();
  const writing = new THREE.Scene().add(sky.mesh, ...words.map((x) => x.mesh));
  solid.add(bolts.mesh);
  const screen = createPass();
  // drawn aside first, for smooth edges, then laid on the page
  const drawn = new THREE.WebGLRenderTarget(1, 1, { samples: 4, depthBuffer: true });
  const lay = pass(
    /* glsl */ `
    uniform sampler2D tDrawn; varying vec2 vUv;
    void main() { gl_FragColor = vec4(texture2D(tDrawn, vUv).rgb, 1.); }`,
    { tDrawn: { value: drawn.texture } },
  );

  // under the second screen lies the same trident in black, on hot ground, for the liquid to let
  // through. The first screen doesn't wait for it
  let gone = false;
  let sized: [number, number, number] | null = null;
  let under: ReturnType<typeof import("./under").createUnder> | null = null;
  await Promise.all([
    compile(renderer, solid, camera),
    compile(renderer, writing, flat),
    screen.ready(renderer, lay),
    sky.ready(renderer),
    bolts.ready(renderer),
    o.settled,
  ]);
  known(renderer);

  // not until the first screen is up and running: they'd hold each other up
  let up: () => void = () => undefined;
  const settled = new Promise<void>((done) => (up = done));
  const deep = o.under
    ? Promise.all([import("./under"), settled])
        .then(async ([{ createUnder }]) => {
          if (gone) return;
          const x = createUnder(renderer, metal, maps, drawn);
          await x.ready(camera);
          known(renderer);
          if (gone) return x.dispose();
          if (sized) x.resize(...sized);
          under = x;
        })
        // without it there is still the storm
        .catch(() => undefined)
    : null;

  const m = metal.uniforms;
  m.uKeyDir.value.set(-0.2, 0.9, 0.45);

  let unit = 1;
  let narrow = false;
  let pose = o.pose(false);
  /** How far up it is under the second screen, 0 to 1. */
  let rise = 0;
  /** How far the first has gone up out of the way. There is one trident: never both on the screen. */
  let out = 0;
  let near = false;
  let burst = -1;
  /** A strike out of the sky onto the middle prong: once as it lands, then every so often. */
  let bolt = -1;
  let boltDue = 0.05;
  /** How far a fresh charge has run out along the lightning since the last strike. */
  let run = 2;
  let flash = 0;
  let shake = 0;
  /** What the lightning is going to, and how far along it is. */
  let target: HTMLElement | null = null;
  let wanted = false;
  let called = 0;
  const hit = new THREE.Vector2();

  const call = (el: Element | null) => {
    const next = el?.closest<HTMLElement>(MARK) ?? null;
    if (next && !wanted) flash = Math.max(flash, reduced ? 0.15 : 0.5);
    if (next) target = next;
    wanted = !!next;
  };
  const onOver = (e: PointerEvent) => {
    if (e.pointerType === "mouse") call(e.target as Element);
  };
  const onFocus = (e: FocusEvent) => {
    if ((e.target as Element).matches(":focus-visible")) call(e.target as Element);
  };
  const onAway = () => call(null);
  stage.addEventListener("pointerover", onOver);
  stage.addEventListener("pointerleave", onAway);
  stage.addEventListener("focusin", onFocus);
  stage.addEventListener("focusout", onAway);
  const form = stage.querySelector("form");
  const zap = createZap(stage, canvas, () => {
    run = -0.05;
    flash = Math.max(flash, reduced ? 0.15 : 0.8);
    if (!reduced) shake = Math.max(shake, 0.4);
  });

  const readWords = (ratio: number) => words.forEach((x) => x.draw(ratio));

  /** Stand the trident somewhere: its middle on the screen, its width, its lean. */
  const stand = (x: number, y: number, U: number, lean: number, w: number, h: number) => {
    const G = metal.group;
    G.rotation.z = lean;
    G.scale.setScalar(U);
    G.position.set(x - w / 2, h / 2 - y, 0);
    G.updateMatrixWorld();
    m.uUnit.value = U;
  };
  const tipsAt = (w: number, h: number) =>
    (["tip", "left", "right"] as Place[]).map((k) => metal.screen(k, camera, w, h));

  const loop = live(renderer, canvas, {
    maxRatio: 2,
    ease: 20,
    resize(w, h, ratio) {
      fitPixelCamera(camera, w, h);
      flat.right = w;
      flat.bottom = -h;
      flat.updateProjectionMatrix();
      drawn.setSize(Math.round(w * ratio), Math.round(h * ratio));
      bolts.resize(w, h, ratio);
      sized = [w, h, ratio];
      under?.resize(w, h, ratio);
      sky.resize(w, h);
      narrow = window.matchMedia(NARROW).matches;
      pose = o.pose(narrow);
      unit = o.unit(w, h, narrow);
      m.uLong.value = longFor(narrow);
      maps.sharpen(unit * ART.w * ratio);
      readWords(ratio);
    },
    frame({ dt, t, w, h, p }) {
      const tt = reduced ? 2.2 : t;
      const view = canvas.getBoundingClientRect();
      const P = pose;
      // it belongs to its screen: where that goes it goes, only a little faster
      const gone = o.lead
        ? view.top - o.lead.getBoundingClientRect().top
        : view.top < 0
          ? -view.top
          : 0;
      const left = o.lead ? clamp01(gone / h) : clamp01(gone / view.height);
      const lift = o.lead ? gone * 1.12 : left * h * 0.42;
      const ways = o.under?.ways.map((el) => el.getBoundingClientRect());
      if (o.under && ways) {
        const was = rise;
        // once the names it points at are well onto the screen, it goes up, and comes from below
        near = Math.min(...ways.map((b) => b.top)) - view.top < h * (near ? 0.62 : 0.54);
        if (reduced) rise = out = near ? 1 : 0;
        else if (near) {
          if (out < 1) out = Math.min(1, out + dt / 0.36);
          else rise = clamp01(rise + dt / 1.05);
        } else if (rise > 0) rise = Math.max(0, rise - dt / 0.26);
        else out = Math.max(0, out - dt / 0.5);
        if (was < 0.72 && rise >= 0.72) {
          run = -0.05;
          flash = Math.max(flash, reduced ? 0.15 : 0.7);
          o.under.landed();
        }
      }

      if (burst >= 0) {
        burst += dt;
        if (burst > 1) burst = -1;
      }
      // not while a message is being written
      if (!reduced && t > boltDue) {
        boltDue = t + 7.5;
        if (!form?.contains(document.activeElement)) {
          // there it would come down through the names, so it only charges the three it holds
          if (!out && left < 0.5) bolt = 0;
          run = -0.05;
          flash = Math.max(flash, 0.75);
          shake = Math.max(shake, 0.35);
        }
      }
      if (bolt >= 0) {
        bolt += dt;
        if (bolt > 0.6) bolt = -1;
      }
      run = Math.min(2, run + dt * 0.95);
      flash = damp(flash, 0, 4, dt);
      shake = damp(shake, 0, 6, dt);
      called = damp(called, wanted ? 1 : 0, 9, dt);

      const sx = (Math.random() - 0.5) * shake * 14;
      const sy = (Math.random() - 0.5) * shake * 14;
      const rx = p.on > 0.05 && !reduced ? (p.y / h - 0.5) * 0.2 : 0;
      const ry = reduced ? 0 : p.on > 0.05 ? (p.x / w - 0.5) * 0.62 : Math.sin(t * 0.5) * 0.24;
      const G = metal.group;
      G.rotation.order = "ZYX";
      G.rotation.x = damp(G.rotation.x, rx, 5, dt);
      G.rotation.y = damp(G.rotation.y, ry + P.turn, 5, dt);
      const lean = P.lean + (reduced ? 0 : Math.sin(t * 0.62) * 0.008);
      const bob = reduced ? 0 : Math.sin(t * 0.85) * 5;
      const places: [number, number, number, number][] = [];
      let rest: [number, number, number, number] = [0, 0, 1, 0];
      const top = P.y * h - lift - out * out * h * 1.5;
      if (left < 1.4 && out < 1) places.push([P.x * w + sx, top + bob + sy, unit * P.size, lean]);
      if (o.under && ways && rise > 0) {
        const U2 = o.under.width(w, h, narrow);
        const foot = Math.max(...ways.map((b) => b.bottom)) - view.top;
        // its middle prong stops short of the row it points at
        const y = foot + h * 0.1 + U2 * 0.74 + Math.pow(1 - rise, 4) * h;
        places.push([w / 2 + sx, y + bob + sy, U2, lean]);
        rest = [w / 2, y, U2, P.lean];
      }
      const main = places[places.length - 1] ?? [P.x * w, top, unit * P.size, lean];
      stand(...main, w, h);

      // the words go with the page, and fall a little behind it, being further back
      words.forEach((x) => {
        x.place(view);
        const y = x.mesh.position.y;
        const off = -y - h / 2;
        const lag = reduced
          ? 0
          : clamp01((Math.abs(off) - h * 0.32) / h) * Math.sign(off) * h * 0.1;
        x.mesh.visible = Math.abs(off) < h * 1.1;
        x.mesh.position.set(x.mesh.position.x, y + lag, 0);
      });

      // where the lightning goes
      const tips = tipsAt(w, h);
      bolts.begin();
      let power = 0;
      if (bolt >= 0) {
        // down out of the sky onto the middle prong, and off it to the other two
        const f = 1 - bolt / 0.6;
        const top = tips[0]!;
        const lean = Math.sin(boltDue * 7.3) * w * 0.12;
        bolts.strike(top.x + lean, -30, top.x, top.y, tt, {
          width: 5 * f + 0.8,
          jag: 0.14,
          forks: 5,
          seed: 120,
          power: f,
        });
        [tips[1]!, tips[2]!].forEach((to, n) =>
          bolts.strike(top.x, top.y, to.x, to.y, tt, {
            width: 2.4 * f + 0.6,
            jag: 0.18,
            forks: 4,
            seed: 130 + n,
            power: f,
          }),
        );
        power = f;
      }
      power = Math.max(power, zap.draw(bolts, tips, tt, dt));
      const beat = Math.floor(t / 1.3);
      const phase = (t / 1.3) % 1;
      const pick = Math.abs(Math.sin(beat * 91.7)) % 1;
      if (!reduced && t > 1.4 && (phase < 0.22 || pick > 0.72)) {
        const [a, b] = pick > 0.5 ? [tips[1]!, tips[0]!] : [tips[0]!, tips[2]!];
        bolts.strike(a.x, a.y, b.x, b.y, t, {
          width: 1.3,
          jag: 0.16,
          forks: 2,
          seed: beat,
          power: 0.7 * (1 - phase * 0.6),
        });
      }
      const hold = clamp01((rise - 0.72) / 0.2);
      if (hold > 0 && ways) {
        const order = [tips[1]!, tips[0]!, tips[2]!];
        ways.forEach((b, n) => {
          const on = wanted && target && o.under!.ways[n]!.contains(target) ? called : 0;
          const x = b.left - view.left + b.width / 2;
          const y = b.bottom - view.top + 16;
          const from = order[n]!;
          bolts.strike(from.x, from.y, x, y, tt, {
            width: 1.1 + on * 2.6 + flash * 1.4,
            jag: 0.1 + on * 0.03,
            forks: 1 + on * 4,
            seed: 210 + n * 17,
            roof: y,
            power: hold * Math.min(1, 0.55 + 0.45 * on + flash),
          });
          if (on > 0.3) {
            hit.set(x, y);
            power = Math.max(power, on);
          }
        });
      }
      // it strikes what is about to be pressed
      if (called > 0.03 && target?.isConnected && !out) {
        const b = target.getBoundingClientRect();
        const l = b.left - view.left;
        const u = b.top - view.top;
        if (target.dataset.strike === "letters") {
          [
            [0.1, 0.32],
            [0.36, 0.5],
            [0.66, 0.5],
            [0.93, 0.4],
          ].forEach(([x, y], n) => {
            const a = tips[n < 2 ? 1 : 2]!;
            bolts.strike(a.x, a.y, l + b.width * x!, u + b.height * y!, tt, {
              width: 2.4,
              jag: 0.13,
              forks: 4,
              seed: 30 + n,
              power: called,
            });
          });
          hit.set(l + b.width * 0.5, u + b.height * 0.5);
        } else {
          // from the nearest part of the trident to the nearest end of it
          const mid = { x: l + b.width / 2, y: u + b.height / 2 };
          const a = GROUNDS.map((k) => metal.screen(k, camera, w, h)).reduce((q, r) =>
            Math.hypot(q.x - mid.x, q.y - mid.y) < Math.hypot(r.x - mid.x, r.y - mid.y) ? q : r,
          );
          // a button beside it stays readable: the lightning passes under the row, not through it
          const row = target.parentElement!.getBoundingClientRect();
          const under = a.x > mid.x && row.right - b.right > 40;
          const end = under ? l + b.width * 0.72 : l + (a.x > mid.x ? b.width - 3 : 3);
          const low = u + b.height + 20;
          const turn = row.right - view.left + 26;
          [0, 1].forEach((n) => {
            const s = {
              width: n ? 1.2 : 2.3,
              jag: n ? 0.15 : 0.09,
              forks: under ? 1 : 3,
              seed: 50 + n * 9,
              power: called * (n ? 0.6 : 1),
            };
            if (!under)
              return bolts.strike(a.x, a.y, end, mid.y + (n - 0.5) * b.height * 0.4, tt, s);
            bolts.strike(a.x, a.y, turn, low, tt, s);
            bolts.strike(turn, low, end, u + b.height - 1, tt, { ...s, jag: s.jag * 0.45 });
          });
          hit.set(end, mid.y);
        }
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

      m.uTime.value = tt;
      m.uCam.value.copy(camera.position);
      m.uRun.value = reduced ? 2 : run;
      m.uCharge.value = 1 + 0.35 * power + flash * 0.9;
      m.uFlash.value = flash * 0.7;
      // the light in the hand: close to the metal, so the carving throws its own shadows
      m.uPos.value.set(p.x - w / 2, h / 2 - p.y, main[2] * 0.42);
      const hand = p.on * 3.4;
      m.uPosCol.value.set(hand * 0.62, hand * 0.88, hand);
      // the half ring lights it from above and behind
      // the light goes out as its screen leaves
      const arc = P.ring.arc * clamp01(1 - left * 1.9);
      const rim = Math.max(arc, 0.4);
      m.uKey.value.set(0.85, 1, 1.1);
      m.uRimL.value.set(0.55, 0.9, 1.15).multiplyScalar(rim);
      m.uRimR.value.set(0.45, 0.8, 1.05).multiplyScalar(rim);

      const S = sky.uniforms;
      S.uTime.value = tt;
      S.uRing.value.set(
        P.ring.x * w,
        P.ring.y * h - lift,
        P.ring.r * (narrow ? Math.min(w * 1.25, h) : h),
      );
      S.uArc.value.set(
        arc,
        P.ring.lean + (reduced ? 0 : Math.sin(t * 0.3) * 0.02),
        Math.sqrt(arc) *
          (1 + flash * 0.5) *
          (reduced ? 1 : 0.96 + 0.04 * Math.sin(t * 23) * Math.sin(t * 3.1)),
      );
      S.uFlash.value = flash;
      S.uHit.value.copy(hit);
      S.uHitOn.value = called;
      S.uRain.value = reduced ? 0 : 1;

      sky.drift(renderer);
      bolts.draw(renderer);
      const lit = bolts.mesh.visible;
      renderer.setRenderTarget(drawn);
      renderer.clear();
      renderer.render(writing, flat);
      metal.group.visible = places.length > 0;
      (places.length ? places : lit ? [main] : []).forEach((q, i, all) => {
        stand(...q, w, h);
        bolts.mesh.visible = lit && i === all.length - 1;
        renderer.render(solid, camera);
      });
      if (!under || !ways || !rise) return screen.render(renderer, lay, null);
      under.draw({
        dt,
        t: tt,
        w,
        h,
        camera,
        stand: rest,
        tip: tips[0]!,
        hand: { x: p.rx, y: p.ry, on: p.on > 0.2 },
        open: rise > 0.72,
        reduced,
      });
    },
  });
  await loop.first;
  window.setTimeout(up, 500);
  void document.fonts?.ready.then(() => {
    if (!gone) loop.refresh();
  });

  return {
    charge() {
      burst = 0;
      flash = reduced ? 0.4 : 1.4;
      shake = reduced ? 0 : 1;
    },
    async destroy() {
      gone = true;
      up();
      loop.stop();
      stage.removeEventListener("pointerover", onOver);
      stage.removeEventListener("pointerleave", onAway);
      stage.removeEventListener("focusin", onFocus);
      zap.dispose();
      stage.removeEventListener("focusout", onAway);
      // what is still being built is let finish first
      await deep;
      under?.dispose();
      words.forEach((x) => x.dispose());
      drawn.dispose();
      bolts.dispose();
      sky.dispose();
      lay.dispose();
      screen.dispose();
      metal.dispose();
      maps.dispose();
      renderer.dispose();
    },
  };
}
