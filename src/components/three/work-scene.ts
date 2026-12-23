import * as THREE from "three";
import { createBolts } from "./bolts";
import { drawCard, WIDE_H, type CardInk, type WorkCard } from "./cards";
import { createPass, live, NOISE_GLSL, pass } from "./live";
import {
  clamp01,
  ART,
  createTrident,
  cutFor,
  damp,
  fitPixelCamera,
  loadTrident,
  pixelCamera,
  smooth,
  type Place,
} from "./trident-live";
import { createZap } from "./zap";

/*
 * The work. The trident is a live conductor. Left alone, its lightning calls the products out one
 * after another. Point at one and it lands there and stays: that light shows you the product.
 */

const INK: CardInk = {
  ground: ["#0d1a22", "#05080a"],
  deep: ["#13242e", "#070c10"],
  title: "#a6e6ff",
  text: "#f2f6f8",
};

const ROOM = /* glsl */ `
uniform sampler2D tA, tB; uniform float uMix, uShow, uTime, uFlash, uGlow, uWas; uniform vec2 uHit, uAxis, uSize; uniform vec4 uBox, uBoxB;
varying vec2 vUv;
${NOISE_GLSL}
vec3 aces(vec3 x) { return clamp((x * (2.51 * x + .03)) / (x * (2.43 * x + .59) + .14), 0., 1.); }
float rbox(vec2 p, vec2 b, float r) { vec2 q = abs(p) - b + r; return length(max(q, 0.)) + min(max(q.x, q.y), 0.) - r; }
void main() {
  vec2 px = vec2(vUv.x, 1. - vUv.y) * uSize;
  float un = uSize.y;
  vec2 ax = uAxis;
  // near-black, with a breath of cold air behind the metal
  vec2 a = (px - ax) / un;
  float air = exp(-dot(a, a) * 7.) * (.35 + .8 * fbm(a * 3.4 + vec2(0., uTime * .07)));
  vec3 c = vec3(.0016, .002, .0026) + vec3(.008, .034, .052) * air * (uGlow + uFlash * 3.);
  c += vec3(.012, .05, .075) * exp(-length(px - uHit) / un * 7.) * (uShow + uFlash);
  vec3 lit = pow(aces(c), vec3(1. / 2.2));
  // the product: struck from the side the light comes from, then simply there
  for (int k = 0; k < 2; k++) {
    vec4 B = k == 0 ? uBoxB : uBox;
    vec2 half_ = B.zw * .5, m = px - (B.xy + half_);
    float d = rbox(m, half_, 14.);
    vec2 q = m / B.zw + .5;
    float from = B.x + half_.x > ax.x ? q.x : 1. - q.x;
    float n = fbm(vec2(q.y * 9., from * 3. + float(k) * 7.));
    float edge = from * .8 + n * .32;
    float on = k == 0 ? uWas * (1. - smoothstep(0., .5, uMix)) : smoothstep(edge - .02, edge + .06, uMix * 1.25) * uShow;
    float burn = k == 0 ? 0. : exp(-abs(uMix * 1.25 - edge) * 22.) * (1. - smoothstep(.85, 1., uMix));
    vec3 img = (k == 0 ? texture2D(tB, vec2(q.x, 1. - q.y)) : texture2D(tA, vec2(q.x, 1. - q.y))).rgb;
    img = pow(img, vec3(1. / 2.2));
    float hot = k == 0 ? 0. : exp(-uMix * 5.) * .8;
    img = img * (1. + hot) + vec3(.45, .85, 1.) * (burn * 1.1 + hot * .12);
    float cover = smoothstep(.7, -.7, d);
    lit += vec3(.05, .13, .17) * exp(-max(d, 0.) / 60.) * on * (1. - cover) * (.55 + hot * 2.);
    lit = mix(lit, img, cover * clamp(on + burn, 0., 1.));
  }
  lit += (hash12(gl_FragCoord.xy + fract(uTime) * 61.) - .5) / 110.;
  gl_FragColor = vec4(lit, 1.);
}`;

export type WorkHandle = {
  /** Strike a product's name; with its picture, or only the name. */
  aim: (i: number | null, picture?: boolean) => void;
  destroy: () => void;
};

export async function mountWork(o: {
  canvas: HTMLCanvasElement;
  names: () => HTMLElement[];
  cards: WorkCard[];
  font: string;
  /** Done once the page has finished arriving. */
  settled?: Promise<unknown>;
  reduced: boolean;
}): Promise<WorkHandle> {
  const { canvas, reduced } = o;
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    powerPreference: "high-performance",
  });
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
  renderer.autoClear = false;
  const maps = await loadTrident(renderer);
  const tri = createTrident(maps, { depth: 0.075 });
  const scene = new THREE.Scene();
  scene.add(tri.group);
  const camera = pixelCamera(1, 1);
  const bolts = createBolts();
  const screen = createPass();
  const blank = new THREE.DataTexture(new Uint8Array([4, 6, 8, 255]), 1, 1);
  blank.needsUpdate = true;
  const pics: (THREE.Texture | null)[] = o.cards.map(() => null);
  o.cards.forEach((c, i) =>
    drawCard(c, o.font, INK, WIDE_H).then(
      ({ tex }) => {
        pics[i] = tex;
        renderer.initTexture(tex);
      },
      () => undefined,
    ),
  );
  const ru = {
    tA: { value: blank as THREE.Texture },
    tB: { value: blank as THREE.Texture },
    uMix: { value: 1 },
    uShow: { value: 0 },
    uTime: { value: 0 },
    uFlash: { value: 0 },
    uSize: { value: new THREE.Vector2(1, 1) },
    uBox: { value: new THREE.Vector4(0, 0, 10, 10) },
    uBoxB: { value: new THREE.Vector4(0, 0, 10, 10) },
    uWas: { value: 0 },
    uGlow: { value: 1 },
    uHit: { value: new THREE.Vector2(0.5, 0.5) },
    uAxis: { value: new THREE.Vector2(0.5, 0.6) },
  };
  const room = pass(ROOM, ru);
  await Promise.all([
    renderer.compileAsync(scene, camera),
    screen.ready(renderer, room),
    o.settled,
  ]);
  const u = tri.uniforms;
  u.uKey.value.set(0.9, 1, 1.05);
  u.uRimL.value.set(0.5, 0.8, 1);
  u.uRimR.value.set(0.3, 0.55, 0.75);

  let cx = 0;
  let home = 0;
  let cy = 0;
  /** Where its head rests; on a phone it lifts to make room for the picture. */
  let low = 0;
  let unit = 1;
  let narrow = false;
  let target: number | null = null;
  let shown: number | null = null;
  let mix = 1;
  let show = 0;
  let flash = 0;
  let shake = 0;
  let pictured = true;
  let reach = 0;
  /** How far a fresh charge has run out along the lightning since the last strike. */
  let run = -0.2;
  const spot = new THREE.Vector3();

  const boxOf = (i: number) => {
    const el = o.names()[i]?.querySelector<HTMLElement>("[data-word]");
    if (!el) return null;
    const b = el.getBoundingClientRect();
    const c = canvas.getBoundingClientRect();
    const left = i < 3 || narrow;
    return {
      l: b.left - c.left,
      r: b.right - c.left,
      t: b.top - c.top,
      b: b.bottom - c.top,
      // the edge that faces the trident
      x: narrow ? b.right - c.left + 10 : left ? b.right - c.left + 12 : b.left - c.left - 12,
      y: b.top - c.top + b.height * 0.56,
      far: narrow ? b.left - c.left : left ? b.left - c.left : b.right - c.left,
    };
  };
  const aim = (i: number | null, picture = true) => {
    const same = i === target;
    pictured = picture;
    if (same) return;
    target = i;
    reach = 0;
    if (i !== null) {
      flash = Math.max(flash, 0.4);
      run = -0.05;
      if (!reduced) shake = Math.max(shake, 0.18);
    }
  };

  const zap = createZap(canvas.parentElement!, canvas, () => {
    run = -0.05;
    flash = Math.max(flash, reduced ? 0.15 : 0.6);
    if (!reduced) shake = Math.max(shake, 0.4);
  });

  const loop = live(renderer, canvas, {
    resize(w, h, ratio) {
      fitPixelCamera(camera, w, h);
      bolts.resize(w, h, ratio);
      ru.uSize.value.set(w, h);
      narrow = w <= 860;
      home = w / 2;
      cx = home;
      unit = narrow ? Math.min(w * 0.46, h * 0.21) : Math.min(h * 0.56, w * 0.36);
      cutFor(false, tri.uniforms.uCut.value);
      if (narrow) tri.uniforms.uCut.value.set(0.61, 0.69);
      maps.sharpen(unit * ART.w * ratio);
      low = narrow ? 88 + unit * 0.745 : 92 + unit * 0.75;
      cy = low;
    },
    frame({ dt, t, w, h, p }) {
      const tt = reduced ? 2.2 : t;
      const wake = reduced ? 1 : smooth((t + 0.6) / 0.9);
      reach = Math.min(1, reach + dt / 0.11);
      flash = damp(flash, 0, 4.2, dt);
      shake = damp(shake, 0, 6, dt);

      // the trident turns to face what it is pointing at
      const box = target === null ? null : boxOf(target);
      const lookX = box ? box.x : p.on > 0.2 ? p.x : cx + Math.sin(t * 0.5) * w * 0.16;
      const lookY = box ? box.y : p.on > 0.2 ? p.y : h * 0.4;
      const side = target === null || !pictured || narrow ? 0 : target < 3 ? -1 : 1;
      cx = damp(cx, home + side * w * 0.095, 5, dt);
      const lift = narrow && target !== null && pictured;
      cy = damp(cy, lift ? low - 40 : low, 6, dt);
      if (narrow) {
        const cut = tri.uniforms.uCut.value;
        cut.x = damp(cut.x, lift ? 0.35 : 0.61, 6, dt);
        cut.y = damp(cut.y, lift ? 0.41 : 0.69, 6, dt);
      }
      const g = tri.group;
      g.rotation.y = damp(g.rotation.y, clamp01((lookX - cx) / w + 0.5) * 0.9 - 0.45, 4.5, dt);
      g.rotation.x = damp(g.rotation.x, (clamp01(lookY / h) - 0.45) * 0.22, 4.5, dt);
      const sx = (Math.random() - 0.5) * shake * 16;
      const sy = (Math.random() - 0.5) * shake * 16;
      g.scale.setScalar(unit);
      g.position.set(cx - w / 2 + sx, h / 2 - cy + sy + (reduced ? 0 : Math.sin(t * 0.9) * 4), 0);
      g.updateMatrixWorld();

      // where the light is
      const tips = (["tip", "left", "right"] as Place[]).map((k) => tri.screen(k, camera, w, h));
      const near = (x: number, y: number) =>
        tips.reduce((a, b) =>
          Math.hypot(a.x - x, a.y - y) < Math.hypot(b.x - x, b.y - y) ? a : b,
        );
      bolts.begin();
      let lx = cx;
      let ly = cy;
      let power = 0;
      if (box && wake > 0.6) {
        const from = narrow ? tri.screen("junction", camera, w, h) : near(box.x, box.y);
        bolts.strike(from.x, from.y, box.x, box.y, tt, {
          width: 3.2,
          jag: 0.085,
          forks: 5,
          seed: 3 + target!,
          reach,
        });
        bolts.strike(from.x, from.y, box.x, box.y, tt, {
          width: 1.3,
          jag: 0.17,
          forks: 2,
          seed: 41 + target!,
          power: 0.55,
          reach,
        });
        if (reach >= 1) {
          const yb = box.b + 3;
          bolts.strike(box.x, box.y, box.x + (box.far - box.x) * 0.06, yb, tt, {
            width: 1.6,
            jag: 0.2,
            forks: 0,
            seed: 5,
          });
          bolts.strike(box.x + (box.far - box.x) * 0.06, yb, box.far, yb, tt, {
            width: 1.5,
            jag: 0.012,
            forks: 3,
            seed: 8,
          });
        }
        lx = box.x;
        ly = box.y;
        power = 1;
      } else if (p.on > 0.05 && wake > 0.6) {
        const from = near(p.x, p.y);
        const d = Math.hypot(from.x - p.x, from.y - p.y);
        const pw = p.on * 0.75;
        const thin = 1 - 0.45 * clamp01(d / (w * 0.6));
        bolts.strike(from.x, from.y, p.x, p.y, tt, {
          width: 2.5 * thin,
          jag: 0.09,
          forks: 4,
          seed: 1,
          power: pw,
        });
        bolts.strike(from.x, from.y, p.x, p.y, tt, {
          width: 1.1,
          jag: 0.19,
          forks: 2,
          seed: 17,
          power: pw * 0.5,
        });
        lx = p.x;
        ly = p.y;
        power = p.on;
      }
      power = Math.max(power, zap.draw(bolts, tips, tt, dt));
      // it never quite sits still: a spark across the tines now and then
      const beat = Math.floor(t / 1.3);
      const phase = (t / 1.3) % 1;
      const pick = Math.abs(Math.sin(beat * 91.7)) % 1;
      if (!reduced && wake > 0.9 && (phase < 0.2 || pick > 0.72)) {
        const [a, b] = pick > 0.5 ? [tips[1]!, tips[0]!] : [tips[0]!, tips[2]!];
        bolts.strike(a.x, a.y, b.x, b.y, t, {
          width: 1.3,
          jag: 0.16,
          forks: 2,
          seed: beat,
          power: 0.7 * (1 - phase * 0.6),
        });
      }
      // the room, and the product struck into the clear side of it
      const want = target !== null && pictured && pics[target] ? target : null;
      if (want !== null && want !== shown) {
        ru.tB.value = ru.tA.value;
        ru.uBoxB.value.copy(ru.uBox.value);
        ru.uWas.value = shown === null ? 0 : show;
        ru.tA.value = pics[want]!;
        shown = want;
        mix = 0;
        show = 1;
        const right = want < 3;
        const wide = narrow ? w - 40 : Math.min(w * 0.42, 760);
        const tall = wide / 2;
        ru.uBox.value.set(
          narrow ? 20 : right ? w - wide - w * 0.034 : w * 0.034,
          narrow ? low - 40 + unit * 0.2 : h * 0.47 - tall / 2,
          wide,
          tall,
        );
      }
      mix = Math.min(1, mix + dt / (reduced ? 0.01 : 0.62));
      if (want === null) show = damp(show, 0, 7, dt);
      if (show < 0.02 && want === null) shown = null;
      if (shown !== null && want !== null && mix < 1 && !reduced) {
        const b = ru.uBox.value;
        const right = b.x + b.z / 2 > cx;
        const x = right ? b.x : b.x + b.z;
        const from = tri.screen(right ? "drum" : "drumBack", camera, w, h);
        bolts.strike(from.x, from.y, x, b.y + b.w * 0.6, t, {
          width: 3 * (1 - mix),
          jag: 0.12,
          forks: 4,
          seed: 23,
          power: 1 - mix * mix,
        });
        bolts.strike(x, b.y + b.w * 0.6, x, b.y + 8, t, {
          width: 1.8,
          jag: 0.02,
          forks: 5,
          seed: 27,
          power: 1 - mix,
        });
        bolts.strike(x, b.y + b.w * 0.6, x, b.y + b.w - 8, t, {
          width: 1.8,
          jag: 0.03,
          forks: 5,
          seed: 29,
          power: 1 - mix,
        });
      }
      ru.uMix.value = 1 - Math.pow(1 - mix, 1.8);
      ru.uShow.value = show;
      ru.uTime.value = tt;
      ru.uFlash.value = flash;
      ru.uGlow.value = wake * (0.9 + 0.2 * Math.sin(tt * 1.7));
      ru.uHit.value.set(lx, ly);
      ru.uAxis.value.set(cx, cy);

      u.uTime.value = tt;
      u.uUnit.value = unit;
      u.uCam.value.copy(camera.position);
      u.uRun.value = reduced ? 2 : Math.min(2, (run += dt * 0.95));
      u.uCharge.value = 1 + 0.35 * power + flash * 0.8;
      u.uFlash.value = flash * 0.9;
      const px = spot.set(lx - w / 2, h / 2 - ly, unit * 0.34);
      // the light on the metal comes from the arc's side, near enough to rake it
      px.x = cx - w / 2 + THREE.MathUtils.clamp(px.x - cx + w / 2, -unit * 0.75, unit * 0.75);
      px.y = h / 2 - cy + THREE.MathUtils.clamp(px.y - h / 2 + cy, -unit * 1.1, unit * 0.9);
      u.uPos.value.lerp(px, 1 - Math.exp(-dt * 12));
      const b = power * (2.4 + (reduced ? 0 : Math.sin(t * 41) * 0.35));
      u.uPosCol.value.set(b * 0.55, b * 0.88, b * 1.05);

      renderer.setRenderTarget(null);
      renderer.clear();
      screen.render(renderer, room, null);
      renderer.render(scene, camera);
      bolts.draw(renderer, null);
    },
  });

  await loop.first;
  return {
    aim,
    destroy() {
      loop.stop();
      zap.dispose();
      pics.forEach((x) => x?.dispose());
      blank.dispose();
      room.dispose();
      screen.dispose();
      bolts.dispose();
      tri.dispose();
      maps.dispose();
      renderer.dispose();
    },
  };
}
