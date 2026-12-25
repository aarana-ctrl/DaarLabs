import * as THREE from "three";
import { createBolts } from "./bolts";
import { createHeat, FIELD } from "./heat";
import { createPass, known, live, NOISE_GLSL, pass } from "./live";
import { createSky } from "./sky";
// the very lines that draw the trident, to draw it with
import source from "./trident-live.ts?raw";
import {
  ART,
  createTrident,
  cutFor,
  damp,
  fitPixelCamera,
  loadTrident,
  pixelCamera,
} from "./trident-live";
import { createUnder } from "./under";

/*
 * The scenes for the trial home pages. In each, the shape of the picture is a fact about the work:
 *
 *   sides    the page is two halves because the work is for two things, iOS and the web
 *   rings    the ground is six rings because there are six products; the ones that are live carry current
 *   under    the page is the design, and what the liquid lets through is the code that draws it
 *   stages   one prong is drawn, one is in code and one is finished: one person does all three
 */

export type Design = "sides" | "rings" | "under" | "stages";
/** Its middle on the screen, its width and its lean, in pixels and radians. */
export type Stand = [x: number, y: number, width: number, lean: number];

const SIDES = /* glsl */ `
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

/** One ring to a product, the live ones nearest the trident with its current running round them. */
const RINGS = /* glsl */ `
uniform sampler2D tFall; uniform vec2 uSize, uHand; uniform vec4 uAt;
uniform float uTime, uGrow, uOn, uCount, uAll, uLive, uSweep;
varying vec2 vUv;
${NOISE_GLSL}
const float WIDE = .108;
vec2 turned(vec2 px) {
  vec2 q = vec2(px.x - uAt.x, uAt.y - px.y) / uAt.z;
  float s = sin(-uAt.w), k = cos(-uAt.w);
  return vec2(k * q.x - s * q.y, s * q.x + k * q.y);
}
float high(vec2 px) { return max(texture2D(tFall, (turned(px) - vec2(0., -.4)) / ${FIELD}. + .5).r, 0.) / WIDE; }
vec3 sheet(float i) {
  vec3 c = mix(vec3(1., .47, .1), vec3(1., .235, .062), smoothstep(0., uAll - 1., i));
  return i > uAll - .5 ? vec3(.93, .165, .06) : c;
}
void main() {
  vec2 px = vec2(vUv.x, 1. - vUv.y) * uSize;
  float v = high(px);
  // they open out from the trident as it lands
  v = v / max(uGrow, .001);
  float i = min(floor(v), uAll), f = i > uAll - .5 ? v - uAll : fract(v);
  vec2 e = vec2(high(px + vec2(2., 0.)) - high(px - vec2(2., 0.)), high(px + vec2(0., 2.)) - high(px - vec2(0., 2.))) / 4.;
  float slope = max(length(e) / max(uGrow, .001), 1e-4), above = f / slope, below = i > uAll - .5 ? 1e4 : (1. - f) / slope;
  float lee = .5 + .5 * dot(normalize(e + 1e-6), normalize(vec2(.55, .83)));
  vec3 c = sheet(i);
  // the one under the pointer, and the ones being counted, come up out of the rest
  float hand = high(uHand);
  float lift = uOn * (1. - smoothstep(.35, .75, abs(i + .5 - hand))) * step(i, uAll - .5);
  lift = max(lift, uCount * step(i, uSweep) * step(i, uAll - .5));
  c = mix(c, c * 1.1 + vec3(.0, .13, .05), lift);
  // each lies on the next: a shadow away from the light, a lit lip towards it
  c *= 1. - step(.5, i) * (.3 + .7 * lee) * (.42 * exp(-above / 7.) + .22 * exp(-above / 34.));
  c += vec3(.2, .16, .09) * (1. - lee) * exp(-below / 1.8);
  c = mix(sheet(i - 1.), c, mix(1., smoothstep(-.1, .9, above), step(.5, i)));
  // the current round the live ones: a bright thread with a shiver in it, and light on the sheet beside it
  float up = min(above, below), side = above < below ? i - 1. : i;
  if (side > -.5 && side < uLive - .5) {
    vec2 q = turned(px);
    float a = atan(q.x, q.y + .3);
    float shiver = (vnoise(vec2(a * 26. + side * 9., uTime * 6.)) - .5) * 5. + (vnoise(vec2(a * 90., uTime * 11.)) - .5) * 2.4;
    float at = above < below ? above : -below;
    float run = pow(.5 + .5 * sin(a * 2. - uTime * (1.5 + side * .25) + side * 2.1), 5.);
    float k = .5 + .5 * run + .5 * lift;
    c += vec3(1., .5, .16) * exp(-up / 13.) * .42 * k;
    c = mix(c, vec3(1., .97, .86), smoothstep(2.4, .7, abs(at - shiver)) * min(k, 1.));
  }
  c *= .985 + .03 * hash12(floor(px * 1.4)) + .02 * (vnoise(px * vec2(.9, .06)) - .5);
  gl_FragColor = vec4(c, 1.);
}`;

/** The trident in the letters of its own source: each letter takes its tone from what stands behind it. */
const CODE = /* glsl */ `
uniform sampler2D tText, tSolo; uniform vec2 uSize, uCell; uniform vec3 uGround, uInk, uHot; uniform float uDark;
varying vec2 vUv;
void main() {
  vec2 px = vec2(vUv.x, 1. - vUv.y) * uSize;
  vec2 mid = (floor(px / uCell) + .5) * uCell / uSize;
  vec4 s = texture2D(tSolo, vec2(mid.x, 1. - mid.y));
  vec4 t = texture2D(tText, vUv);
  float in_ = smoothstep(.25, .75, s.a);
  float tone = clamp(dot(s.rgb, vec3(.6, .25, .15)) * 1.9, 0., 1.);
  float lit = in_ * smoothstep(.42, .78, (s.g + s.b) * .5) * smoothstep(.0, .14, s.b - s.r + .05);
  // on red it is the black trident, written in light on itself; on black it is written in red
  vec3 c = mix(uGround, uInk, in_ * mix(.05, .94, uDark) * mix(tone, 1., uDark));
  vec3 hand = mix(uInk, mix(uInk, uGround, .4 + .6 * tone), uDark * in_);
  c = mix(c, hand, t.r * mix(.17 + .1 * uDark, .3 + .7 * tone, in_));
  c = mix(c, uHot, t.r * lit);
  c = mix(c, uInk, t.g);
  gl_FragColor = vec4(mix(c, uHot, t.b), 1.);
}`;

/** The trident as it is before it is anything: an outline, its carving in line, its shade in strokes. */
const DRAWN = /* glsl */ `
uniform sampler2D tArt, tForm; uniform vec2 uCut; uniform float uAlpha;
varying vec2 vUv; varying vec3 vP, vT, vB, vN;
${NOISE_GLSL}
float tone(vec2 u) { return texture2D(tArt, u, .6).r; }
void main() {
  float keep = uAlpha * (1. - smoothstep(uCut.x, uCut.y, 1. - vUv.y));
  vec2 p = vec2(1., .499) / 1120.;
  float a = texture2D(tArt, vUv).a, wide = textureLod(tArt, vUv, 2.2).a;
  float edge = smoothstep(.12, .4, wide) * (1. - smoothstep(.6, .9, wide));
  vec2 g = vec2(tone(vUv + vec2(p.x, 0.)) - tone(vUv - vec2(p.x, 0.)), tone(vUv + vec2(0., p.y)) - tone(vUv - vec2(0., p.y)));
  float line = smoothstep(.1, .3, length(g)) * smoothstep(.6, .95, a);
  float shade = 1. - smoothstep(.1, .42, textureLod(tArt, vUv, 3.).r);
  vec2 u = vUv * vec2(1., 2.0036);
  float across = (u.x + u.y) * 150. + (vnoise(u * 30.) - .5) * .5;
  float strokes = smoothstep(.36, .2, abs(fract(across) - .5)) * shade * smoothstep(.8, 1., a);
  float ink = max(edge, max(line * .85, strokes * .5)) * keep;
  float fill = a * keep * .9;
  gl_FragColor = vec4(mix(vec3(1., .33, .1), vec3(.043, .012, .016), ink) * max(fill, ink), max(fill, ink));
}`;

/** The three side by side, with the edges between them where the page wants them. */
const STAGES = /* glsl */ `
uniform sampler2D tInk, tCode, tStorm; uniform vec2 uSize, uEdge; uniform float uGrid;
varying vec2 vUv;
void main() {
  vec2 px = vec2(vUv.x, 1. - vUv.y) * uSize;
  vec3 c = px.x < uEdge.x ? texture2D(tInk, vUv).rgb : px.x < uEdge.y ? texture2D(tCode, vUv).rgb : texture2D(tStorm, vUv).rgb;
  gl_FragColor = vec4(c, 1.);
}`;
/** The sheet the drawing is on. */
const PAPER = /* glsl */ `
uniform vec2 uSize; uniform vec4 uAt; varying vec2 vUv;
void main() {
  vec2 px = vec2(vUv.x, 1. - vUv.y) * uSize;
  vec2 g = abs(fract((px - uAt.xy) / 36. + .5) - .5) * 36.;
  vec3 c = vec3(.98, .212, .078) * (1. - .1 * smoothstep(1., .2, min(g.x, g.y)));
  gl_FragColor = vec4(c, 1.);
}`;

const linear = (hex: string) => {
  const c = new THREE.Color();
  c.setStyle(hex, THREE.LinearSRGBColorSpace);
  return c;
};

/** The source, set across the whole screen, and round the parts of the page what each one is. */
function createType(boxes: HTMLElement[]) {
  const canvas = document.createElement("canvas");
  const words = source.replace(/\s+/g, " ");
  let tex = new THREE.CanvasTexture(canvas);
  const cell = new THREE.Vector2(8, 15);
  return {
    cell,
    get texture() {
      return tex;
    },
    draw(w: number, h: number, ratio: number, view: DOMRect) {
      canvas.width = Math.round(w * ratio);
      canvas.height = Math.round(h * ratio);
      const c = canvas.getContext("2d")!;
      c.scale(ratio, ratio);
      c.fillStyle = "#000";
      c.fillRect(0, 0, w, h);
      const size = w < 700 ? 9.5 : 12;
      const face = "ui-monospace, Menlo, Consolas, monospace";
      c.font = `700 ${size}px ${face}`;
      c.textBaseline = "middle";
      cell.set(c.measureText("M").width, Math.round(size * 1.2));
      const cols = Math.ceil(w / cell.x);
      c.fillStyle = "#f00";
      for (let y = 0, at = 0; y * cell.y < h; y++, at = (at + cols) % (words.length - cols))
        c.fillText(words.slice(at, at + cols), 0, (y + 0.55) * cell.y);
      c.font = `600 13px ${face}`;
      for (const el of boxes) {
        const b = el.getBoundingClientRect();
        if (!b.width) continue;
        const [x, y] = [b.left - view.left, b.top - view.top];
        const label = `<${el.tagName.toLowerCase()}> ${Math.round(b.width)} × ${Math.round(b.height)}`;
        const wide = c.measureText(label).width + 14;
        c.fillStyle = "#000";
        c.fillRect(x - 10, y - 10, b.width + 20, b.height + 20);
        c.strokeStyle = "#0f0";
        c.lineWidth = 1.5;
        c.strokeRect(x - 8, y - 8, b.width + 16, b.height + 16);
        c.fillStyle = "#0f0";
        c.fillRect(x - 8.75, y - 30, wide, 22);
        c.fillStyle = "#00f";
        c.fillText(label, x - 1, y - 18.5);
      }
      tex.dispose();
      tex = new THREE.CanvasTexture(canvas);
      tex.colorSpace = THREE.NoColorSpace;
      tex.generateMipmaps = false;
      tex.minFilter = THREE.LinearFilter;
    },
    dispose: () => tex.dispose(),
  };
}

export async function mountDesign(o: {
  canvas: HTMLCanvasElement;
  design: Design;
  stand: (w: number, h: number, narrow: boolean) => Stand;
  /** The parts of the page the choice is made on: a side, a number, a stage. */
  picks?: HTMLElement[];
  /** The parts of the page that are marked up in the code under it. */
  boxes?: HTMLElement[];
  /** How many products there are, and how many are live. */
  count: [all: number, live: number];
  reduced: boolean;
}) {
  const { canvas, design, reduced } = o;
  const picks = o.picks ?? [];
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
  const uSize = { value: new THREE.Vector2(1, 1) };
  const uAt = { value: new THREE.Vector4(0, 0, 1, 0) };
  const uTime = { value: 0 };

  const sides = design === "sides";
  const ringed = design === "rings";
  const coded = design === "under" || design === "stages";
  const rings = {
    uHand: { value: new THREE.Vector2() },
    uGrow: { value: reduced ? 1 : 0 },
    uOn: { value: 0 },
    /** Counting them out: how brightly, and how far it has got. */
    uCount: { value: 0 },
    uSweep: { value: 0 },
    uAll: { value: o.count[0] },
    uLive: { value: o.count[1] },
  };
  const heat =
    sides || ringed
      ? createHeat(
          renderer,
          metal,
          maps,
          true,
          ringed
            ? (fall) => pass(RINGS, { tFall: { value: fall }, uSize, uAt, uTime, ...rings })
            : undefined,
        )
      : null;
  const split = pass(SIDES, {
    tStorm: { value: drawn.texture },
    tHeat: { value: heat?.texture ?? null },
    uSize,
    uSeam: { value: 0 },
    uTime,
  });
  const onHeat = heat && pass(lay.fragmentShader, { tDrawn: { value: heat.texture } });

  // the trident by itself, for the letters to take their tone from
  const solo = new THREE.WebGLRenderTarget(1, 1, { depthBuffer: true });
  const inCode = new THREE.WebGLRenderTarget(1, 1, { depthBuffer: false });
  const type = coded ? createType(design === "under" ? (o.boxes ?? []) : []) : null;
  const red = design === "under";
  const code = pass(CODE, {
    tText: { value: null },
    tSolo: { value: solo.texture },
    uSize,
    uCell: { value: type?.cell ?? null },
    uGround: { value: linear(red ? "#fa3614" : "#0b0304") },
    uInk: { value: linear(red ? "#0b0304" : "#ff4a1f") },
    uHot: { value: linear("#fff6ea") },
    uDark: { value: red ? 1 : 0 },
  });
  const under = red ? createUnder(renderer, metal, maps, drawn, inCode.texture) : null;

  const sketch = design === "stages" ? metal.dress(DRAWN) : null;
  const paper = pass(PAPER, { uSize, uAt });
  const page = new THREE.Scene();
  if (sketch) {
    sketch.matrixAutoUpdate = false;
    page.add(sketch);
  }
  const onPaper = new THREE.WebGLRenderTarget(1, 1, { samples: 4, depthBuffer: true });
  const three = pass(STAGES, {
    tInk: { value: onPaper.texture },
    tCode: { value: inCode.texture },
    tStorm: { value: drawn.texture },
    uSize,
    uEdge: { value: new THREE.Vector2(0, 0) },
  });

  await Promise.all([
    renderer.compileAsync(solid, camera),
    renderer.compileAsync(back, flat),
    screen.ready(renderer, lay),
    sky.ready(renderer),
    bolts.ready(renderer),
  ]);
  if (heat) await heat.ready(camera);
  if (sides) await screen.ready(renderer, split);
  if (onHeat) await screen.ready(renderer, onHeat);
  if (coded) await screen.ready(renderer, code);
  if (under) await under.ready(camera);
  if (sketch) {
    await renderer.compileAsync(page, camera);
    await screen.ready(renderer, paper);
    await screen.ready(renderer, three);
  }
  known(renderer);

  const m = metal.uniforms;
  m.uKeyDir.value.set(-0.2, 0.9, 0.45);
  m.uKey.value.set(0.85, 1, 1.1);
  m.uRimL.value.set(0.3, 0.5, 0.65);
  m.uRimR.value.set(0.25, 0.44, 0.58);

  let at: Stand = [0, 0, 1, 0];
  let seam = 0.5;
  let edges: [number, number] | null = null;
  let run = 0;
  let due = 5;
  let flash = 0.6;
  let narrow = false;
  /** Which of the picks is being pointed at or stood on. */
  let over = -1;
  const find = (e: Event) => {
    over = picks.findIndex((x) => x.contains(e.target as Element));
  };
  document.addEventListener("pointerover", find);
  document.addEventListener("focusin", find);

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
      uSize.value.set(w, h);
      if (coded) {
        solo.setSize(Math.round(w / 2), Math.round(h / 2));
        inCode.setSize(...size);
      }
      if (sketch) onPaper.setSize(...size);
      if (type) {
        type.draw(w, h, ratio, canvas.getBoundingClientRect());
        code.uniforms.tText!.value = type.texture;
      }
      narrow = window.matchMedia("(max-width: 860px) and (max-aspect-ratio: 1/1)").matches;
      at = o.stand(w, h, narrow);
      uAt.value.set(...at);
      edges = null;
      // upright on a phone, the shaft would run through the words under it
      cutFor(narrow, m.uCut.value);
      maps.sharpen(at[2] * ART.w * ratio);
    },
    frame({ dt, t, w, h, p }) {
      const tt = reduced ? 2.2 : t;
      uTime.value = tt;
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
      // so near, a little turn goes a long way
      const turn = design === "stages" ? 0.16 : 0.5;
      G.rotation.x = damp(G.rotation.x, on ? (p.y / h - 0.5) * 0.4 * turn : 0, 5, dt);
      G.rotation.y = damp(
        G.rotation.y,
        reduced ? 0 : on ? (p.x / w - 0.5) * turn : Math.sin(t * 0.5) * 0.4 * turn,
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
      const tips = (["left", "tip", "right"] as const).map((k) => metal.screen(k, camera, w, h));

      bolts.begin();
      const beat = Math.floor(t / 1.3);
      const phase = (t / 1.3) % 1;
      if (!reduced && !ringed && t > 1 && phase < 0.25) {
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
      m.uCharge.value = 1 + flash * 0.8;
      m.uFlash.value = flash * 0.5;
      m.uPos.value.set(p.x - w / 2, h / 2 - p.y, U * 0.42);
      const hand = p.on * 3.4;
      m.uPosCol.value.set(hand * 0.62, hand * 0.88, hand);
      const rest: Stand = [x, y, U, lean];

      if (ringed) {
        rings.uGrow.value = damp(rings.uGrow.value, 1, 3.2, dt);
        rings.uHand.value.set(p.x, p.y);
        rings.uOn.value = damp(rings.uOn.value, on && over < 0 ? 1 : 0, 7, dt);
        const counting = over === 0 ? o.count[0] : over === 1 ? o.count[1] : 0;
        rings.uCount.value = damp(rings.uCount.value, counting ? 1 : 0, 9, dt);
        // one after another, so that they can be counted
        if (counting) rings.uSweep.value = Math.min(counting - 1, rings.uSweep.value + dt * 11);
        else if (rings.uCount.value < 0.05) rings.uSweep.value = -1;
        heat!.draw(camera, rest);
        return screen.render(renderer, onHeat!, null);
      }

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
      if (coded) {
        renderer.setRenderTarget(solo);
        renderer.setClearColor(0, 0);
        renderer.clear();
        renderer.render(metal.group, camera);
        screen.render(renderer, code, inCode);
      }

      if (sides) {
        heat!.draw(camera, rest);
        // the side being chosen opens up
        const to = over === 0 ? 0.16 : over === 1 ? -0.16 : on ? (0.5 - p.x / w) * 0.2 : 0;
        seam = damp(seam, x / w + (narrow ? to * 0.8 : to), 4, dt);
        split.uniforms.uSeam!.value = seam * w;
        return screen.render(renderer, split, null);
      }
      if (sketch) {
        sketch.matrix.copy(metal.group.matrixWorld);
        sketch.matrixWorldNeedsUpdate = true;
        screen.render(renderer, paper, onPaper);
        renderer.clearDepth();
        renderer.render(page, camera);
        // the edges fall midway between the prongs; the stage being looked at is given the room
        const mid = [x - U * 0.134, x + U * 0.134] as const;
        const near = over >= 0 ? over : on ? (p.x < mid[0] ? 0 : p.x < mid[1] ? 1 : 2) : -1;
        const room = U * (narrow ? 0.1 : 0.17);
        const to: [number, number] = [
          mid[0] + (near === 0 ? room : near === 1 ? -room * 0.8 : near === 2 ? -room * 0.8 : 0),
          mid[1] + (near === 2 ? -room : near === 1 ? room * 0.8 : near === 0 ? room * 0.8 : 0),
        ];
        edges ??= to;
        edges = [damp(edges[0], to[0], 5, dt), damp(edges[1], to[1], 5, dt)];
        three.uniforms.uEdge!.value.set(...edges);
        // and each one's name stays in the middle of it
        const [l, r] = [edges[0] - mid[0], edges[1] - mid[1]];
        [l / 2, (l + r) / 2, r / 2].forEach((by, i) => {
          if (picks[i]) picks[i].style.transform = `translateX(${by.toFixed(1)}px)`;
        });
        return screen.render(renderer, three, null);
      }
      under!.draw({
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
      document.removeEventListener("pointerover", find);
      document.removeEventListener("focusin", find);
      [under, heat, onHeat, type].forEach((x) => x?.dispose());
      [drawn, solo, inCode, onPaper, code, paper, three].forEach((x) => x.dispose());
      [bolts, sky, lay, split, screen, metal, maps, renderer].forEach((x) => x.dispose());
    },
  };
}
export type DesignHandle = Awaited<ReturnType<typeof mountDesign>>;
