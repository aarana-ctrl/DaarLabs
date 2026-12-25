import * as THREE from "three";
import { compile, createSheet, pass } from "./live";

/*
 * Lightning between two points, in page pixels. Each stroke is a jagged path whose shape re-forms
 * many times a second, drawn as soft capsules kept at their brightest where they overlap, so the
 * joints never show; then laid over the scene as light.
 */

const MAX = 3000;

const h = (n: number) => {
  const s = Math.sin(n * 127.1) * 43758.5453;
  return s - Math.floor(s);
};
const noise = (x: number, seed: number) => {
  const i = Math.floor(x);
  const f = x - i;
  const u = f * f * (3 - 2 * f);
  return (h(i + seed * 57.3) * (1 - u) + h(i + 1 + seed * 57.3) * u) * 2 - 1;
};

export type Stroke = {
  width?: number;
  power?: number;
  /** How far it strays, as a share of its length. */
  jag?: number;
  forks?: number;
  seed?: number;
  /** A line it turns back from, so it never crosses what stands above it. */
  roof?: number;
  /** How much of the way it has got, 0 to 1. */
  reach?: number;
};

export function createBolts() {
  const quad = new THREE.InstancedBufferGeometry();
  quad.setAttribute(
    "position",
    new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3),
  );
  quad.setIndex([0, 1, 2, 0, 2, 3]);
  const seg = new Float32Array(MAX * 4);
  const pow = new Float32Array(MAX * 2);
  const aSeg = new THREE.InstancedBufferAttribute(seg, 4).setUsage(THREE.DynamicDrawUsage);
  const aPow = new THREE.InstancedBufferAttribute(pow, 2).setUsage(THREE.DynamicDrawUsage);
  quad.setAttribute("aSeg", aSeg);
  quad.setAttribute("aPow", aPow);
  const uSize = { value: new THREE.Vector2(1, 1) };
  const mat = new THREE.ShaderMaterial({
    uniforms: { uSize },
    vertexShader: /* glsl */ `
      attribute vec4 aSeg; attribute vec2 aPow; uniform vec2 uSize;
      varying vec2 vQ; varying float vL; varying vec2 vPow;
      void main() {
        vec2 d = aSeg.zw - aSeg.xy; float l = max(length(d), .001); d /= l; vec2 n = vec2(-d.y, d.x);
        float r = 10. + aPow.x * 26.;
        vec2 q = vec2(position.x * (l * .5 + r) + l * .5, position.y * r);
        vec2 p = aSeg.xy + d * q.x + n * q.y;
        vQ = q; vL = l; vPow = aPow;
        gl_Position = vec4(p.x / uSize.x * 2. - 1., 1. - p.y / uSize.y * 2., 0., 1.);
      }`,
    fragmentShader: /* glsl */ `
      varying vec2 vQ; varying float vL; varying vec2 vPow;
      void main() {
        float d = length(vec2(vQ.x - clamp(vQ.x, 0., vL), vQ.y));
        float r = 10. + vPow.x * 26.;
        float edge = 1. - smoothstep(r * .5, r, d);
        float core = 1. - smoothstep(vPow.x * .35, vPow.x * .35 + 1.1, d);
        float glow = vPow.x * .55 / (d + vPow.x * .6 + .6);
        gl_FragColor = vec4(core * vPow.y, glow * edge * vPow.y, 0., 1.);
      }`,
    depthTest: false,
    depthWrite: false,
    transparent: true,
    side: THREE.DoubleSide,
    blending: THREE.CustomBlending,
    blendEquation: THREE.MaxEquation,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.OneFactor,
  });
  const mesh = new THREE.Mesh(quad, mat);
  mesh.frustumCulled = false;
  const scene = new THREE.Scene();
  scene.add(mesh);
  const cam = new THREE.Camera();
  const rt = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, depthBuffer: false });
  const over = pass(
    /* glsl */ `
    uniform sampler2D tBolts; uniform vec3 uTint; varying vec2 vUv;
    void main() {
      vec2 b = texture2D(tBolts, vUv).rg;
      vec3 c = vec3(1.) * b.r * .95 + uTint * (b.g * 1.25 + b.g * b.g * .9);
      gl_FragColor = vec4(c, 1.);
    }`,
    { tBolts: { value: rt.texture }, uTint: { value: new THREE.Vector3(0.25, 0.68, 1) } },
    { transparent: true, blending: THREE.AdditiveBlending },
  );
  /** What was struck, as light over everything in a scene. */
  const light = createSheet(over, 10);
  light.visible = false;
  let n = 0;

  const put = (x0: number, y0: number, x1: number, y1: number, w: number, p: number) => {
    if (n >= MAX || p < 0.01) return;
    seg.set([x0, y0, x1, y1], n * 4);
    pow.set([w, p], n * 2);
    n++;
  };

  function strike(
    ax: number,
    ay: number,
    bx: number,
    by: number,
    t: number,
    s: Stroke = {},
    level = 0,
  ) {
    const { width = 2.4, power = 1, jag = 0.1, forks = 3, seed = 1, reach = 1, roof } = s;
    const dx = bx - ax;
    const dy = by - ay;
    const len = Math.hypot(dx, dy);
    if (len < 3) return;
    const nx = -dy / len;
    const ny = dx / len;
    const steps = Math.max(5, Math.min(90, Math.round(len / 9)));
    // it holds a shape for a moment, then jumps to another
    const beat = Math.floor(t * 15 + seed * 3.7);
    const S = seed * 13 + beat;
    const amp = len * jag;
    let px = ax;
    let py = ay;
    const end = Math.ceil(steps * reach);
    for (let i = 1; i <= end; i++) {
      const u = i / steps;
      const env = Math.pow(Math.sin(Math.PI * Math.min(1, u)), 0.6);
      const o =
        noise(u * 3.1 + t * 1.4, seed) * 0.75 +
        noise(u * 9 * (len / 300 + 0.4), S) * 0.42 +
        noise(u * 27 * (len / 300 + 0.4), S + 9) * 0.2;
      const x = ax + dx * u + nx * o * amp * env;
      let y = ay + dy * u + ny * o * amp * env;
      if (roof !== undefined && y < roof) y = roof + (roof - y) * 0.4;
      put(px, py, x, y, width * (1 - u * 0.25), power * (0.8 + 0.2 * h(S + i)));
      px = x;
      py = y;
      if (
        level < 2 &&
        forks > 0 &&
        i > 1 &&
        i < steps - 1 &&
        h(S * 1.7 + i * 3.1) < forks / steps
      ) {
        const side = h(S + i * 7) > 0.5 ? 1 : -1;
        const a = Math.atan2(dy, dx) + side * (0.35 + h(S + i) * 0.7);
        const l = Math.min(150, len * (0.14 + 0.22 * h(S + i * 5)));
        strike(
          x,
          y,
          x + Math.cos(a) * l,
          y + Math.sin(a) * l,
          t,
          {
            width: width * 0.5,
            power: power * 0.55,
            jag: 0.16,
            forks: level === 0 ? 1.5 : 0,
            seed: seed + i,
            roof,
          },
          level + 1,
        );
      }
    }
    return { x: px, y: py };
  }

  return {
    strike,
    begin: () => {
      n = 0;
    },
    resize(w: number, h: number, ratio: number) {
      uSize.value.set(w, h);
      rt.setSize(Math.round(w * ratio), Math.round(h * ratio));
    },
    mesh: light,
    ready: (renderer: THREE.WebGLRenderer) => compile(renderer, scene, cam),
    /** Work out what was struck since begin(). Before the scene its light stands in is drawn. */
    draw(renderer: THREE.WebGLRenderer) {
      light.visible = n > 0;
      if (!n) return;
      quad.instanceCount = n;
      aSeg.needsUpdate = aPow.needsUpdate = true;
      renderer.setRenderTarget(rt);
      renderer.setClearColor(0, 1);
      renderer.clear();
      renderer.render(scene, cam);
    },
    dispose() {
      quad.dispose();
      mat.dispose();
      rt.dispose();
      over.dispose();
      light.geometry.dispose();
    },
  };
}
