import * as THREE from "three";
import { createLiquid, type Drop } from "./liquid";
import { createPass, live, NOISE_GLSL, pass } from "./live";

/*
 * A drop of water on a picture, held by the pointer. It is a lens: what is under it is drawn larger,
 * from a bigger copy, so small print in a screenshot can be read where it stands. Everything outside
 * the drop is left clear for the page's own picture to show.
 */

export type LensHandle = { destroy: () => void };

const FRAG = /* glsl */ `
uniform sampler2D tPic, tPhi, tBody; uniform vec2 uSize, uEye; uniform float uZoom, uTime;
varying vec2 vUv;
${NOISE_GLSL}
void main() {
  float p = texture2D(tPhi, vUv).r, b = texture2D(tBody, vUv).r;
  vec2 e = 3. / uSize;
  vec2 g = vec2(texture2D(tBody, vUv + vec2(e.x, 0.)).r - texture2D(tBody, vUv - vec2(e.x, 0.)).r, texture2D(tBody, vUv + vec2(0., e.y)).r - texture2D(tBody, vUv - vec2(0., e.y)).r);
  float aa = max(fwidth(p) * .75, .02);
  float k = smoothstep(.5 - aa, .5 + aa, p);
  vec3 n = normalize(vec3(-g * 7.5, .34));
  float rim = pow(1. - n.z, 2.2);
  // larger about the eye of the drop, and bent only where it curves down to its edge
  vec2 at = uEye + (vUv - uEye) / uZoom + g * 26. / uSize;
  vec3 c = texture2D(tPic, clamp(at, .001, .999)).rgb;
  float s1 = pow(max(dot(reflect(vec3(0., 0., -1.), n), normalize(vec3(-.45, .75, .5))), 0.), 34.);
  float s2 = pow(max(dot(reflect(vec3(0., 0., -1.), n), normalize(vec3(.7, -.35, .55))), 0.), 16.);
  c = c * (1. - rim * .5) + vec3(.62, .72, .82) * rim * .22 + vec3(.9, .96, 1.) * s1 * .9 + vec3(.35, .6, 1.) * s2 * .2;
  float shade = .42 * smoothstep(.02, .75, texture2D(tBody, vUv + vec2(-12., 18.) / uSize).r) * (1. - k);
  gl_FragColor = vec4(c * k, k + shade);
}`;

export async function mountLens(o: {
  canvas: HTMLCanvasElement;
  src: string;
}): Promise<LensHandle> {
  const { canvas } = o;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: true });
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
  renderer.autoClear = false;
  const pic = await new THREE.TextureLoader().loadAsync(o.src);
  pic.colorSpace = THREE.NoColorSpace;
  pic.anisotropy = 4;
  const wide = (pic.image as HTMLImageElement).naturalWidth;
  const liquid = createLiquid(renderer, { rows: 300, steps: 4 });
  const screen = createPass();
  const u = {
    tPic: { value: pic },
    tPhi: { value: null as THREE.Texture | null },
    tBody: { value: null as THREE.Texture | null },
    uSize: { value: new THREE.Vector2(1, 1) },
    uEye: { value: new THREE.Vector2() },
    uZoom: { value: 1.8 },
    uTime: { value: 0 },
  };
  const mix = pass(FRAG, u, { transparent: true, premultipliedAlpha: true });
  let head: { x: number; y: number } | null = null;
  const tail = { x: 0, y: 0 };
  let size = 0;

  const loop = live(renderer, canvas, {
    maxRatio: 2,
    ease: 30,
    resize(w, h) {
      liquid.resize(w, h);
      u.uSize.value.set(w, h);
      // no larger than the picture has detail for
      u.uZoom.value = Math.min(2.4, Math.max(1.6, (wide / w) * 0.95));
    },
    frame({ dt, t, w, h, p }) {
      const inside = p.on > 0.02 && p.rx > 0 && p.ry > 0 && p.rx < w && p.ry < h;
      const R = Math.min(150, Math.max(74, Math.min(w, h) * 0.3));
      if (!head) {
        head = { x: p.x, y: p.y };
        Object.assign(tail, head);
      }
      const was = { ...head };
      if (inside) {
        const k = 1 - Math.exp(-dt * 26);
        head.x += (p.x - head.x) * k;
        head.y += (p.y - head.y) * k;
      }
      size += ((inside ? 1 : 0) - size) * (1 - Math.exp(-dt * (inside ? 9 : 14)));
      const drops: Drop[] = [];
      if (size > 0.04) {
        const a = { ax: was.x, ay: was.y, bx: head.x, by: head.y, r: R * size };
        const old = { ...tail };
        const e = 1 - Math.exp(-dt * 9);
        tail.x += (head.x - tail.x) * e;
        tail.y += (head.y - tail.y) * e;
        drops.push(a, { ax: old.x, ay: old.y, bx: tail.x, by: tail.y, r: R * 0.5 * size });
        const vx = (head.x - was.x) / dt;
        const vy = (head.y - was.y) / dt;
        const most = Math.min(1, 1200 / (Math.hypot(vx, vy) || 1));
        liquid.push(a, vx * most, vy * most, 0.006);
      }
      liquid.step(dt, drops, { at: [0, 0], reach: 0 }, 0.48);
      u.uEye.value.set(head.x / w, 1 - head.y / h);
      u.tPhi.value = liquid.field;
      u.tBody.value = liquid.body;
      u.uTime.value = t;
      renderer.setRenderTarget(null);
      renderer.setClearColor(0, 0);
      renderer.clear();
      screen.render(renderer, mix, null);
    },
  });
  await loop.first;
  return {
    destroy() {
      loop.stop();
      liquid.dispose();
      mix.dispose();
      screen.dispose();
      pic.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
    },
  };
}
