import * as THREE from "three";
import { createLiquid, LIQUID_MIX, type Drop } from "./liquid";
import { createPass, NOISE_GLSL, pass } from "./live";
import { ART, clamp01, type createTrident, type TridentMaps } from "./trident-live";

/*
 * "It was never the obstacle. It was the map." The same trident, surveyed: contours from its carving,
 * its lightning as rivers, the sea floor falling away round it, and a marked route from each prong.
 * It lies under the storm, and a liquid on the pointer shows it wherever it goes; pour() floods the
 * screen with it, and the liquid then carries the storm.
 */

const PAPER = "vec3(.895, .915, .905)";
const INK = "vec3(.055, .11, .17)";
const WATER = "vec3(.02, .36, .66)";

const LAND = /* glsl */ `
uniform sampler2D tArt, tForm, tCharge; uniform vec2 uCut;
varying vec2 vUv;
float ring(float v, float every, float w) { float f = v / every; float d = abs(fract(f - .5) - .5) / max(fwidth(f), 1e-4); return 1. - smoothstep(w - .5, w + .5, d); }
void main() {
  float a = texture2D(tArt, vUv).a * (1. - smoothstep(uCut.x, uCut.y, 1. - vUv.y));
  if (a < .02) discard;
  vec3 f = texture2D(tForm, vUv).rgb;
  float h = textureLod(tForm, vUv, 1.6).b * .8 + textureLod(tForm, vUv, 3.).b * .2;
  vec2 n = (f.rg - .5) * 2.;
  vec3 c = mix(vec3(.80, .845, .83), vec3(.93, .935, .90), smoothstep(.15, .95, h));
  c *= 1. + dot(n, vec2(-.55, .55)) * .34;
  c = mix(c, ${INK}, ring(h, .055, .55) * .5);
  c = mix(c, ${INK}, ring(h, .22, 1.) * .75);
  float river = smoothstep(.42, .62, texture2D(tCharge, vUv).r);
  c = mix(c, ${WATER}, river * .92);
  // the coast
  float edge = 1. - smoothstep(.0, 1.6, abs(a - .5) / max(fwidth(a), 1e-3));
  c = mix(c, ${INK}, max(edge, 1. - smoothstep(.5, .9, a)));
  gl_FragColor = vec4(c, 1.) * smoothstep(.1, .5, a);
}`;

const SEA = /* glsl */ `
uniform sampler2D tFar; uniform vec2 uSize; uniform vec3 uAt; uniform vec4 uWay[3]; uniform float uGone;
varying vec2 vUv;
${NOISE_GLSL}
float ring(float v, float every, float w) { float f = v / every; float d = abs(fract(f - .5) - .5) / max(fwidth(f), 1e-4); return 1. - smoothstep(w - .5, w + .5, d); }
void main() {
  vec2 px = vec2(vUv.x, 1. - vUv.y) * uSize;
  vec2 q = vec2(px.x - uAt.x, uAt.y - px.y) / uAt.z;
  float d = texture2D(tFar, vec2((q.x + 1.6) / 3.2, (q.y + 2.) / 3.2)).r;
  d += max(0., abs(q.x) - 1.55) * .8;
  float far = d + (fbm(q * 2.3 + 4.) - .5) * .34 * smoothstep(.02, .5, d);
  vec3 c = mix(vec3(.76, .845, .87), ${PAPER}, smoothstep(.0, .62, far));
  c = mix(c, ${WATER}, ring(far, .062, .55) * .42 * (1. - smoothstep(.5, 1.5, far)));
  c = mix(c, ${WATER}, ring(far, .31, .8) * .4);
  vec2 g = abs(fract((px - uAt.xy) / 128. - .5) - .5) * 128.;
  c = mix(c, ${INK}, (1. - smoothstep(.3, 1., min(g.x, g.y))) * .16);
  c *= .985 + .03 * hash12(floor(px * 1.5));
  // the routes: a dashed line from each peak, and a ring where it arrives
  for (int i = 0; i < 3; i++) {
    vec2 a = uWay[i].xy, b = uWay[i].zw, ab = b - a; float l = max(length(ab), 1.);
    vec2 u = ab / l, r = px - a; float s = dot(r, u);
    float off = dot(r, vec2(-u.y, u.x)) - sin(clamp(s / l, 0., 1.) * 3.14159) * l * .07 * float(i - 1);
    float on = step(14., s) * step(s, min(l - 11., l * uGone));
    c = mix(c, ${INK}, (1. - smoothstep(.9, 1.9, abs(off))) * step(fract(s / 15.), .58) * on);
    float e = abs(length(px - b) - 6.);
    c = mix(c, ${INK}, (1. - smoothstep(.9, 1.9, e)) * step(.95, uGone));
    // a peak
    vec2 k = px - a - vec2(0., -3.);
    c = mix(c, ${INK}, 1. - smoothstep(0., 1., max(abs(k.x) * .87 + k.y * .5, -k.y) - 4.5));
  }
  gl_FragColor = vec4(c, 1.);
}`;

/** How far every place round the trident is from it, in trident widths. */
function farMap(img: CanvasImageSource) {
  const N = 256;
  const S = 3.2;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = N;
  const c = canvas.getContext("2d", { willReadFrequently: true })!;
  const k = N / S;
  c.drawImage(img, (ART.left + 1.6) * k, (S - 2 - ART.top) * k, ART.w * k, ART.h * k);
  const px = c.getImageData(0, 0, N, N).data;
  const d = new Float32Array(N * N);
  for (let i = 0; i < d.length; i++) d[i] = px[i * 4 + 3]! > 110 ? 0 : 1e9;
  // exact distances, a row at a time and then a column at a time (Felzenszwalb and Huttenlocher)
  const f = new Float32Array(N);
  const v = new Int16Array(N);
  const z = new Float32Array(N + 1);
  const pass1 = (at: number, step: number) => {
    for (let q = 0; q < N; q++) f[q] = d[at + q * step]!;
    let n = 0;
    v[0] = 0;
    z[0] = -1e12;
    z[1] = 1e12;
    for (let q = 1; q < N; q++) {
      let s = 0;
      do {
        const r = v[n]!;
        s = (f[q]! + q * q - (f[r]! + r * r)) / (2 * q - 2 * r);
      } while (s <= z[n]! && --n > -1);
      n++;
      v[n] = q;
      z[n] = s;
      z[n + 1] = 1e12;
    }
    n = 0;
    for (let q = 0; q < N; q++) {
      while (z[n + 1]! < q) n++;
      d[at + q * step] = (q - v[n]!) ** 2 + f[v[n]!]!;
    }
  };
  for (let y = 0; y < N; y++) pass1(y * N, 1);
  for (let x = 0; x < N; x++) pass1(x, N);
  const out = new Uint16Array(N * N);
  // the picture's rows run down, the texture's run up
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++)
      out[(N - 1 - y) * N + x] = THREE.DataUtils.toHalfFloat((Math.sqrt(d[y * N + x]!) / N) * S);
  const t = new THREE.DataTexture(out, N, N, THREE.RedFormat, THREE.HalfFloatType);
  t.minFilter = t.magFilter = THREE.LinearFilter;
  t.needsUpdate = true;
  return t;
}

type Spot = { x: number; y: number };
type Box = { l: number; r: number; t: number; b: number };
const ROUTE = 6;

export function createChart(
  renderer: THREE.WebGLRenderer,
  metal: ReturnType<typeof createTrident>,
  maps: TridentMaps,
  storm: THREE.WebGLRenderTarget,
) {
  const far = farMap(maps.art.value.image as CanvasImageSource);
  const liquid = createLiquid(renderer, { rows: 380 });
  const screen = createPass();
  const sheet = new THREE.WebGLRenderTarget(1, 1, { samples: 4 });
  const land = new THREE.Mesh(
    (metal.group.children[0] as THREE.Mesh).geometry,
    new THREE.ShaderMaterial({
      vertexShader:
        "varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
      fragmentShader: LAND,
      uniforms: {
        tArt: maps.art,
        tForm: { value: maps.form },
        tCharge: { value: maps.charge },
        uCut: metal.uniforms.uCut,
      },
      transparent: true,
      premultipliedAlpha: true,
      depthTest: false,
      side: THREE.DoubleSide,
    }),
  );
  land.matrixAutoUpdate = false;
  land.frustumCulled = false;
  const solid = new THREE.Scene().add(land);
  const sea = pass(SEA, {
    tFar: { value: far },
    uSize: { value: new THREE.Vector2(1, 1) },
    uAt: { value: new THREE.Vector3(0, 0, 1) },
    uWay: { value: [new THREE.Vector4(), new THREE.Vector4(), new THREE.Vector4()] },
    uGone: { value: 0 },
  });
  // bent only a little, so a dashed line still reads as one
  const mix = pass(`#define BEND 26.\n${LIQUID_MIX}`, {
    tTop: { value: storm.texture },
    tUnder: { value: sheet.texture },
    tPhi: { value: null },
    tBody: { value: null },
    uSize: { value: new THREE.Vector2(1, 1) },
    uTime: { value: 0 },
    uSheen: { value: 0.6 },
    uPlain: { value: -1 },
  });
  let head: Spot | null = null;
  const tail = [9, 5, 3].map((k) => ({ x: 0, y: 0, k }));
  let size = 0;
  /** The route it is poured along, and how far. */
  let route = -1;
  let along = 0;
  let gone = 0;
  let reach = 0;
  let flooding = false;
  /** Whether the sheet is the one on top, and whether it should be. */
  let charted = false;
  let want = false;
  let at: [number, number] = [0, 0];

  return {
    /** Build everything it draws with ahead of time, so nothing stops when it is first shown. */
    async ready(camera: THREE.Camera) {
      await Promise.all([screen.ready(renderer, sea), screen.ready(renderer, mix)]);
      await renderer.compileAsync(solid, camera);
      liquid.step(0.016, [], { at: [0, 0], reach: 0 }, 0.2);
      liquid.clear();
    },
    pour(map: boolean, x: number, y: number) {
      want = map;
      at = [x, y];
    },
    resize(w: number, h: number, ratio: number) {
      liquid.resize(w, h);
      sheet.setSize(Math.round(w * ratio), Math.round(h * ratio));
      sea.uniforms.uSize!.value.set(w, h);
      mix.uniforms.uSize!.value.set(w, h);
    },
    /** Lay the storm on the screen with the chart under it. */
    draw(o: {
      dt: number;
      t: number;
      w: number;
      h: number;
      camera: THREE.Camera;
      /** Where the trident stands: its middle and its width. */
      stand: [number, number, number];
      tips: Spot[];
      feet: Spot[];
      /** What is written on the screen: it keeps off it, so every word stays whole. */
      words: Box[];
      /** Which of the three ways is being pointed at, or -1. */
      way: number;
      hand: { x: number; y: number; on: boolean };
      /** The trident has landed; until then, and once it leaves, there is only the storm. */
      open: boolean;
      reduced: boolean;
    }) {
      const { dt, t, w, h, open } = o;
      const m = mix.uniforms;
      const aim = want && open;
      if (o.reduced) {
        m.uPlain!.value = aim ? 1 : 0;
        gone = 1;
      } else if (aim !== charted && !flooding) {
        flooding = true;
        reach = 0;
        if (!open) at = [w / 2, 0];
      }
      size += ((open && !flooding ? 1 : 0) - size) * (1 - Math.exp(-dt * 4));
      gone = open ? Math.min(1, gone + dt / 1.2) : 0;
      if (flooding) {
        reach = Math.min(1, reach + dt / (open ? 1.15 : 0.45));
        if (reach >= 1) {
          flooding = false;
          reach = 0;
          charted = !charted;
          m.tTop!.value = charted ? sheet.texture : storm.texture;
          m.tUnder!.value = charted ? storm.texture : sheet.texture;
          liquid.clear();
        }
      }
      const drops: Drop[] = [];
      const R = Math.min(h * 0.17, w * 0.2) * (1 + 0.05 * Math.sin(t * 1.9));
      // left alone it keeps to the prongs, where the routes start
      const mid = o.tips[0]!;
      const roof = Math.max(...o.feet.map((f) => f.y)) + 4;
      const clear = (x: number, y: number, r: number): Spot => {
        for (const b of o.words) {
          const nx = Math.min(b.r, Math.max(b.l, x));
          const ny = Math.min(b.b, Math.max(b.t, y));
          const d = Math.hypot(x - nx, y - ny);
          if (d >= r) continue;
          if (d > 0.01) {
            x = nx + ((x - nx) / d) * r;
            y = ny + ((y - ny) / d) * r;
          } else x = b.r < mid.x ? b.r + r : b.l - r;
        }
        return { x, y: Math.max(y, roof + r) };
      };
      // pointing at one of the ways pours it along the route there, as far as its door
      const to = open && !flooding ? o.way : -1;
      if (to >= 0 && to !== route) {
        route = to;
        along = 0;
      }
      along += ((to >= 0 ? 1 : 0) - along) * (1 - Math.exp(-dt * (to >= 0 ? 7 : 12)));
      const onRoute = (s: number): Spot => {
        const a = o.tips[[1, 0, 2][route]!]!;
        const b = o.feet[route]!;
        const dx = b.x - a.x;
        const dy = b.y - a.y + 9;
        const bend = Math.sin(s * Math.PI) * 0.07 * (route - 1);
        return { x: a.x + dx * s - dy * bend, y: a.y - 9 + dy * s + dx * bend };
      };
      const goal =
        to >= 0
          ? onRoute(0)
          : o.hand.on
            ? o.hand
            : {
                x: mid.x + Math.sin(t * 0.52) * R * 0.95,
                y: mid.y + R * (0.95 + 0.4 * Math.sin(t * 0.83 + 1)),
              };
      const { x, y } = clear(goal.x, goal.y, R * 1.06);
      if (!head) {
        head = { x, y };
        tail.forEach((b) => Object.assign(b, { x, y }));
      }
      const k = 1 - Math.exp(-dt * (o.hand.on ? 20 : 2.4));
      const was = { ...head };
      head.x += (x - head.x) * k;
      head.y += (y - head.y) * k;
      if (size > 0.05) {
        const a = { ax: was.x, ay: was.y, bx: head.x, by: head.y, r: R * size };
        drops.push(a);
        const vx = (head.x - was.x) / dt;
        const vy = (head.y - was.y) / dt;
        const most = Math.min(1, 1500 / (Math.hypot(vx, vy) || 1));
        liquid.push(a, vx * most, vy * most, 0.012);
        tail.forEach((b, i) => {
          const old = { ...b };
          const e = 1 - Math.exp(-dt * b.k * (o.hand.on ? 1 : 0.4));
          const swing = R * 0.7 * Math.sin(t * (0.7 + i * 0.3) + i * 2);
          const r = R * [0.7, 0.48, 0.32][i]!;
          const g = clear(head!.x + swing, head!.y - swing * 0.6, r * 1.1);
          b.x += (g.x - b.x) * e;
          b.y += (g.y - b.y) * e;
          drops.push({
            ax: old.x,
            ay: old.y,
            bx: b.x,
            by: b.y,
            r: r * size,
          });
        });
      }
      if (along > 0.03 && size > 0.05)
        for (let i = 0; i < ROUTE; i++) {
          const a = onRoute((i / ROUTE) * along);
          const b = onRoute(((i + 1) / ROUTE) * along);
          const r = (R * 0.42 + (15 - R * 0.42) * ((i + 1) / ROUTE)) * size;
          drops.push({ ax: a.x, ay: a.y, bx: b.x, by: b.y, r });
        }
      liquid.step(dt, drops, { at, reach: 1 - Math.pow(1 - reach, 1.6) }, flooding ? 0.1 : 0.46);

      const s = sea.uniforms;
      s.uAt!.value.set(...o.stand);
      s.uGone!.value = clamp01(gone);
      [1, 0, 2].forEach((n, i) => {
        const a = o.tips[n]!;
        const b = o.feet[i]!;
        s.uWay!.value[i].set(a.x, a.y - 9, b.x, b.y);
      });
      renderer.setRenderTarget(sheet);
      renderer.clear();
      screen.render(renderer, sea, sheet);
      land.matrix.copy(metal.group.matrixWorld);
      land.matrixWorldNeedsUpdate = true;
      renderer.setRenderTarget(sheet);
      renderer.render(solid, o.camera);
      m.tPhi!.value = liquid.field;
      m.tBody!.value = liquid.body;
      m.uTime!.value = t;
      screen.render(renderer, mix, null);
    },
    dispose() {
      liquid.dispose();
      screen.dispose();
      sheet.dispose();
      far.dispose();
      sea.dispose();
      mix.dispose();
      (land.material as THREE.Material).dispose();
    },
  };
}
