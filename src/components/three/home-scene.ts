import * as THREE from "three";
import { createBolts } from "./bolts";
import { createPass, live, pass } from "./live";
import { createSky } from "./sky";
import {
  ART,
  clamp01,
  createTrident,
  cutFor,
  damp,
  fitPixelCamera,
  loadTrident,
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

export type HomeHandle = { charge: () => void; destroy: () => void };

/** Where on the trident the lightning can leave from, to a button. */
const GROUNDS: Place[] = ["left", "right", "drumBack", "drum"];

/** When the page stands its words over each other. The styles ask the same. */
const NARROW = "(max-width: 860px) and (max-aspect-ratio: 1/1)";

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
});

export async function mountHome(o: {
  canvas: HTMLCanvasElement;
  stage: HTMLElement;
  /** The words that stand behind the trident. They scroll with the page, a little slower than it. */
  words: HTMLElement[];
  /** 1 while a screen rests, 0 while its words are passing: on a phone they pass over the trident. */
  rest?: () => number;
  /** Done once the page's words have settled where they stand and can be measured. */
  settled?: Promise<unknown>;
  poses: (narrow: boolean) => Pose[];
  /** Which step the page is on, with fractions between. */
  at: () => number;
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
  const maps = await loadTrident(renderer);
  const metal = createTrident(maps, { depth: 0.075 });
  const camera = pixelCamera(1, 1);
  const flat = new THREE.OrthographicCamera(0, 1, 0, -1, -10, 10);
  const solid = new THREE.Scene().add(metal.group);
  const words = o.words.map((el) => createWords(el, "#eef4fb", "#040608"));
  const writing = new THREE.Scene();
  words.forEach((x) => writing.add(x.mesh));
  const sky = createSky();
  const bolts = createBolts();
  const screen = createPass();
  // drawn aside first, for smooth edges, then laid on the page
  const drawn = new THREE.WebGLRenderTarget(1, 1, { samples: 4, depthBuffer: true });
  const lay = pass(
    /* glsl */ `
    uniform sampler2D tDrawn; varying vec2 vUv;
    void main() { gl_FragColor = vec4(texture2D(tDrawn, vUv).rgb, 1.); }`,
    { tDrawn: { value: drawn.texture } },
  );

  await Promise.all([
    renderer.compileAsync(solid, camera),
    screen.ready(renderer, sky.material),
    o.settled,
  ]);

  const m = metal.uniforms;
  m.uKeyDir.value.set(-0.2, 0.9, 0.45);

  let unit = 1;
  let narrow = false;
  let poses: Pose[] = o.poses(false);
  let s = o.at();
  let burst = -1;
  /** A strike out of the sky onto the middle prong: once as it lands, then every so often. */
  let bolt = -1;
  let boltDue = 0.45;
  /** How far a fresh charge has run out along the lightning since the last strike. */
  let run = 2;
  let flash = 0;
  let shake = 0;
  let lastStep = Math.round(s);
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
      sky.uniforms.uSize.value.set(w, h);
      narrow = window.matchMedia(NARROW).matches;
      poses = o.poses(narrow);
      unit = o.unit(w, h, narrow);
      cutFor(narrow, m.uCut.value);
      maps.sharpen(unit * ART.w * ratio);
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
        flash = Math.max(flash, reduced ? 0.15 : 0.7);
        lastStep = step;
      }

      if (burst >= 0) {
        burst += dt;
        if (burst > 1) burst = -1;
      }
      // not while a message is being written
      if (!reduced && t > boltDue) {
        boltDue = t + 7.5;
        if (!form?.contains(document.activeElement)) {
          bolt = 0;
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

      const U = unit * P.size;
      const cx = P.x * w;
      const cy = P.y * h;
      const sx = (Math.random() - 0.5) * shake * 14;
      const sy = (Math.random() - 0.5) * shake * 14;
      const rx = p.on > 0.05 && !reduced ? (p.y / h - 0.5) * 0.2 : 0;
      const ry = reduced ? 0 : p.on > 0.05 ? (p.x / w - 0.5) * 0.62 : Math.sin(t * 0.5) * 0.24;
      const G = metal.group;
      G.rotation.order = "ZYX";
      G.rotation.x = damp(G.rotation.x, rx, 5, dt);
      G.rotation.y = damp(G.rotation.y, ry + P.turn, 5, dt);
      G.rotation.z = P.lean + (reduced ? 0 : Math.sin(t * 0.62) * 0.008);
      G.scale.setScalar(U);
      G.position.set(cx - w / 2 + sx, h / 2 - cy + sy + (reduced ? 0 : Math.sin(t * 0.85) * 5), 0);
      G.updateMatrixWorld();

      // the words go with the page, and fall a little behind it, being further back
      const view = canvas.getBoundingClientRect();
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
      const tips = (["tip", "left", "right"] as Place[]).map((k) => metal.screen(k, camera, w, h));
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
      // it strikes what is about to be pressed
      if (called > 0.03 && target?.isConnected) {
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

      // on a phone it dims for the words that pass over it
      const seen = narrow && o.rest ? 0.16 + 0.84 * o.rest() : 1;
      m.uAlpha.value = seen;
      m.uTime.value = tt;
      m.uUnit.value = U;
      m.uCam.value.copy(camera.position);
      m.uRun.value = reduced ? 2 : run;
      m.uCharge.value = 1 + 0.35 * power + flash * 0.9;
      m.uFlash.value = flash * 0.7;
      // the light in the hand: close to the metal, so the carving throws its own shadows
      m.uPos.value.set(p.x - w / 2, h / 2 - p.y, U * 0.42);
      const hand = p.on * 3.4;
      m.uPosCol.value.set(hand * 0.62, hand * 0.88, hand);
      // the half ring lights it from above and behind
      const arc = P.ring.arc;
      m.uKey.value.set(0.85, 1, 1.1);
      m.uRimL.value.set(0.55, 0.9, 1.15).multiplyScalar(arc);
      m.uRimR.value.set(0.45, 0.8, 1.05).multiplyScalar(arc);

      const S = sky.uniforms;
      S.uTime.value = tt;
      S.uRing.value.set(
        P.ring.x * w,
        P.ring.y * h,
        P.ring.r * (narrow ? Math.min(w * 1.25, h) : h),
      );
      S.uArc.value.set(
        arc,
        P.ring.lean + (reduced ? 0 : Math.sin(t * 0.3) * 0.02),
        seen *
          (1 + flash * 0.5) *
          (reduced ? 1 : 0.96 + 0.04 * Math.sin(t * 23) * Math.sin(t * 3.1)),
      );
      S.uFlash.value = flash;
      S.uHit.value.copy(hit);
      S.uHitOn.value = called;
      S.uRain.value = reduced ? 0 : 1;

      renderer.setRenderTarget(drawn);
      renderer.clear();
      screen.render(renderer, sky.material, drawn);
      renderer.render(writing, flat);
      renderer.render(solid, camera);
      bolts.draw(renderer, drawn);
      screen.render(renderer, lay, null);
    },
  });
  await loop.first;
  let gone = false;
  void document.fonts?.ready.then(() => {
    if (!gone) loop.refresh();
  });

  return {
    charge() {
      burst = 0;
      flash = reduced ? 0.4 : 1.4;
      shake = reduced ? 0 : 1;
    },
    destroy() {
      gone = true;
      loop.stop();
      stage.removeEventListener("pointerover", onOver);
      stage.removeEventListener("pointerleave", onAway);
      stage.removeEventListener("focusin", onFocus);
      zap.dispose();
      stage.removeEventListener("focusout", onAway);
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
