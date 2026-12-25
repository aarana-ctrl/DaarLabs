import * as THREE from "three";
import { createBolts } from "./bolts";
import { createHeat } from "./heat";
import { createLiquid, type Drop } from "./liquid";
import { createPass, live, NOISE_GLSL, pass } from "./live";
import { createSky } from "./sky";
import {
  ART,
  clamp01,
  createTrident,
  damp,
  fitPixelCamera,
  loadTrident,
  pixelCamera,
  smooth,
  type Place,
} from "./trident-live";
import { createZap } from "./zap";

/*
 * The work, all of it one place. The storm covers the whole page, and where the trident stands in it
 * the storm has split: the hot ground shows through and runs on down the page like a river, and every
 * product stands in it. The liquid on the pointer opens the other side wherever it is: the heat and
 * the black trident in the storm, the storm in the heat.
 */

/** A place on the page: middle and half its size, in pixels from the page's top left. */
export type Pool = { x: number; y: number; w: number; h: number };

export type RiverHandle = {
  /** Strike a product's name, or let go. */
  aim: (i: number | null) => void;
  destroy: () => void;
};

/** Everything on the page set small enough to be lost where the two sides swap. */
const SMALL =
  ".wk-fear, .wk-foot p, .wl-line, .wl-state, .wl-stack, .lv-cap, .dl-close-line, .dl-close-links";
const BOXES = 4;
const RUNS = 6;

/** How far each place is from the split, in pixels; less than nothing inside. Three torn edges of it. */
const SPLIT = /* glsl */ `
uniform vec2 uSize; uniform float uOff, uTime; uniform vec4 uBox[${BOXES}], uRunAt[${RUNS}]; uniform float uRunR[${RUNS}];
varying vec2 vUv;
${NOISE_GLSL}
float join(float a, float b, float k) { float h = max(k - abs(a - b), 0.) / k; return min(a, b) - h * h * k * .25; }
void main() {
  vec2 p = vec2(vUv.x, 1. - vUv.y) * uSize; p.y += uOff;
  float d = 1e4;
  for (int i = 0; i < ${BOXES}; i++) {
    if (uBox[i].z <= 0.) continue;
    float r = min(110., min(uBox[i].z, uBox[i].w));
    vec2 q = abs(p - uBox[i].xy) - uBox[i].zw + r;
    d = join(d, length(max(q, 0.)) + min(max(q.x, q.y), 0.) - r, 90.);
  }
  for (int i = 0; i < ${RUNS}; i++) {
    if (uRunR[i] <= 0.) continue;
    vec2 a = uRunAt[i].xy, ab = uRunAt[i].zw - a;
    float k = clamp(dot(p - a, ab) / max(dot(ab, ab), 1e-3), 0., 1.);
    d = join(d, length(p - a - ab * k) - uRunR[i], 130.);
  }
  float big = (fbm(p * .0052 + 3.) - .47) * 96., fine = (fbm(p * .021 + vec2(0., uTime * .02)) - .47) * 26.;
  d += big + fine;
  float b = (fbm(p * .009 + 40.) - .47) * 46., c = (fbm(p * .012 + 80.) - .47) * 40.;
  gl_FragColor = vec4(d, d - 15. + b * .6, d - 32. + b + c * .5, 1.);
}`;

/** The two sides of the page, the split between them, and the liquid that swaps one for the other. */
const PAGE = /* glsl */ `
uniform sampler2D tStorm, tHeat, tTile, tSplit, tPhi, tBody;
uniform vec2 uSize; uniform float uOff, uHead, uTime;
varying vec2 vUv;
${NOISE_GLSL}
vec3 heat(vec2 uv) {
  vec2 p = vec2(uv.x, 1. - uv.y) * uSize; float y = p.y + uOff, wide = max(uSize.x, 1400.);
  vec3 c = texture2D(tTile, vec2((p.x - uSize.x * .5) / wide + .5, -y / (wide * 1.5))).rgb;
  if (uHead > 0.) c = mix(texture2D(tHeat, uv).rgb, c, smoothstep(uHead * .86, uHead * 1.1, y));
  return c;
}
vec3 page(vec2 uv, float other) {
  vec3 d = min(texture2D(tSplit, uv).rgb, 900.);
  vec3 s = texture2D(tStorm, uv).rgb, h = heat(uv);
  // the storm is torn back in sheets, and each one lies in the shade of the one above it
  vec3 c = s;
  float far = smoothstep(.8, -.8, d.b), mid = smoothstep(.8, -.8, d.g), near = smoothstep(.8, -.8, d.r);
  c = mix(c, vec3(.2, .016, .03) * (1. - .7 * exp(min(d.b, 0.) / 9.)), far);
  c = mix(c, vec3(.56, .05, .045) * (1. - .55 * exp(min(d.g, 0.) / 11.)), mid);
  c = mix(c, h * (1. - .42 * exp(min(d.r, 0.) / 16.) - .16 * exp(min(d.r, 0.) / 60.)), near);
  return other > .5 ? mix(h, s, near) : c;
}
void main() {
  float p = texture2D(tPhi, vUv).r;
  vec3 top = page(vUv, 0.);
  vec2 e = 3. / uSize;
  float b = texture2D(tBody, vUv).r;
  float sh = texture2D(tBody, vUv + vec2(-14., 20.) / uSize).r;
  top *= 1. - .3 * smoothstep(.02, .75, sh);
  if (max(p, b) > .004) {
    vec2 g = vec2(texture2D(tBody, vUv + vec2(e.x, 0.)).r - texture2D(tBody, vUv - vec2(e.x, 0.)).r, texture2D(tBody, vUv + vec2(0., e.y)).r - texture2D(tBody, vUv - vec2(0., e.y)).r);
    float aa = max(fwidth(p) * .75, .02), k = smoothstep(.5 - aa, .5 + aa, p);
    vec3 n = normalize(vec3(-g * 7.5, .34));
    float rim = pow(1. - n.z, 2.2);
    vec3 under = page(vUv + g * 60. / uSize, 1.);
    float s1 = pow(max(dot(reflect(vec3(0., 0., -1.), n), normalize(vec3(-.45, .75, .5))), 0.), 34.);
    float s2 = pow(max(dot(reflect(vec3(0., 0., -1.), n), normalize(vec3(.7, -.35, .55))), 0.), 16.);
    under = under * (1. - rim * .45) + vec3(.62, .72, .82) * rim * .15 + vec3(.9, .96, 1.) * s1 * 1.1 + vec3(.35, .6, 1.) * s2 * .15;
    top = mix(top, under, k);
  }
  gl_FragColor = vec4(top + (hash12(gl_FragCoord.xy + fract(uTime) * 61.) - .5) / 140., 1.);
}`;

export async function mountRiver(o: {
  canvas: HTMLCanvasElement;
  /** The whole page the canvas stands behind, and its first screen. */
  page: HTMLElement;
  stage: HTMLElement;
  names: () => HTMLElement[];
  /** The products, in the order the river passes them. */
  products: () => HTMLElement[];
  settled?: Promise<unknown>;
  reduced: boolean;
}): Promise<RiverHandle> {
  const { canvas, reduced } = o;
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: false,
    powerPreference: "high-performance",
  });
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
  renderer.autoClear = false;
  const [maps, tile] = await Promise.all([
    loadTrident(renderer),
    new THREE.TextureLoader().loadAsync("/trident/ground-tile.webp"),
  ]);
  tile.wrapT = THREE.RepeatWrapping;
  tile.anisotropy = 4;
  renderer.initTexture(tile);
  const tri = createTrident(maps, { depth: 0.075 });
  const solid = new THREE.Scene().add(tri.group);
  const camera = pixelCamera(1, 1);
  const heat = createHeat(renderer, tri, maps, true);
  const sky = createSky();
  const bolts = createBolts();
  const liquid = createLiquid(renderer, { rows: 400, drops: 4 });
  const screen = createPass();
  const storm = new THREE.WebGLRenderTarget(1, 1, { samples: 4 });
  const splitAt = new THREE.WebGLRenderTarget(1, 1, {
    type: THREE.HalfFloatType,
    depthBuffer: false,
  });
  const split = pass(SPLIT, {
    uSize: { value: new THREE.Vector2(1, 1) },
    uOff: { value: 0 },
    uTime: { value: 0 },
    uBox: { value: Array.from({ length: BOXES }, () => new THREE.Vector4()) },
    uRunAt: { value: Array.from({ length: RUNS }, () => new THREE.Vector4()) },
    uRunR: { value: Array.from({ length: RUNS }, () => 0) },
  });
  const page = pass(PAGE, {
    tStorm: { value: storm.texture },
    tHeat: { value: heat.texture },
    tTile: { value: tile },
    tSplit: { value: splitAt.texture },
    tPhi: { value: null },
    tBody: { value: null },
    uSize: { value: new THREE.Vector2(1, 1) },
    uOff: { value: 0 },
    uHead: { value: 0 },
    uTime: { value: 0 },
  });
  await Promise.all([
    heat.ready(camera),
    screen.ready(renderer, sky.material),
    screen.ready(renderer, split),
    screen.ready(renderer, page),
    renderer.compileAsync(solid, camera),
    o.settled,
  ]);

  const u = tri.uniforms;
  u.uKey.value.set(0.9, 1, 1.05);
  u.uRimL.value.set(0.5, 0.8, 1);
  u.uRimR.value.set(0.3, 0.55, 0.75);
  sky.uniforms.uArc.value.set(0, 0, 0);

  let cx = 0;
  let cy = 0;
  let unit = 1;
  let narrow = false;
  let head = 1;
  let foot = 1;
  let boxes: Pool[] = [];
  let runs: [number, number, number, number, number][] = [];
  let words: Pool[] = [];
  let target: number | null = null;
  let flash = 0;
  let reach = 0;
  let run = -0.2;
  let was: number | null = null;
  const hand = { x: 0, y: 0 };
  let pouring = false;
  let girth = 0;

  /** Where everything stands on the page. Read when it is laid out, not while it goes by. */
  const measure = () => {
    const P = o.page.getBoundingClientRect();
    const at = (el: Element): Pool => {
      const b = el.getBoundingClientRect();
      return {
        x: b.left - P.left + b.width / 2,
        y: b.top - P.top + b.height / 2,
        w: b.width / 2,
        h: b.height / 2,
      };
    };
    head = o.stage.getBoundingClientRect().height;
    const W = P.width;
    const slim = W <= 1100;
    const pad = slim ? 34 : 68;
    const thin = Math.min(100, W * 0.075);
    const spring: Pool = { x: W / 2, y: head + 50, w: Math.min(W * 0.17, 270), h: 125 };
    words = [...o.page.querySelectorAll(SMALL)].map(at);
    boxes = o.products().map((el) => {
      const b = at(el);
      const l = b.x - b.w - pad;
      const r = b.x + b.w + pad;
      // it comes in from the side of the page the product is on
      const left = slim || b.x < W / 2 ? -240 : l;
      const right = slim || b.x >= W / 2 ? W + 240 : r;
      return { x: (left + right) / 2, y: b.y, w: (right - left) / 2, h: b.h + pad };
    });
    const mids = [
      { x: spring.x, y: spring.y },
      ...boxes.map((b) => ({ x: Math.min(W * 0.62, Math.max(W * 0.38, b.x)), y: b.y })),
    ];
    const side = head + 250;
    runs = mids.slice(1).map((b, i) => {
      const a = mids[i]!;
      // on one column the words are to the right of the way down
      return slim ? [8, i ? a.y : side, 8, b.y, 26] : [a.x, a.y, b.x, b.y, thin];
    });
    if (slim) runs.unshift([spring.x, spring.y, 8, side, 40]);
    const last = mids.at(-1)!;
    foot = P.height - Math.max(W, 1400) * 0.1083;
    if (slim) runs.push([W + 8, last.y, W + 8, P.height + 60, 24]);
    else runs.push([last.x, last.y, W * 0.7, P.height + 60, thin * 1.3]);
    boxes.unshift(spring);
    boxes.push({ x: W / 2, y: P.height + 120, w: W, h: 90 });
  };

  const zap = createZap(o.page, canvas, () => {
    run = -0.05;
    flash = Math.max(flash, reduced ? 0.15 : 0.6);
  });

  const loop = live(renderer, canvas, {
    ease: 18,
    resize(w, h, ratio) {
      fitPixelCamera(camera, w, h);
      narrow = w <= 860;
      measure();
      cx = w / 2;
      unit = narrow ? Math.min(w * 0.46, head * 0.21) : Math.min(head * 0.56, w * 0.36);
      cy = narrow ? 88 + unit * 0.745 : 92 + unit * 0.75;
      if (narrow) u.uCut.value.set(0.61, 0.69);
      else u.uCut.value.set(2, 3);
      maps.sharpen(unit * ART.w * ratio);
      storm.setSize(Math.round(w * ratio), Math.round(h * ratio));
      splitAt.setSize(Math.round(w / 2), Math.round(h / 2));
      heat.resize(w, h, ratio);
      liquid.resize(w, h);
      bolts.resize(w, h, ratio);
      for (const m of [sky.material, split, page]) m.uniforms.uSize!.value.set(w, h);
    },
    frame({ dt, t, w, h, p }) {
      const tt = reduced ? 2.2 : t;
      const P = o.page.getBoundingClientRect();
      const off = canvas.getBoundingClientRect().top - P.top;
      const wake = reduced ? 1 : smooth((t + 0.6) / 0.9);
      const moved = was === null ? 0 : off - was;
      was = off;
      reach = Math.min(1, reach + dt / 0.11);
      flash = damp(flash, 0, 4.2, dt);
      const shown = off < head + 30;
      const drops: Drop[] = [];

      bolts.begin();
      let tips: { x: number; y: number }[] = [];
      let box: Pool | null = null;
      if (shown) {
        const el =
          target === null ? null : o.names()[target]?.querySelector<HTMLElement>("[data-word]");
        if (el) {
          const b = el.getBoundingClientRect();
          box = {
            x: b.left + b.width / 2,
            y: b.top - P.top - off + b.height / 2,
            w: b.width / 2,
            h: b.height / 2,
          };
        }
        const lookX = box ? box.x : p.on > 0.2 ? p.x : cx + Math.sin(t * 0.5) * w * 0.16;
        const lookY = box ? box.y : p.on > 0.2 ? p.y : h * 0.4;
        const g = tri.group;
        g.rotation.y = damp(g.rotation.y, clamp01((lookX - cx) / w + 0.5) * 0.9 - 0.45, 4.5, dt);
        g.rotation.x = damp(g.rotation.x, (clamp01(lookY / h) - 0.45) * 0.22, 4.5, dt);
        g.scale.setScalar(unit);
        g.position.set(cx - w / 2, h / 2 - (cy - off) + (reduced ? 0 : Math.sin(t * 0.9) * 4), 0);
        g.updateMatrixWorld();
        tips = (["tip", "left", "right"] as Place[]).map((k) => tri.screen(k, camera, w, h));
      }

      // its lightning goes to the name that is called, and the storm opens there
      let power = 0;
      let lx = cx;
      let ly = cy - off;
      if (box && wake > 0.6) {
        const left = box.x < cx;
        const ex = narrow || left ? box.x + box.w + 12 : box.x - box.w - 12;
        const ey = box.y;
        const from = narrow
          ? tri.screen("junction", camera, w, h)
          : tips.reduce((a, b) =>
              Math.hypot(a.x - ex, a.y - ey) < Math.hypot(b.x - ex, b.y - ey) ? a : b,
            );
        const seed = 3 + target!;
        bolts.strike(from.x, from.y, ex, ey, tt, { width: 3.2, jag: 0.085, forks: 5, seed, reach });
        bolts.strike(from.x, from.y, ex, ey, tt, {
          width: 1.3,
          jag: 0.17,
          forks: 2,
          seed: 41 + seed,
          power: 0.55,
          reach,
        });
        if (reach >= 1 && !reduced)
          drops.push({
            ax: box.x - box.w + 8,
            ay: box.y,
            bx: box.x + box.w - 8,
            by: box.y,
            r: box.h * (narrow ? 0.72 : 0.92),
          });
        lx = ex;
        ly = ey;
        power = 1;
      }
      // further down the page the trident is overhead, and it strikes from there
      const struck = zap.draw(bolts, shown ? tips : [{ x: cx, y: -30 }], tt, dt);
      power = Math.max(power, struck);
      if (shown) {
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
      }

      // the liquid: on the pointer, anywhere on the page. With nobody pointing it goes over the trident
      hand.y -= moved;
      const held = p.on > 0.15;
      const idle = !held && shown && t > 1.1;
      const wet = pouring;
      pouring = !reduced && (held || idle);
      if (pouring) {
        const R = shown ? unit * 0.25 : Math.min(112, Math.max(64, w * 0.07));
        const hx = held ? p.x : cx + Math.sin(t * 0.62) * unit * 0.36;
        let hy = held ? p.y : cy - off + Math.sin(t * 0.87 + 0.8) * unit * 0.48;
        // the footer is a sheet laid over the page: the liquid stops short of its edge
        hy = Math.min(hy, foot - off - R);
        // it draws in as it comes up to anything written small, so it is never under what you read
        let room = R;
        for (const s of words)
          room = Math.min(
            room,
            Math.hypot(
              Math.max(Math.abs(hx - s.x) - s.w, 0),
              Math.max(Math.abs(hy + off - s.y) - s.h, 0),
            ) - 6,
          );
        girth = damp(girth, Math.max(room, 0), room < girth ? 26 : 9, dt);
        const old = { ...hand };
        const k = held ? 22 : 3;
        // coming back from away it appears where it is wanted, and doesn't cross the page to get there
        if (!wet || Math.hypot(hx - hand.x, hy - hand.y) > Math.max(w, h) * 0.6)
          Object.assign(old, { x: hx, y: hy });
        hand.x = damp(old.x, hx, k, dt);
        hand.y = damp(old.y, hy, k, dt);
        const d = {
          ax: old.x,
          ay: old.y,
          bx: hand.x,
          by: hand.y,
          r: girth * (held ? Math.min(1, p.on * 1.2) : 0.9),
        };
        if (d.r > 9) drops.push(d);
        liquid.push(d, (hand.x - old.x) / dt, (hand.y - old.y) / dt, 0.02);
      }
      liquid.step(dt, drops, { at: [0, 0], reach: 0 }, 0.36, moved);

      // the storm side
      sky.uniforms.uTime.value = tt;
      sky.uniforms.uFlash.value = flash;
      sky.uniforms.uRain.value = reduced ? 0 : 1.6;
      sky.uniforms.uRing.value.set(cx, cy - off, h * 0.4);
      sky.uniforms.uHit.value.set(cx, cy - off);
      sky.uniforms.uHitOn.value = wake * (1.1 + 0.2 * Math.sin(tt * 1.7));
      screen.render(renderer, sky.material, storm);
      if (shown) {
        u.uTime.value = tt;
        u.uUnit.value = unit;
        u.uCam.value.copy(camera.position);
        u.uRun.value = reduced ? 2 : Math.min(2, (run += dt * 0.95));
        u.uCharge.value = 1 + 0.35 * power + flash * 0.8;
        u.uFlash.value = flash * 0.9;
        const px = THREE.MathUtils.clamp((held && !box ? p.x : lx) - cx, -unit * 0.75, unit * 0.75);
        const py = THREE.MathUtils.clamp(
          (held && !box ? p.y : ly) - cy + off,
          -unit * 0.9,
          unit * 1.1,
        );
        u.uPos.value.set(cx - w / 2 + px, h / 2 - (cy - off) - py, unit * 0.36);
        const b = Math.max(power, p.on * 0.8) * 2.4;
        u.uPosCol.value.set(b * 0.55, b * 0.88, b * 1.05);
        renderer.setRenderTarget(storm);
        renderer.clearDepth();
        renderer.render(solid, camera);
        heat.draw(camera, [cx, cy - off, unit, 0]);
      }

      if (shown || struck) bolts.draw(renderer, storm);

      // where it has split
      const su = split.uniforms;
      su.uOff!.value = off;
      su.uTime!.value = tt;
      const seenBoxes = boxes.filter((b) => b.y + b.h > off - 160 && b.y - b.h < off + h + 160);
      for (let i = 0; i < BOXES; i++) {
        const b = seenBoxes[i];
        su.uBox!.value[i].set(b?.x ?? 0, b?.y ?? 0, b?.w ?? 0, b?.h ?? 0);
      }
      const seenRuns = runs.filter((r) => r[3] + r[4] > off - 160 && r[1] - r[4] < off + h + 160);
      for (let i = 0; i < RUNS; i++) {
        const r = seenRuns[i];
        su.uRunR!.value[i] = r?.[4] ?? 0;
        if (r) su.uRunAt!.value[i].set(r[0], r[1], r[2], r[3]);
      }
      screen.render(renderer, split, splitAt);

      const pu = page.uniforms;
      pu.uOff!.value = off;
      pu.uHead!.value = shown ? head : 0;
      pu.uTime!.value = tt;
      pu.tPhi!.value = liquid.field;
      pu.tBody!.value = liquid.body;
      screen.render(renderer, page, null);
    },
  });
  // the page under it moves when a filter is pressed or a product comes in
  const ro = new ResizeObserver(measure);
  ro.observe(o.page);
  o.products().forEach((el) => ro.observe(el));

  await loop.first;
  return {
    aim(i) {
      if (i === target) return;
      target = i;
      reach = 0;
      if (i !== null) {
        flash = Math.max(flash, 0.4);
        run = -0.05;
      }
    },
    destroy() {
      loop.stop();
      ro.disconnect();
      zap.dispose();
      liquid.dispose();
      heat.dispose();
      sky.dispose();
      bolts.dispose();
      storm.dispose();
      splitAt.dispose();
      split.dispose();
      page.dispose();
      screen.dispose();
      tile.dispose();
      tri.dispose();
      maps.dispose();
      renderer.dispose();
    },
  };
}
