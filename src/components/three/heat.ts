import * as THREE from "three";
import { compile, createPass, createSheet, NOISE_GLSL, pass } from "./live";
import { ART, type createTrident, type TridentMaps } from "./trident-live";

/*
 * What lies under the storm: heat. The same trident in black steel, on ground that falls away from it
 * in layers of cut paper, brightest where it stands. Nothing here is a second picture of the trident;
 * it is the owner's artwork with its colour drained and the ground's own light on its edges.
 */

const BLACK = /* glsl */ `
uniform sampler2D tArt, tForm, tCharge;
uniform vec3 uKeyDir, uCam, uPos, uPosCol;
uniform vec2 uCut;
uniform float uTime, uRun, uAlpha, uUnit;
varying vec2 vUv;
varying vec3 vP, vT, vB, vN;
${NOISE_GLSL}
void main() {
  vec4 c = texture2D(tArt, vUv);
  float a = c.a * uAlpha * (1. - smoothstep(uCut.x, uCut.y, 1. - vUv.y));
  if (a < .01) discard;
  vec3 l = texture2D(tCharge, vUv).rgb;
  float hot = smoothstep(.74, .97, (c.g + c.b) * .5) * smoothstep(.0, .14, c.b - c.r + .05) * smoothstep(.02, .3, textureLod(tCharge, vUv, 1.).r);
  // drained: the red of the picture is the one part its lightning never lit
  vec3 lin = pow(c.rgb, vec3(2.2));
  float near = textureLod(tCharge, vUv, 2.5).r;
  float g = lin.r * (1. - .82 * smoothstep(.04, .5, near)) * .8;
  float round_ = pow(textureLod(tArt, vUv, 4.).r, 2.2);
  float worked = clamp(.5 + (sqrt(g) - sqrt(round_)) * 2.6, 0., 1.);

  vec3 f = texture2D(tForm, vUv).rgb;
  vec2 nn = (f.rg - .5) * 2.;
  vec3 tn = normalize(vec3(nn.x, -nn.y, .75));
  vec3 N = normalize(vT * tn.x + vB * tn.y + vN * tn.z);
  vec3 V = normalize(uCam - vP);
  float fr = pow(1. - max(dot(N, V), 0.), 3.);

  float key = max(dot(N, normalize(vec3(-.5, .75, .55))), 0.);
  vec3 col = vec3(.0022, .0022, .0028) + vec3(.86, .93, 1.) * g * (.012 + .2 * key * key);
  // worn bright where it is touched
  col += vec3(.75, .8, .9) * pow(clamp((worked - .62) * 2.6, 0., 1.), 1.6) * (.004 + .10 * key * key) * (1. - .8 * smoothstep(.04, .5, near));
  // the ground throws its colour up on every edge that turns from the light
  col += vec3(1., .2, .03) * (smoothstep(.2, .95, abs(N.x)) * .05 + fr * .10) * (.15 + worked);
  vec3 L = (uPos - vP) / uUnit;
  float d2 = dot(L, L);
  L *= inversesqrt(d2);
  col += uPosCol.b * vec3(1., .9, .8) / (1. + d2 * 6.) * (max(dot(N, L), 0.) * g * .16 + pow(max(dot(N, normalize(L + V)), 0.), 26.) * .035 * worked * worked);

  // black stays black: only what catches the light comes up out of it
  float lum = dot(col, vec3(.3, .5, .2));
  col *= smoothstep(-.006, .06, lum);
  // its lightning, white hot
  float n = vnoise(vec2(l.g * 34., uTime * 7.));
  float wave = pow(.5 + .5 * sin(l.g * 40. - uTime * 6.5 + n * 4.), 6.);
  float lead = exp(-pow((l.g - uRun) * 11., 2.)) * step(uRun, 1.25);
  float heart = smoothstep(.55, 1., (c.g + c.b) * .5);
  vec3 vein = mix(vec3(1., .42, .12), vec3(1., .97, .88), clamp(heart * .8 + wave * .25 + lead, 0., 1.));
  col = mix(col, vein * (.95 + .3 * wave + lead), hot);
  float glow = textureLod(tCharge, vUv, 3.).r * .6 + textureLod(tCharge, vUv, 5.).r * .6;
  col += vec3(.5, .07, .01) * glow * (.025 + wave * .04 + lead * .4) * (1. - hot);
  gl_FragColor = vec4(pow(clamp(col, 0., 1.), vec3(1. / 2.2)) * a, a);
}`;

/** How much ground round the trident is worked out, in trident widths. */
export const FIELD = 7;

/** How far the ground has fallen at each place: the distance from the trident, made uneven. Worked out once. */
const FALL = /* glsl */ `
uniform sampler2D tFar; uniform float uRough; varying vec2 vUv;
${NOISE_GLSL}
float away(vec2 q) {
  float d = texture2D(tFar, vec2((q.x + 1.6) / 3.2, (q.y + 2.) / 3.2)).r;
  return d + length(max(abs(q - vec2(0., -.4)) - 1.56, 0.)) * .8;
}
void main() {
  vec2 q = (vUv - .5) * ${FIELD}. + vec2(0., -.4);
  float d = away(q);
  vec2 bend = vec2(fbm(q * 1.3 + 9.), fbm(q * 1.3 + 31.)) - .47;
  d = mix(d, away(q + bend * .9 * uRough), smoothstep(.04, .5, d));
  gl_FragColor = vec4(d + (fbm(q * 1.7 + 4.) - .46) * .62 * uRough * smoothstep(-.12, .7, d), 0., 0., 1.);
}`;

const GROUND = /* glsl */ `
uniform sampler2D tFall; uniform vec2 uSize; uniform vec4 uAt; uniform float uDeep, uCalm;
varying vec2 vUv;
${NOISE_GLSL}
vec3 ramp(float i) {
  vec3 c = mix(vec3(1., .36, .07), vec3(1., .27, .06), smoothstep(0., 1., i));
  c = mix(c, vec3(1., .215, .065), smoothstep(1., 4., i));
  c = mix(c, vec3(.965, .2, .08), smoothstep(4., 11., i));
  return mix(c, vec3(.30, .012, .045), uDeep * smoothstep(2., 11., i));
}
float high(vec2 px) {
  vec2 q = vec2(px.x - uAt.x, uAt.y - px.y) / uAt.z;
  float s = sin(-uAt.w), k = cos(-uAt.w);
  q = vec2(k * q.x - s * q.y, s * q.x + k * q.y);
  float d = max(texture2D(tFall, (q - vec2(0., -.4)) / ${FIELD}. + .5).r, 0.);
  // the layers get wider the further out they lie, so there is quiet ground to write on
  return log(1. + d * uCalm) / uCalm * 20.;
}
void main() {
  vec2 px = vec2(vUv.x, 1. - vUv.y) * uSize;
  float v = high(px), i = floor(v), f = v - i;
  // pixels to the edge of the layer above, and to the edge of this one
  vec2 e = vec2(high(px + vec2(2., 0.)) - high(px - vec2(2., 0.)), high(px + vec2(0., 2.)) - high(px - vec2(0., 2.))) / 4.;
  float slope = max(length(e), 1e-4), above = f / slope, below = (1. - f) / slope;
  float lee = .5 + .5 * dot(e / slope, normalize(vec2(.55, .83)));
  vec3 c = ramp(i);
  // each layer lies on the next: a shadow on the side away from the light, a lit lip on the other
  float quiet = 1. / (1. + uCalm * .12 * max(i - 2., 0.));
  c *= 1. - step(.5, i) * lee * quiet * (.34 * exp(-above / 5.) + .2 * exp(-above / 22.));
  c += vec3(.16, .13, .07) * (1. - lee) * exp(-below / 1.6) * quiet;
  c = mix(ramp(i - 1.), c, mix(1., smoothstep(-.1, .9, above), step(.5, i)));
  // the grain of the sheet
  c *= .985 + .03 * hash12(floor(px * 1.4)) + .02 * (vnoise(px * vec2(.9, .06)) - .5);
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

export function createHeat(
  renderer: THREE.WebGLRenderer,
  metal: ReturnType<typeof createTrident>,
  maps: TridentMaps,
  /** Whether there is writing on it: the ground stays light then, and calmer the further out. */
  written: boolean,
  /** Ground of another make, that moves: it is given how far everything has fallen, uSize and uAt. */
  own?: (fall: THREE.Texture) => THREE.ShaderMaterial,
) {
  const far = farMap(maps.outline);
  const screen = createPass();
  const black = metal.dress(BLACK);
  black.matrixAutoUpdate = false;
  const solid = new THREE.Scene().add(black);
  const fallen = new THREE.WebGLRenderTarget(1024, 1024, {
    type: THREE.HalfFloatType,
    depthBuffer: false,
  });
  const fall = pass(FALL, { tFar: { value: far }, uRough: { value: own ? 0.16 : 1 } });
  const ground =
    own?.(fallen.texture) ??
    pass(GROUND, {
      tFall: { value: fallen.texture },
      uSize: { value: new THREE.Vector2(1, 1) },
      uAt: { value: new THREE.Vector4(0, 0, 1, 0) },
      uDeep: { value: written ? 0 : 1 },
      uCalm: { value: written ? 2.6 : 0.01 },
    });
  const target = new THREE.WebGLRenderTarget(1, 1, { samples: 4 });
  // the ground is the dear part, and it only changes when the trident is stood somewhere else: once it
  // has stayed put for a frame it is kept, and laid down as it is
  const kept = new THREE.WebGLRenderTarget(1, 1, { depthBuffer: false });
  const lay = pass(
    /* glsl */ `
    uniform sampler2D tKept; varying vec2 vUv;
    void main() { gl_FragColor = vec4(texture2D(tKept, vUv).rgb, 1.); }`,
    { tKept: { value: kept.texture } },
  );
  const fresh = createSheet(ground, -10);
  const laid = createSheet(lay, -10);
  solid.add(fresh, laid);
  const last = new THREE.Vector4(Infinity);
  let have = false;
  return {
    texture: target.texture,
    /** What stands on the ground: more can be put there, in pixels from the middle of the screen. */
    scene: solid,
    async ready(camera: THREE.Camera) {
      await Promise.all([screen.ready(renderer, fall), compile(renderer, solid, camera)]);
      screen.render(renderer, fall, fallen);
      fall.dispose();
      renderer.setRenderTarget(null);
    },
    resize(w: number, h: number, ratio: number) {
      target.setSize(Math.round(w * ratio), Math.round(h * ratio));
      kept.setSize(Math.round(w * ratio), Math.round(h * ratio));
      have = false;
      ground.uniforms.uSize!.value.set(w, h);
    },
    /** Its middle on the screen, its width and its lean: where the trident was last stood. */
    draw(camera: THREE.Camera, at: [number, number, number, number]) {
      const now = ground.uniforms.uAt!.value as THREE.Vector4;
      now.set(...at);
      const still = now.equals(last);
      last.copy(now);
      if (!still || own) have = false;
      else if (!have) {
        screen.render(renderer, ground, kept);
        have = true;
      }
      fresh.visible = !have;
      laid.visible = have;
      black.matrix.copy(metal.group.matrixWorld);
      black.matrixWorldNeedsUpdate = true;
      renderer.setRenderTarget(target);
      renderer.clear();
      renderer.render(solid, camera);
      renderer.setRenderTarget(null);
    },
    dispose() {
      far.dispose();
      fallen.dispose();
      fall.dispose();
      ground.dispose();
      target.dispose();
      kept.dispose();
      lay.dispose();
      fresh.geometry.dispose();
      laid.geometry.dispose();
      screen.dispose();
    },
  };
}
