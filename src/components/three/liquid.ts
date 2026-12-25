import * as THREE from "three";
import { createFluid } from "./fluid";
import { createPass, NOISE_GLSL, pass, pingPong } from "./live";

/*
 * A liquid with a surface. The fluid moves it; surface tension holds it together: thin trails neck
 * and bead, drops round off and merge, and whatever isn't fed draws back in. It is one field, 1
 * inside the liquid and 0 outside, whose edge is kept sharp by an Allen-Cahn step, so its speed of
 * retreat is a number that can be set.
 */

export type Drop = { ax: number; ay: number; bx: number; by: number; r: number };

export function createLiquid(
  renderer: THREE.WebGLRenderer,
  opts: {
    rows?: number;
    steps?: number;
    /** The most drops that feed it in one frame. */
    drops?: number;
  } = {},
) {
  const ROWS = opts.rows ?? 420;
  const STEPS = opts.steps ?? 5;
  const DROPS = opts.drops ?? 10;
  const fluid = createFluid(renderer, { sim: 112, dye: 8, drag: 2.4, curl: 7 });
  const screen = createPass();
  let w = 1600;
  let h = 1000;
  const dims = (rows: number): [number, number] => {
    const k = rows / Math.min(w, h);
    return [Math.max(8, Math.round(w * k)), Math.max(8, Math.round(h * k))];
  };
  let phi = pingPong(...dims(ROWS));
  let soft = pingPong(...dims(ROWS / 2));
  const uCell = { value: new THREE.Vector2() };
  const uSize = { value: new THREE.Vector2(1, 1) };

  const move = pass(
    /* glsl */ `
    uniform sampler2D tPhi, tVel; uniform vec2 uVelPx, uSize, uFloodAt; uniform float uDt, uTime, uFlood, uDrain, uShift;
    uniform vec4 uDrop[${DROPS}]; uniform float uDropR[${DROPS}]; varying vec2 vUv;
    ${NOISE_GLSL}
    void main() {
      vec2 v = texture2D(tVel, vUv).xy;
      vec2 from = vUv - uDt * v * uVelPx - vec2(0., uShift / uSize.y);
      float p = texture2D(tPhi, from).r * step(0., from.y) * step(from.y, 1.);
      vec2 px = vec2(vUv.x, 1. - vUv.y) * uSize;
      for (int i = 0; i < ${DROPS}; i++) {
        float r = uDropR[i]; if (r <= 0.) continue;
        vec2 a = uDrop[i].xy, ab = uDrop[i].zw - a, d = px - a;
        float k = clamp(dot(d, ab) / max(dot(ab, ab), 1e-4), 0., 1.);
        p = max(p, smoothstep(r + 3., r - 3., length(d - ab * k)));
      }
      // the flood: a front that runs out from a point, uneven, dragging fingers of itself ahead
      vec2 q = px - uFloodAt; float reach = length(uSize) * 1.25, big = min(1., pow(reach / 2100., 1.6));
      float an = atan(q.y, q.x);
      float n = fbm(vec2(cos(an), sin(an)) * 2.6 + uTime * .05) - .47, n2 = fbm(px * .0065 + vec2(0., uTime * .22)) - .47;
      float front = uFlood * reach - length(q) + (n * 460. + n2 * 190.) * big * smoothstep(0., .12, uFlood) * (1. - smoothstep(.72, 1., uFlood));
      if (uFlood > .001) p = max(p, smoothstep(-5., 5., front));
      // and when it goes back, it takes what is behind it along
      p *= 1. - uDrain * smoothstep(0., 90., -front);
      gl_FragColor = vec4(clamp(p, 0., 1.), 0., 0., 1.);
    }`,
    {
      tPhi: { value: null },
      tVel: { value: null },
      uVelPx: { value: new THREE.Vector2() },
      uSize,
      uFloodAt: { value: new THREE.Vector2() },
      uDt: { value: 0 },
      uTime: { value: 0 },
      uFlood: { value: 0 },
      uDrain: { value: 0 },
      uShift: { value: 0 },
      uDrop: { value: Array.from({ length: DROPS }, () => new THREE.Vector4()) },
      uDropR: { value: Array.from({ length: DROPS }, () => 0) },
    },
  );
  const tension = pass(
    /* glsl */ `
    uniform sampler2D tPhi; uniform vec2 uCell; uniform float uPull; varying vec2 vUv;
    float P(float x, float y) { return texture2D(tPhi, vUv + vec2(x, y) * uCell).r; }
    void main() {
      float p = P(0., 0.);
      float l = (P(1., 0.) + P(-1., 0.) + P(0., 1.) + P(0., -1.)) * .6667 + (P(1., 1.) + P(-1., 1.) + P(1., -1.) + P(-1., -1.)) * .1667 - p * 3.3333;
      p += .2 * l + .85 * p * (1. - p) * (p - .5 - uPull);
      gl_FragColor = vec4(clamp(p, 0., 1.), 0., 0., 1.);
    }`,
    { tPhi: { value: null }, uCell, uPull: { value: 0.1 } },
  );
  const blur = pass(
    /* glsl */ `
    uniform sampler2D tPhi; uniform vec2 uDir; varying vec2 vUv;
    void main() {
      float s = 0., k = 0.;
      for (int i = -7; i <= 7; i++) { float g = exp(-float(i * i) / 16.); s += texture2D(tPhi, vUv + uDir * float(i)).r * g; k += g; }
      gl_FragColor = vec4(s / k, 0., 0., 1.);
    }`,
    { tPhi: { value: null }, uDir: { value: new THREE.Vector2() } },
  );

  let time = 0;
  let lastFlood = 0;
  /** How long nothing has fed it. What is left has long drawn in by the time it is let rest. */
  let dry = 0;
  const REST = 6;
  return {
    ready: () =>
      Promise.all([fluid.ready(), ...[move, tension, blur].map((m) => screen.ready(renderer, m))]),
    /** There is none on the page, so nothing seen through it needs drawing. */
    get gone() {
      return dry > REST;
    },
    resize(nw: number, nh: number) {
      if (Math.abs(nw - w) < 2 && Math.abs(nh - h) < 2) return;
      w = nw;
      h = nh;
      uSize.value.set(w, h);
      fluid.resize(w, h);
      phi.dispose();
      soft.dispose();
      phi = pingPong(...dims(ROWS));
      soft = pingPong(...dims(ROWS / 2));
    },
    /** Stir it: a push along a stroke, in page pixels and pixels a second. */
    push(d: Drop, vx: number, vy: number, k = 0.2) {
      // a quick hand stirs it no harder than this, so it trails and rounds off but never flies away
      k *= Math.min(1, 620 / (Math.hypot(vx, vy) || 1));
      const r = (d.r * 1.5) / h;
      fluid.stroke([d.ax / w, 1 - d.ay / h], [d.bx / w, 1 - d.by / h], [vx * k, -vy * k], 0, r * r);
    },
    step(
      dt: number,
      drops: Drop[],
      flood: { at: [number, number]; reach: number },
      /** How hard it draws back in: 0 holds its shape, 0.3 pulls away fast. */
      pull: number,
      /** How far the page has gone by since the last frame, in pixels: the liquid goes with it. */
      shift = 0,
    ) {
      time += dt;
      const rested = dry > REST;
      dry = drops.length || flood.reach > 0 ? 0 : dry + dt;
      if (rested && dry) return;
      if (dry > REST) return this.clear();
      fluid.step(Math.min(dt, 0.022));
      const u = move.uniforms;
      u.tPhi!.value = phi.read.texture;
      u.tVel!.value = fluid.flow;
      u.uVelPx!.value.set(1 / fluid.cells[0], 1 / fluid.cells[1]);
      u.uDt!.value = Math.min(dt, 0.022);
      u.uTime!.value = time;
      u.uFlood!.value = flood.reach;
      u.uShift!.value = shift;
      u.uFloodAt!.value.set(...flood.at);
      const going = flood.reach < lastFlood - 1e-5;
      u.uDrain!.value = going || (flood.reach > 0 && flood.reach < 0.999) ? 0.16 : 0;
      lastFlood = flood.reach;
      for (let i = 0; i < DROPS; i++) {
        const d = drops[i];
        u.uDropR!.value[i] = d?.r ?? 0;
        if (d) u.uDrop!.value[i].set(d.ax, d.ay, d.bx, d.by);
      }
      screen.render(renderer, move, phi.write);
      phi.swap();
      uCell.value.set(1 / phi.read.width, 1 / phi.read.height);
      tension.uniforms.uPull!.value = pull;
      for (let i = 0; i < STEPS; i++) {
        tension.uniforms.tPhi!.value = phi.read.texture;
        screen.render(renderer, tension, phi.write);
        phi.swap();
      }
      // how thick it stands: the field, softened
      const b = blur.uniforms;
      b.tPhi!.value = phi.read.texture;
      b.uDir!.value.set(1.35 / soft.read.width, 0);
      screen.render(renderer, blur, soft.write);
      soft.swap();
      b.tPhi!.value = soft.read.texture;
      b.uDir!.value.set(0, 1.35 / soft.read.height);
      screen.render(renderer, blur, soft.write);
      soft.swap();
      renderer.setRenderTarget(null);
    },
    /** Take all of it away at once. */
    clear() {
      for (const t of [phi.read, phi.write, soft.read, soft.write]) {
        renderer.setRenderTarget(t);
        renderer.setClearColor(0, 1);
        renderer.clear();
      }
      renderer.setRenderTarget(null);
      lastFlood = 0;
    },
    get field() {
      return phi.read.texture;
    },
    get body() {
      return soft.read.texture;
    },
    dispose() {
      fluid.dispose();
      phi.dispose();
      soft.dispose();
      [move, tension, blur].forEach((m) => m.dispose());
      screen.dispose();
    },
  };
}

/**
 * Two pictures of the same place, and the liquid between them. Through it you see the under one, bent
 * by its thickness, clear as water; it throws a shadow on the top one.
 */
export const LIQUID_MIX = /* glsl */ `
#ifndef BEND
#define BEND 150. // how far it bends what is under it, in pixels
#endif
uniform sampler2D tTop, tUnder, tPhi, tBody; uniform vec2 uSize; uniform float uTime, uSheen, uPlain;
varying vec2 vUv;
${NOISE_GLSL}
void main() {
  vec3 top = texture2D(tTop, vUv).rgb;
  if (uPlain >= 0.) { gl_FragColor = vec4(mix(top, texture2D(tUnder, vUv).rgb, uPlain), 1.); return; }
  float p = texture2D(tPhi, vUv).r;
  vec2 e = 3. / uSize;
  float b = texture2D(tBody, vUv).r;
  vec2 g = vec2(texture2D(tBody, vUv + vec2(e.x, 0.)).r - texture2D(tBody, vUv - vec2(e.x, 0.)).r, texture2D(tBody, vUv + vec2(0., e.y)).r - texture2D(tBody, vUv - vec2(0., e.y)).r);
  float aa = max(fwidth(p) * .75, .02);
  float k = smoothstep(.5 - aa, .5 + aa, p);
  // a bead: steep at its edge, flat on top
  vec3 n = normalize(vec3(-g * 7.5, .34));
  float rim = pow(1. - n.z, 2.2);
  vec2 o = g * BEND / uSize;
  // clear, like water: it bends what is under it and gives it no colour of its own
  vec3 under = texture2D(tUnder, vUv + o).rgb;
  vec3 L = normalize(vec3(-.45, .75, .5)), L2 = normalize(vec3(.7, -.35, .55));
  float s1 = pow(max(dot(reflect(vec3(0., 0., -1.), n), L), 0.), 34.);
  float s2 = pow(max(dot(reflect(vec3(0., 0., -1.), n), L2), 0.), 16.);
  under = under * (1. - rim * .45) + vec3(.62, .72, .82) * rim * .3 * uSheen + vec3(.9, .96, 1.) * s1 * 1.1 + vec3(.35, .6, 1.) * s2 * .3 * uSheen;
  // what it does to the sheet it lies on: a soft shadow away from the light, a bright line where light gathers
  float sh = texture2D(tBody, vUv + vec2(-14., 20.) / uSize).r;
  top *= 1. - .3 * smoothstep(.02, .75, sh);
  top += vec3(.05) * smoothstep(.25, .48, b) * (1. - k);
  gl_FragColor = vec4(mix(top, under, k) + (hash12(gl_FragCoord.xy + fract(uTime) * 61.) - .5) / 140., 1.);
}`;
