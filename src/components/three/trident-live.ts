import * as THREE from "three";
import { NOISE_GLSL } from "./live";

/*
 * The owner's trident, live. Their artwork is split into metal, relief and lightning
 * (public/trident/): the metal is raised into a solid from its relief, lit in real time, and the
 * lightning runs along its own paths from the junction out.
 */

const TEX = { w: 1152, h: 4012 };
/** One unit wide; this tall. */
export const TRI_H = TEX.h / TEX.w;
/** Places on the picture, in texture pixels from the top left. */
export const AT = {
  tip: [568, 54],
  left: [260, 222],
  right: [876, 208],
  junction: [552, 905],
  collar: [568, 1160],
  drum: [908, 1440],
  drumBack: [180, 1420],
  waist: [512, 1430],
  low: [568, 1700],
  foot: [568, 4004],
} as const;
export type Place = keyof typeof AT;
/** The origin sits on the shaft's axis at the junction, so turning turns the head in place. */
const OX = 568;
const OY = 905;
export const placeOf = (k: Place, out = new THREE.Vector3()) =>
  out.set((AT[k][0] - OX) / TEX.w, (OY - AT[k][1]) / TEX.w, 0);

export type TridentMaps = {
  color: THREE.Texture;
  relief: THREE.Texture;
  light: THREE.Texture;
  dispose: () => void;
};

export async function loadTrident(renderer: THREE.WebGLRenderer): Promise<TridentMaps> {
  const loader = new THREE.TextureLoader();
  const [color, relief, light] = await Promise.all(
    ["color", "relief", "light"].map((n) => loader.loadAsync(`/trident/${n}.webp`)),
  );
  for (const t of [color!, relief!, light!]) {
    t.colorSpace = THREE.NoColorSpace;
    t.generateMipmaps = true;
    t.minFilter = THREE.LinearMipmapLinearFilter;
    t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    renderer.initTexture(t);
  }
  return {
    color: color!,
    relief: relief!,
    light: light!,
    dispose: () => [color, relief, light].forEach((t) => t!.dispose()),
  };
}

export const TRIDENT_VERT = /* glsl */ `
uniform sampler2D tRelief;
uniform float uDepth;
uniform float uSide;
varying vec2 vUv;
varying vec3 vP;
varying vec3 vT;
varying vec3 vB;
varying vec3 vN;
void main() {
  vUv = uv;
  float h = textureLod(tRelief, uv, 1.).b;
  vec3 p = position;
  p.z += uSide * h * uDepth;
  vec4 w = modelMatrix * vec4(p, 1.);
  vP = w.xyz;
  mat3 m = mat3(modelMatrix);
  vT = normalize(m[0]); vB = normalize(m[1]); vN = normalize(m[2]) * uSide;
  gl_Position = projectionMatrix * viewMatrix * w;
}`;

/** Shared by every page that shades the metal its own way. */
export const TRIDENT_LIGHT_GLSL = /* glsl */ `
${NOISE_GLSL}
vec3 aces(vec3 x) { return clamp((x * (2.51 * x + .03)) / (x * (2.43 * x + .59) + .14), 0., 1.); }
vec3 toOut(vec3 c) { return pow(aces(c), vec3(1. / 2.2)); }
// how bright the lightning is here: its own paths, with the current running along them
float current(vec3 l, float t, float run) {
  float n = vnoise(vec2(l.g * 34., t * 9.));
  float wave = pow(.5 + .5 * sin(l.g * 46. - t * 11. + n * 5.), 5.);
  float front = smoothstep(run + .02, run - .05, l.g);
  float lead = exp(-pow((l.g - run) * 26., 2.)) * step(run, 1.2);
  float flick = .72 + .28 * vnoise(vec2(t * 17., l.g * 6.));
  return l.r * front * flick * (.55 + 1.5 * wave + .35 * n) + l.r * lead * 3.;
}
`;

export const METAL_FRAG = /* glsl */ `
uniform sampler2D tColor, tRelief, tLight;
uniform vec3 uKeyDir, uKey, uRimL, uRimR, uAmb, uPos, uPosCol, uSpark;
uniform vec3 uCam;
uniform vec2 uCut;
uniform float uTime, uCharge, uRun, uFlash, uRough, uAlpha, uUnit;
varying vec2 vUv;
varying vec3 vP, vT, vB, vN;
${TRIDENT_LIGHT_GLSL}
float ggx(float nh, float a) { float a2 = a * a; float d = nh * nh * (a2 - 1.) + 1.; return a2 / (3.1416 * d * d); }
void main() {
  vec4 c = texture2D(tColor, vUv);
  c.a *= 1. - smoothstep(uCut.x, uCut.y, 1. - vUv.y);
  if (c.a < .02) discard;
  vec3 rel = texture2D(tRelief, vUv).rgb;
  vec2 nn = (rel.rg - .5) * 2.;
  vec3 tn = normalize(vec3(nn.x, -nn.y, .55));
  vec3 N = normalize(vT * tn.x + vB * tn.y + vN * tn.z);
  vec3 V = normalize(uCam - vP);
  vec3 alb = pow(c.rgb, vec3(2.2));
  float lum = dot(alb, vec3(.3, .6, .1));
  float bronze = smoothstep(-.01, .06, alb.r - alb.b);
  vec3 f0 = mix(alb * 1.4 + .03, vec3(.95, .64, .42) * (.25 + lum * 3.), bronze * .8);
  float a = clamp(uRough + (1. - bronze) * .16 - lum * .5, .12, .9);
  a *= a;
  float cav = clamp(.35 + rel.b * .75, 0., 1.);
  vec3 R = reflect(-V, N);
  // the room: a tall soft light on each side, one above
  float sl = smoothstep(.35, .95, -R.x) * smoothstep(-.9, .2, R.y + .6);
  float sr = smoothstep(.35, .95, R.x) * smoothstep(-.9, .2, R.y + .6);
  float st = smoothstep(.45, 1., R.y);
  float fr = pow(1. - max(dot(N, V), 0.), 4.);
  vec3 col = alb * uAmb * (.6 + .4 * N.y) * cav;
  col += (f0 + fr * .35) * (uRimL * sl + uRimR * sr + uAmb * st * .8) * cav;
  vec3 Lk = normalize(uKeyDir);
  vec3 Hk = normalize(Lk + V);
  col += uKey * max(dot(N, Lk), 0.) * (alb * 1.1 + f0 * min(ggx(max(dot(N, Hk), 0.), a), 8.) * .3) * cav;
  // the light that moves: the pointer, or an arc
  vec3 L = (uPos - vP) / uUnit;
  float d2 = dot(L, L);
  L *= inversesqrt(d2);
  vec3 H = normalize(L + V);
  col += uPosCol / (1. + d2 * 5.) * max(dot(N, L), 0.) * (alb * 1.6 + f0 * min(ggx(max(dot(N, H), 0.), a), 9.) * .5);
  // the lightning, and what it throws on the metal round it
  vec3 l = texture2D(tLight, vUv).rgb;
  float e = current(l, uTime, uRun) * uCharge;
  float front = smoothstep(uRun + .12, uRun - .06, textureLod(tLight, vUv, 4.).g);
  float near = textureLod(tLight, vUv, 3.5).r, far = textureLod(tLight, vUv, 5.5).r;
  float breathe = .8 + .2 * vnoise(vec2(uTime * 13., 3.));
  col += (alb * 5. + .035) * uSpark * (near * .8 + far * .9) * front * uCharge * breathe;
  // broad lit panels glow like glass; only the thin paths burn white
  float thin = clamp((l.r - near) * 2.2 + .15, 0., 1.);
  col += uSpark * e * mix(.42, 1.7, thin) + vec3(1.) * pow(clamp(e, 0., 3.), 2.) * .6 * thin;
  col += (alb * 2.2 + f0 * (fr + .15)) * uFlash;
  gl_FragColor = vec4(toOut(col), c.a * uAlpha);
  /*OUT*/
}`;

export function createTrident(
  maps: TridentMaps,
  opts: { depth?: number; frag?: string; uniforms?: Record<string, THREE.IUniform> } = {},
) {
  const geo = new THREE.PlaneGeometry(1, TRI_H, 150, 520);
  geo.translate(0.5 - OX / TEX.w, OY / TEX.w - TRI_H / 2, 0);
  const uniforms = {
    tColor: { value: maps.color },
    tRelief: { value: maps.relief },
    tLight: { value: maps.light },
    uDepth: { value: opts.depth ?? 0.075 },
    uKeyDir: { value: new THREE.Vector3(-0.5, 0.7, 0.8) },
    uKey: { value: new THREE.Vector3(1, 1, 1) },
    uRimL: { value: new THREE.Vector3(1, 1, 1) },
    uRimR: { value: new THREE.Vector3(1, 1, 1) },
    uAmb: { value: new THREE.Vector3(0.3, 0.3, 0.3) },
    uPos: { value: new THREE.Vector3(0, 0, 1) },
    uPosCol: { value: new THREE.Vector3(0, 0, 0) },
    uSpark: { value: new THREE.Vector3(0.22, 0.72, 1.0) },
    uCam: { value: new THREE.Vector3() },
    uTime: { value: 0 },
    uCharge: { value: 1 },
    uRun: { value: 2 },
    uFlash: { value: 0 },
    uRough: { value: 0.5 },
    uAlpha: { value: 1 },
    /** How many world units make one trident width: lights fall off in tridents, not in pixels. */
    uUnit: { value: 1 },
    /** Where the shaft fades out, as shares of its length: on a phone the words need its place. */
    uCut: { value: new THREE.Vector2(2, 3) },
    ...opts.uniforms,
  };
  const make = (side: 1 | -1) =>
    new THREE.ShaderMaterial({
      vertexShader: TRIDENT_VERT,
      fragmentShader: opts.frag ?? METAL_FRAG,
      uniforms: { ...uniforms, uSide: { value: side } },
      transparent: true,
      side: THREE.DoubleSide,
    });
  const group = new THREE.Group();
  const mats = [make(-1), make(1)];
  const meshes = mats.map((m, i) => {
    const mesh = new THREE.Mesh(geo, m);
    mesh.renderOrder = i;
    mesh.frustumCulled = false;
    group.add(mesh);
    return mesh;
  });
  const v = new THREE.Vector3();
  return {
    group,
    uniforms,
    front: meshes[1]!,
    /** A place on it, in the world, on its front face. */
    world: (k: Place, out = new THREE.Vector3()) => group.localToWorld(placeOf(k, out)),
    /** A place on it, on the screen, in CSS pixels. */
    screen(k: Place, camera: THREE.Camera, w: number, h: number) {
      group.localToWorld(placeOf(k, v)).project(camera);
      return { x: (v.x * 0.5 + 0.5) * w, y: (0.5 - v.y * 0.5) * h };
    },
    dispose() {
      geo.dispose();
      mats.forEach((m) => m.dispose());
    },
  };
}

/** A camera whose z = 0 plane is measured in CSS pixels: what is laid out in pixels lands on the page. */
export function pixelCamera(w: number, h: number, fov = 24) {
  const camera = new THREE.PerspectiveCamera(fov, w / h, 10, 20000);
  camera.position.z = h / 2 / Math.tan(THREE.MathUtils.degToRad(fov / 2));
  camera.updateMatrixWorld();
  return camera;
}
export function fitPixelCamera(camera: THREE.PerspectiveCamera, w: number, h: number) {
  camera.aspect = w / h;
  camera.position.set(0, 0, h / 2 / Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)));
  camera.near = camera.position.z * 0.1;
  camera.far = camera.position.z * 4;
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld();
}

/** On a narrow screen the shaft stops short of the words. */
export const cutFor = (narrow: boolean, cut: THREE.Vector2) =>
  narrow ? cut.set(0.43, 0.485) : cut.set(2, 3);

export const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
export const smooth = (x: number) => ((t) => t * t * (3 - 2 * t))(clamp01(x));
export const damp = (a: number, b: number, k: number, dt: number) =>
  a + (b - a) * (1 - Math.exp(-k * dt));
