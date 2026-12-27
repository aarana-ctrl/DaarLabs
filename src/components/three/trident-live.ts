import * as THREE from "three";
import { NOISE_GLSL } from "./live";

/*
 * The owner's trident, live. What you see is their artwork itself, enlarged: its colour is never
 * repainted. The scene only gives it depth, turns it, moves a light over its carving and runs the
 * current through the lightning already drawn on it.
 *
 * Files in public/trident/: art-{560,1120,2240,3360} (the picture, cut out), form (which way the metal
 * faces, how far it stands out) and charge (where the lightning is, how far along, sparks outside).
 * The last ninth of the picture is the end of the shaft, the boss and the point: a page can stand it on
 * a shorter shaft (uLong) and it still ends in them.
 */

/** Places are measured on a grid where the trident is this wide. */
const GRID = 1152;
/** Places on the picture, on that grid, from the top left. */
export const AT = {
  tip: [568, 54],
  left: [260, 222],
  right: [876, 208],
  junction: [552, 905],
  drum: [908, 1440],
  drumBack: [180, 1420],
} as const;
export type Place = keyof typeof AT;
/** The origin sits on the shaft's axis at the junction, so turning turns the head in place. */
const OX = 568;
const OY = 905;
/** The picture's box round that origin, in trident widths. The still in site.css uses the same. */
export const ART = { left: -0.5764, top: 0.8064, w: 1.16667, h: 2.3375 };
export const placeOf = (k: Place, out = new THREE.Vector3()) =>
  out.set((AT[k][0] - OX) / GRID, (OY - AT[k][1]) / GRID, 0);

/** The share of the picture above the end of the shaft. The still in site.css uses the same. */
const FOOT = 0.889;
/** Where to read the picture, for a shaft uLong of its whole length: the end moves up to close the gap. */
export const LONG_GLSL = /* glsl */ `
uniform float uLong;
vec2 along(vec2 uv, out float keep) {
  float v = 1. - uv.y, end = uLong - ${(1 - FOOT).toFixed(3)};
  keep = step(v, uLong);
  // the tassel beside the shaft hangs no lower than the end does
  if (v > end) v += 1. - uLong;
  else keep *= 1. - smoothstep(end - .07, end - .02, v) * step(.548, uv.x) * step(uv.x, .625) * step(.625, v) * step(uLong, .9);
  return vec2(uv.x, 1. - v);
}`;
/**
 * The picture, read a little finer than the screen asks for. Left to itself the card blends in a picture
 * of half the size, and that is where the edge of the carving goes.
 */
export const ART_GLSL = /* glsl */ `
vec4 artAt(vec2 q) { return textureGrad(tArt, q, dFdx(vUv) * .6, dFdy(vUv) * .6); }`;

export type TridentMaps = {
  /** The small picture of it, for reading its shape. */
  outline: CanvasImageSource;
  art: { value: THREE.Texture };
  form: THREE.Texture;
  charge: THREE.Texture;
  /** Fetch the sharpest picture this many screen pixels can show, and swap it in when it's ready. */
  sharpen: (pixels: number) => void;
  dispose: () => void;
};

const artUrl = (w: number) => `/trident/art-${w}.webp`;

/** Starts on the small picture the page has already shown, so the scene never waits for the big one. */
export async function loadTrident(renderer: THREE.WebGLRenderer): Promise<TridentMaps> {
  const loader = new THREE.TextureLoader();
  let gone = false;
  const dress = (t: THREE.Texture) => {
    t.colorSpace = THREE.NoColorSpace;
    t.generateMipmaps = true;
    t.minFilter = THREE.LinearMipmapLinearFilter;
    t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    if (!gone) renderer.initTexture(t);
    return t;
  };
  const get = async (url: string) => {
    const t = await loader.loadAsync(url);
    await (t.image as HTMLImageElement).decode?.().catch(() => undefined);
    return dress(t);
  };
  /**
   * A big one, unpacked off the main thread and handed over a strip at a time, one to a frame: all at
   * once it holds the page up for a tenth of a second.
   */
  const getBig = async (url: string) => {
    try {
      const as = { premultiplyAlpha: "none", colorSpaceConversion: "none" } as const;
      const blob = await (await fetch(url)).blob();
      const whole = await createImageBitmap(blob, { ...as, imageOrientation: "flipY" });
      const { width, height } = whole;
      const t = new THREE.DataTexture(null, width, height);
      t.source.dataReady = false;
      t.needsUpdate = true;
      dress(t);
      const gl = renderer.getContext();
      const { __webglTexture: name } = renderer.properties.get(t) as {
        __webglTexture?: WebGLTexture;
      };
      const TALL = 512;
      for (let y = 0; y < height && !gone; y += TALL) {
        const tall = Math.min(TALL, height - y);
        const strip = await createImageBitmap(whole, 0, y, width, tall, as);
        await new Promise(requestAnimationFrame);
        if (gone) break;
        renderer.state.bindTexture(gl.TEXTURE_2D, name!);
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
        gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
        gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, y, gl.RGBA, gl.UNSIGNED_BYTE, strip);
        if (y + tall === height) gl.generateMipmap(gl.TEXTURE_2D);
        strip.close();
      }
      whole.close();
      return t;
    } catch {
      return get(url);
    }
  };
  const [first, form, charge] = await Promise.all([
    get(artUrl(560)),
    get("/trident/form.webp"),
    get("/trident/charge.webp"),
  ]);
  const art = { value: first };
  let have = 560;
  const line = (navigator as { connection?: { effectiveType?: string; saveData?: boolean } })
    .connection;
  const thin = line?.saveData || (line?.effectiveType && line.effectiveType !== "4g");
  return {
    art,
    outline: first.image as HTMLImageElement,
    form,
    charge,
    sharpen(pixels) {
      const room = !thin && renderer.capabilities.maxTextureSize >= 8192;
      const want = room && pixels > 1900 ? 3360 : room && pixels > 1000 ? 2240 : 1120;
      if (want <= have) return;
      have = want;
      getBig(artUrl(want)).then(
        (t) => {
          if (gone || t.image.width < art.value.image.width) return t.dispose();
          art.value.dispose();
          art.value = t;
        },
        () => undefined,
      );
    },
    dispose: () => {
      gone = true;
      [art.value, form, charge].forEach((t) => t.dispose());
    },
  };
}

const VERT = /* glsl */ `
uniform sampler2D tForm;
uniform float uDepth, uSide;
varying vec2 vUv;
varying vec3 vP, vT, vB, vN;
${LONG_GLSL}
void main() {
  vUv = uv;
  float keep;
  float h = textureLod(tForm, along(uv, keep), 1.).b;
  vec3 p = position;
  p.z += uSide * h * uDepth;
  vec4 w = modelMatrix * vec4(p, 1.);
  vP = w.xyz;
  mat3 m = mat3(modelMatrix);
  vT = normalize(m[0]); vB = normalize(m[1]); vN = normalize(m[2]) * uSide;
  gl_Position = projectionMatrix * viewMatrix * w;
}`;

const FRAG = /* glsl */ `
uniform sampler2D tArt, tForm, tCharge;
uniform vec3 uKeyDir, uKey, uRimL, uRimR, uPos, uPosCol, uCam;
uniform float uTime, uCharge, uRun, uFlash, uAlpha, uUnit;
varying vec2 vUv;
varying vec3 vP, vT, vB, vN;
${NOISE_GLSL}
${LONG_GLSL}
${ART_GLSL}
void main() {
  float keep;
  vec2 q = along(vUv, keep);
  keep *= uAlpha;
  vec4 c = artAt(q);
  vec3 l = textureLod(tCharge, q, 0.).rgb;
  float a = c.a * keep;
  // sparks that leap off the metal, on their own clock
  float jump = smoothstep(.45, .8, vnoise(vec2(l.g * 7. + floor(uTime * 9.) * 3.7, uTime * 2.)));
  vec3 spark = vec3(.3, .82, 1.) * smoothstep(.12, .6, l.b) * (1. - c.a) * (.25 + jump) * min(uCharge, 1.6) * keep;
  if (a + l.b < .01) discard;

  vec3 art = pow(c.rgb, vec3(2.2));
  // the lightning, read off the picture itself so its edge is as fine as the picture's
  float hot = smoothstep(.40, .78, (c.g + c.b) * .5) * smoothstep(.0, .14, c.b - c.r + .05) * smoothstep(.02, .3, textureLod(tCharge, q, 1.).r);

  vec3 f = textureLod(tForm, q, 0.).rgb;
  vec2 nn = (f.rg - .5) * 2.;
  vec3 tn = normalize(vec3(nn.x, -nn.y, .75));
  vec3 N = normalize(vT * tn.x + vB * tn.y + vN * tn.z);
  vec3 V = normalize(uCam - vP);
  float fr = pow(1. - max(dot(N, V), 0.), 3.);
  vec3 sheen = art * 1.6 + .018;

  // the picture brings its own light; the key only leans it as it turns
  vec3 Lk = normalize(uKeyDir);
  vec3 col = art * (.78 + uKey * max(dot(N, Lk), 0.) * .5);
  // the half ring behind catches the edges that face it
  col += (uRimL * smoothstep(.15, .9, -N.x) + uRimR * smoothstep(.15, .9, N.x)) * (.35 + .65 * smoothstep(-.5, .6, N.y)) * sheen * (.35 + fr * 2.2);
  // the light in the visitor's hand, close enough to rake the carving
  vec3 L = (uPos - vP) / uUnit;
  float d2 = dot(L, L);
  L *= inversesqrt(d2);
  vec3 H = normalize(L + V);
  col += uPosCol / (1. + d2 * 6.) * (max(dot(N, L), 0.) * art * 2.4 + pow(max(dot(N, H), 0.), 26.) * sheen * 2.2);

  // the current: never dark, with waves of it running out from the junction
  float n = vnoise(vec2(l.g * 34., uTime * 7.));
  float wave = pow(.5 + .5 * sin(l.g * 40. - uTime * 6.5 + n * 4.), 6.);
  float lead = exp(-pow((l.g - uRun) * 11., 2.)) * step(uRun, 1.25);
  float power = (.82 + .3 * wave + .14 * n) * (.7 + .3 * uCharge) + lead * 1.5;
  col = mix(col, art * power, hot);
  // and what it throws on the metal round it
  float glow = textureLod(tCharge, q, 3.).r * .7 + textureLod(tCharge, q, 5.).r;
  col += art * vec3(.5, 1.3, 1.6) * glow * (max(uCharge - .8, 0.) * 1.1 + wave * .22 + lead * 1.6) * (1. - hot);
  col += (sheen * 1.4) * uFlash * (.35 + max(N.y, 0.) + fr);

  // the picture passes through untouched; only what is brighter than white is eased back
  vec3 o = pow(max(col, 0.), vec3(1. / 2.2));
  o = mix(o, 1. - .14 * exp(-(o - .86) / .14), step(.86, o));
  gl_FragColor = vec4(o * a + spark, a);
}`;

export function createTrident(maps: TridentMaps, opts: { depth?: number } = {}) {
  const geo = new THREE.PlaneGeometry(ART.w, ART.h, 170, 340);
  geo.translate(ART.left + ART.w / 2, ART.top - ART.h / 2, 0);
  const uniforms = {
    tArt: maps.art,
    tForm: { value: maps.form },
    tCharge: { value: maps.charge },
    uDepth: { value: opts.depth ?? 0.07 },
    uKeyDir: { value: new THREE.Vector3(-0.35, 0.75, 0.7) },
    uKey: { value: new THREE.Vector3(1, 1, 1) },
    uRimL: { value: new THREE.Vector3() },
    uRimR: { value: new THREE.Vector3() },
    uPos: { value: new THREE.Vector3(0, 0, 1) },
    uPosCol: { value: new THREE.Vector3() },
    uCam: { value: new THREE.Vector3() },
    uTime: { value: 0 },
    /** How hard the current runs: 1 at rest. */
    uCharge: { value: 1 },
    /** Where the head of a fresh charge is, from 0 at the junction to 1 at the tips; past 1.25, none. */
    uRun: { value: 2 },
    uFlash: { value: 0 },
    uAlpha: { value: 1 },
    /** How many world units make one trident width: lights fall off in tridents, not in pixels. */
    uUnit: { value: 1 },
    /** How long it is, shaft and all, against the whole picture: 0.72 is the head, the drum and its end. */
    uLong: { value: 1 },
  };
  const mats: THREE.ShaderMaterial[] = [];
  /** The same trident, in the same place and light, finished another way. */
  const dress = (fragmentShader: string, extra: Record<string, THREE.IUniform> = {}) => {
    const group = new THREE.Group();
    [-1, 1].forEach((side, i) => {
      const m = new THREE.ShaderMaterial({
        vertexShader: VERT,
        fragmentShader,
        uniforms: { ...uniforms, ...extra, uSide: { value: side } },
        transparent: true,
        premultipliedAlpha: true,
        side: THREE.DoubleSide,
      });
      mats.push(m);
      const mesh = new THREE.Mesh(geo, m);
      mesh.renderOrder = i;
      mesh.frustumCulled = false;
      group.add(mesh);
    });
    return group;
  };
  const group = dress(FRAG);
  const v = new THREE.Vector3();
  return {
    group,
    uniforms,
    dress,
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

/** On a narrow screen the shaft stops short of the words. The styles use the same, --long. */
export const longFor = (narrow: boolean) => (narrow ? 0.76 : 1);

export const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
export const smooth = (x: number) => ((t) => t * t * (3 - 2 * t))(clamp01(x));
export const damp = (a: number, b: number, k: number, dt: number) =>
  a + (b - a) * (1 - Math.exp(-k * dt));
