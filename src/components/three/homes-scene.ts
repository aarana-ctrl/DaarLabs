import * as THREE from "three";
import { createBolts } from "./bolts";
import { createHeat } from "./heat";
import { createPass, known, live, NOISE_GLSL, pass } from "./live";
import { createSky } from "./sky";
import {
  ART,
  createTrident,
  cutFor,
  damp,
  fitPixelCamera,
  loadTrident,
  pixelCamera,
  type Place,
} from "./trident-live";
import { createUnder } from "./under";
import { createWords } from "./words";

/*
 * The scene for the trial home pages: one trident, stood anywhere at any lean, on the storm, on the
 * heat with the storm under it, or on both at once with the seam between them running down it.
 */

export type Ground = "storm" | "heat" | "split";
/** Its middle on the screen, its width and its lean, in pixels and radians. */
export type Stand = [x: number, y: number, width: number, lean: number];

const SPLIT = /* glsl */ `
uniform sampler2D tStorm, tHeat; uniform vec2 uSize; uniform float uSeam, uTime;
varying vec2 vUv;
${NOISE_GLSL}
void main() {
  vec2 px = vUv * uSize;
  float d = px.x - uSeam + (fbm(vec2(px.y * .006, uTime * .05)) - .47) * 90. + (vnoise(vec2(px.y * .05, uTime * .12)) - .5) * 14.;
  vec3 storm = texture2D(tStorm, vUv).rgb, heat = texture2D(tHeat, vUv).rgb;
  // the sheet of heat lies on the storm: two burnt layers along its edge, and its shadow
  storm *= 1. - .75 * smoothstep(-70., -14., d);
  vec3 c = mix(storm, vec3(.2, .016, .035), smoothstep(-15., -13.8, d));
  c = mix(c, vec3(.56, .05, .047), smoothstep(-7.5, -6.3, d));
  c = mix(c, heat, smoothstep(-.6, .6, d));
  gl_FragColor = vec4(c, 1.);
}`;

export async function mountDesign(o: {
  canvas: HTMLCanvasElement;
  ground: Ground;
  stand: (w: number, h: number, narrow: boolean) => Stand;
  /** What the left, middle and right prong each hold a current to. */
  ways?: HTMLElement[];
  /** Words on the heat: black there, and white where the liquid lets the storm through behind them. */
  inks?: HTMLElement[];
  reduced: boolean;
}) {
  const { canvas, ground, reduced } = o;
  const ways = o.ways ?? [];
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: false,
    powerPreference: "high-performance",
  });
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
  renderer.autoClear = false;
  renderer.debug.checkShaderErrors = import.meta.env.DEV;
  const maps = await loadTrident(renderer);
  const metal = createTrident(maps, { depth: 0.075 });
  const camera = pixelCamera(1, 1);
  const flat = new THREE.OrthographicCamera(0, 1, 0, -1, -10, 10);
  const sky = createSky();
  const bolts = createBolts();
  const back = new THREE.Scene().add(sky.mesh);
  const solid = new THREE.Scene().add(metal.group, bolts.mesh);
  const screen = createPass();
  const drawn = new THREE.WebGLRenderTarget(1, 1, { samples: 4, depthBuffer: true });
  const lay = pass(
    `uniform sampler2D tDrawn; varying vec2 vUv; void main() { gl_FragColor = vec4(texture2D(tDrawn, vUv).rgb, 1.); }`,
    { tDrawn: { value: drawn.texture } },
  );
  const heat = ground === "split" ? createHeat(renderer, metal, maps, true) : null;
  const under = ground === "heat" ? createUnder(renderer, metal, maps, drawn, true) : null;
  const split = pass(SPLIT, {
    tStorm: { value: drawn.texture },
    tHeat: { value: heat?.texture ?? null },
    uSize: { value: new THREE.Vector2(1, 1) },
    uSeam: { value: 0 },
    uTime: { value: 0 },
  });
  const inks = under
    ? (o.inks ?? []).map((el) => [createWords(el, "#0b0304"), createWords(el, "#ffffff")] as const)
    : [];
  const page = new THREE.Group();
  inks.forEach(([dark, light]) => {
    dark.mesh.renderOrder = -1;
    page.add(dark.mesh);
    back.add(light.mesh);
  });
  under?.heat.scene.add(page);
  await Promise.all([
    renderer.compileAsync(solid, camera),
    renderer.compileAsync(back, flat),
    screen.ready(renderer, lay),
    sky.ready(renderer),
    bolts.ready(renderer),
  ]);
  if (heat) await Promise.all([heat.ready(camera), screen.ready(renderer, split)]);
  if (under) await under.ready(camera);
  known(renderer);

  const m = metal.uniforms;
  m.uKeyDir.value.set(-0.2, 0.9, 0.45);
  m.uKey.value.set(0.85, 1, 1.1);
  m.uRimL.value.set(0.3, 0.5, 0.65);
  m.uRimR.value.set(0.25, 0.44, 0.58);

  let at: Stand = [0, 0, 1, 0];
  let seam = 0.5;
  let run = 0;
  let due = 5;
  let flash = 0.6;
  /** Which way is about to be taken, and how much it is called. */
  let over = -1;
  const calls = ways.map(() => 0);
  const onOver = (e: PointerEvent) => {
    const el = e.target as Element;
    over = ways.findIndex((x) => x.contains(el));
  };
  const onFocus = (e: FocusEvent) => {
    over = ways.findIndex((x) => x.contains(e.target as Element));
  };
  document.addEventListener("pointerover", onOver);
  document.addEventListener("focusin", onFocus);

  const loop = live(renderer, canvas, {
    maxRatio: 2,
    ease: 20,
    resize(w, h, ratio) {
      fitPixelCamera(camera, w, h);
      flat.right = w;
      flat.bottom = -h;
      flat.updateProjectionMatrix();
      const size = [Math.round(w * ratio), Math.round(h * ratio)] as const;
      drawn.setSize(...size);
      bolts.resize(w, h, ratio);
      sky.resize(w, h);
      heat?.resize(w, h, ratio);
      under?.resize(w, h, ratio);
      split.uniforms.uSize!.value.set(w, h);
      const narrow = window.matchMedia("(max-width: 860px) and (max-aspect-ratio: 1/1)").matches;
      page.position.set(-w / 2, h / 2, 0);
      const box = canvas.getBoundingClientRect();
      inks.flat().forEach((x) => {
        x.draw(ratio);
        x.place(box);
      });
      at = o.stand(w, h, narrow);
      // upright on a phone, the shaft would run through the words under it
      cutFor(narrow && !at[3], m.uCut.value);
      maps.sharpen(at[2] * ART.w * ratio);
    },
    frame({ dt, t, w, h, p }) {
      const tt = reduced ? 2.2 : t;
      if (!reduced && t > due) {
        due = t + 7.5;
        run = -0.05;
        flash = 0.7;
      }
      run = Math.min(2, run + dt * 0.95);
      flash = damp(flash, 0, 4, dt);
      const G = metal.group;
      G.rotation.order = "ZYX";
      const on = p.on > 0.05 && !reduced;
      G.rotation.x = damp(G.rotation.x, on ? (p.y / h - 0.5) * 0.2 : 0, 5, dt);
      G.rotation.y = damp(
        G.rotation.y,
        reduced ? 0 : on ? (p.x / w - 0.5) * 0.5 : Math.sin(t * 0.5) * 0.2,
        5,
        dt,
      );
      const [x, y, U, lean] = at;
      const bob = reduced ? 0 : Math.sin(t * 0.85) * 4;
      G.rotation.z = lean;
      G.scale.setScalar(U);
      G.position.set(x - w / 2, h / 2 - y - bob, 0);
      G.updateMatrixWorld();
      m.uUnit.value = U;
      const tips = (["left", "tip", "right"] as Place[]).map((k) => metal.screen(k, camera, w, h));

      bolts.begin();
      const view = canvas.getBoundingClientRect();
      ways.forEach((el, n) => {
        const c = (calls[n] = damp(calls[n]!, over === n ? 1 : 0, 9, dt));
        const b = el.getBoundingClientRect();
        const a = tips[n]!;
        bolts.strike(a.x, a.y, b.left - view.left - 14, b.top - view.top + b.height / 2, tt, {
          width: 1.3 + c * 2.8 + flash * 1.4,
          jag: 0.1 + c * 0.04,
          forks: 1 + Math.round(c * 4),
          seed: 210 + n * 17,
          power: Math.min(1, 0.6 + 0.4 * c + flash),
        });
      });
      const beat = Math.floor(t / 1.3);
      const phase = (t / 1.3) % 1;
      if (!reduced && t > 1 && phase < 0.25) {
        const [a, b] = beat % 2 ? [tips[0]!, tips[1]!] : [tips[1]!, tips[2]!];
        bolts.strike(a.x, a.y, b.x, b.y, t, {
          width: 1.3,
          jag: 0.16,
          forks: 2,
          seed: beat,
          power: 0.7 * (1 - phase * 0.6),
        });
      }

      m.uTime.value = tt;
      m.uCam.value.copy(camera.position);
      m.uRun.value = reduced ? 2 : run;
      m.uCharge.value = 1 + 0.35 * Math.max(0, ...calls) + flash * 0.8;
      m.uFlash.value = flash * 0.5;
      m.uPos.value.set(p.x - w / 2, h / 2 - p.y, U * 0.42);
      const hand = p.on * 3.4;
      m.uPosCol.value.set(hand * 0.62, hand * 0.88, hand);
      const S = sky.uniforms;
      S.uTime.value = tt;
      S.uRing.value.set(x, y, h * 0.4);
      S.uArc.value.set(0, 0, 0);
      S.uFlash.value = flash;
      S.uHitOn.value = 0;
      S.uRain.value = reduced ? 0 : 1;
      sky.drift(renderer);
      bolts.draw(renderer);
      renderer.setRenderTarget(drawn);
      renderer.clear();
      renderer.render(back, flat);
      renderer.render(solid, camera);

      // the ground is worked out where the trident rests, not where it bobs to
      const rest: Stand = [x, y, U, lean];
      if (heat) {
        heat.draw(camera, rest);
        // the side the pointer is on opens up
        seam = damp(seam, at[0] / w + (on ? (0.5 - p.x / w) * 0.2 : 0), 3.5, dt);
        split.uniforms.uSeam!.value = seam * w;
        split.uniforms.uTime!.value = tt;
        return screen.render(renderer, split, null);
      }
      if (under)
        return under.draw({
          dt,
          t: tt,
          w,
          h,
          camera,
          stand: rest,
          tip: tips[1]!,
          hand: { x: p.rx, y: p.ry, on: p.on > 0.2 },
          open: true,
          reduced,
        });
      screen.render(renderer, lay, null);
    },
  });
  await loop.first;
  let gone = false;
  void document.fonts?.ready.then(() => {
    if (!gone) loop.refresh();
  });
  return {
    async destroy() {
      gone = true;
      loop.stop();
      inks.flat().forEach((x) => x.dispose());
      document.removeEventListener("pointerover", onOver);
      document.removeEventListener("focusin", onFocus);
      under?.dispose();
      heat?.dispose();
      [drawn, bolts, sky, lay, split, screen, metal, maps, renderer].forEach((x) => x.dispose());
    },
  };
}
export type DesignHandle = Awaited<ReturnType<typeof mountDesign>>;
