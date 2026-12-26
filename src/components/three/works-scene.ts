import * as THREE from "three";
import { createBolts } from "./bolts";
import { createHeat } from "./heat";
import { createLiquid, type Drop } from "./liquid";
import { compile, createPass, known, live, NOISE_GLSL, pass } from "./live";
import { createSky } from "./sky";
import {
  ART,
  clamp01,
  createTrident,
  damp,
  fitPixelCamera,
  loadTrident,
  pixelCamera,
  type Place,
} from "./trident-live";
import { createWords } from "./words";
import { createZap } from "./zap";

/*
 * The trial Work pages. The storm lies over the hot ground, and what is torn open is read from the
 * page's own layout:
 *
 *   [data-stand]   where a trident is stood: its middle and its width. "storm" or "heat" when it is only
 *                  on one of the two; data-turned when it hangs from above, points down
 *   [data-seam]    --seam is where the tear passes it, in hundredths of the page's width
 *   [data-hole]    ground opened from the left edge of the page to the right edge of this
 *   [data-behind]  words that stand behind the trident
 */

export type WorksHandle = {
  /** Lightning to one of the [data-aim], or let go. */
  aim: (el: Element | null) => void;
  destroy: () => void;
};

const HOLES = 2;
const KNOTS = 9;

/** How far each place is from the tear, in pixels; less than nothing on the hot side. Three edges of it. */
const SPLIT = /* glsl */ `
uniform vec2 uSize; uniform float uOff, uTime; uniform vec4 uHole[${HOLES}]; uniform vec3 uKnot[${KNOTS}];
varying vec2 vUv;
${NOISE_GLSL}
float seam(float y) {
  float x = uKnot[0].z;
  for (int i = 1; i < ${KNOTS}; i++) x = mix(x, uKnot[i].z, smoothstep(uKnot[i].x, uKnot[i].y, y));
  return x;
}
void main() {
  vec2 p = vec2(vUv.x, 1. - vUv.y) * uSize; p.y += uOff;
  float x = seam(p.y), k = (seam(p.y + 6.) - x) / 6.;
  float d = (x - p.x) / sqrt(1. + k * k);
  for (int i = 0; i < ${HOLES}; i++) {
    if (uHole[i].w <= 1.) continue;
    float r = min(110., min(uHole[i].z, uHole[i].w));
    vec2 q = abs(p - uHole[i].xy) - uHole[i].zw + r;
    d = min(d, length(max(q, 0.)) + min(max(q.x, q.y), 0.) - r);
  }
  float big = (fbm(p * .0052 + 3.) - .47) * 96., fine = (fbm(p * .021 + vec2(0., uTime * .02)) - .47) * 26.;
  d += big + fine;
  float b = (fbm(p * .009 + 40.) - .47) * 46., c = (fbm(p * .012 + 80.) - .47) * 40.;
  gl_FragColor = vec4(d, d - 15. + b * .6, d - 32. + b + c * .5, 1.);
}`;

const PAGE = /* glsl */ `
uniform sampler2D tStorm, tHeat, tTile, tSplit, tPhi, tBody, tName;
uniform vec2 uSize; uniform vec3 uTri; uniform float uOff, uTime, uTurn;
varying vec2 vUv;
${NOISE_GLSL}
vec3 heat(vec2 uv) {
  vec2 p = vec2(uv.x, 1. - uv.y) * uSize; float wide = max(uSize.x, 1400.);
  vec3 c = texture2D(tTile, vec2((p.x - uSize.x * .5) / wide + .5, -(p.y + uOff) / (wide * 1.5))).rgb;
  // round the trident the ground falls away from it, and the trident stands on it in black
  vec2 q = abs((p - uTri.xy) / uTri.z - vec2(0., .4 * uTurn)) - vec2(.55, 1.2);
  float d = length(max(q, 0.));
  return d < .5 ? mix(texture2D(tHeat, uv).rgb, c, smoothstep(.05, .5, d)) : c;
}
vec3 page(vec2 uv, float other) {
  vec3 d = clamp(texture2D(tSplit, uv).rgb, -900., 900.);
  vec3 s = texture2D(tStorm, uv).rgb, h = heat(uv);
  float name = texture2D(tName, uv).a;
  h = mix(h, vec3(.043, .012, .016), name);
  float far = smoothstep(.8, -.8, d.b), mid = smoothstep(.8, -.8, d.g), near = smoothstep(.8, -.8, d.r);
  s *= 1. - .6 * exp(-max(d.b, 0.) / 26.);
  s = mix(s, vec3(.933, .957, .984), name);
  vec3 c = mix(s, vec3(.2, .016, .03) * (1. - .7 * exp(min(d.b, 0.) / 9.)), far);
  c = mix(c, vec3(.56, .05, .045) * (1. - .55 * exp(min(d.g, 0.) / 11.)), mid);
  c = mix(c, h * (1. - .42 * exp(min(d.r, 0.) / 16.) - .16 * exp(min(d.r, 0.) / 60.)), near);
  return other > .5 ? mix(h, s, near) : c;
}
void main() {
  float p = texture2D(tPhi, vUv).r;
  vec3 top = page(vUv, 0.);
  vec2 e = 3. / uSize;
  float b = texture2D(tBody, vUv).r;
  top *= 1. - .3 * smoothstep(.02, .75, texture2D(tBody, vUv + vec2(-14., 20.) / uSize).r);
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

type Stand = {
  x: number;
  y: number;
  u: number;
  cut: number;
  turned: boolean;
  on: string;
  top: number;
  foot: number;
};

export async function mountWorks(o: {
  canvas: HTMLCanvasElement;
  /** The whole page the canvas stands behind. */
  page: HTMLElement;
  settled?: Promise<unknown>;
  reduced: boolean;
}): Promise<WorksHandle> {
  const { canvas, reduced } = o;
  const num = (el: Element, name: string) =>
    parseFloat(getComputedStyle(el).getPropertyValue(name));
  const find = (q: string) => [...o.page.querySelectorAll<HTMLElement>(q)];
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: false,
    powerPreference: "high-performance",
  });
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
  renderer.autoClear = false;
  renderer.debug.checkShaderErrors = import.meta.env.DEV;
  const [maps, tile] = await Promise.all([
    loadTrident(renderer),
    new THREE.TextureLoader().loadAsync("/trident/ground-tile.webp"),
    document.fonts?.ready,
  ]);
  tile.wrapT = THREE.RepeatWrapping;
  tile.wrapS = THREE.RepeatWrapping;
  tile.anisotropy = 4;
  renderer.initTexture(tile);
  const tri = createTrident(maps, { depth: 0.075 });
  const camera = pixelCamera(1, 1);
  const flat = new THREE.OrthographicCamera(0, 1, 0, -1, -10, 10);
  const heat = createHeat(renderer, tri, maps, true);
  const sky = createSky();
  const bolts = createBolts();
  const solid = new THREE.Scene().add(sky.mesh, tri.group, bolts.mesh);
  const liquid = createLiquid(renderer, { rows: 400, drops: 4 });
  const screen = createPass();
  const storm = new THREE.WebGLRenderTarget(1, 1, { samples: 4 });
  const splitAt = new THREE.WebGLRenderTarget(1, 1, {
    type: THREE.HalfFloatType,
    depthBuffer: false,
  });
  // words on the hot side are drawn here, in what suits the ground under each part of them: where the
  // tear or the liquid runs through a letter it is in both colours. The styles mark them, --drawn
  const words = new Map<HTMLElement, ReturnType<typeof createWords>>();
  const writing = new THREE.Scene();
  const WORDS = ".ws [data-ink]";
  const write = (ratio: number) => {
    const all = [...o.page.parentElement!.querySelectorAll<HTMLElement>(WORDS)];
    const now = new Set(all.filter((el) => num(el, "--drawn") === 1));
    for (const [el, x] of words) {
      if (now.has(el)) continue;
      writing.remove(x.mesh);
      x.dispose();
      words.delete(el);
    }
    for (const el of now) {
      let x = words.get(el);
      if (!x) words.set(el, (x = createWords(el, "#fff")));
      writing.add(x.mesh);
      x.draw(ratio);
    }
  };
  // these stand on the ground itself, behind the trident: white on the storm, black on the heat
  const behind = find("[data-behind]").map((el) => {
    const two = [createWords(el, "#eef4fb"), createWords(el, "#0b0304")] as const;
    two.forEach((x) => (x.mesh.renderOrder = -5));
    solid.add(two[0].mesh);
    heat.scene.add(two[1].mesh);
    return two;
  });
  const named = new THREE.WebGLRenderTarget(1, 1, { depthBuffer: false });
  const uSize = { value: new THREE.Vector2(1, 1) };
  const uOff = { value: 0 };
  const uTime = { value: 0 };
  const split = pass(SPLIT, {
    uSize,
    uOff,
    uTime,
    uHole: { value: Array.from({ length: HOLES }, () => new THREE.Vector4()) },
    uKnot: { value: Array.from({ length: KNOTS }, () => new THREE.Vector3()) },
  });
  const page = pass(PAGE, {
    tStorm: { value: storm.texture },
    tHeat: { value: heat.texture },
    tTile: { value: tile },
    tSplit: { value: splitAt.texture },
    tName: { value: named.texture },
    tPhi: { value: null },
    tBody: { value: null },
    uTri: { value: new THREE.Vector3(0, -1e5, 1) },
    uTurn: { value: 1 },
    uSize,
    uOff,
    uTime,
  });
  await Promise.all([
    heat.ready(camera),
    liquid.ready(),
    sky.ready(renderer),
    bolts.ready(renderer),
    screen.ready(renderer, split),
    screen.ready(renderer, page),
    compile(renderer, solid, camera),
    screen.ready(renderer, new THREE.MeshBasicMaterial({ map: tile, transparent: true })),
    o.settled,
  ]);
  known(renderer);

  const u = tri.uniforms;
  u.uKey.value.set(0.9, 1, 1.05);
  u.uRimL.value.set(0.5, 0.8, 1);
  u.uRimR.value.set(0.3, 0.55, 0.75);
  sky.uniforms.uArc.value.set(0, 0, 0);

  /** Where the tear passes: from and to are where it crosses over to x. */
  let knots: { from: number; to: number; x: number }[] = [];
  let holes: HTMLElement[] = [];
  let stands: HTMLElement[] = [];
  let target: Element | null = null;
  let flash = 0;
  let reach = 0;
  let run = -0.2;
  let was: number | null = null;
  const hand = { x: 0, y: 0 };
  let pouring = false;

  /** Where everything stands on the page. Read when it is laid out, not while it goes by. */
  const measure = () => {
    const P = o.page.getBoundingClientRect();
    const W = P.width;
    stands = find("[data-stand]");
    holes = find("[data-hole]");
    knots = [];
    let foot = 0;
    // a product's words and the thing itself can stand on different sides
    const passed = find("[data-seam]");
    for (const el of passed) {
      const b = el.getBoundingClientRect();
      const top = b.top - P.top;
      const x = (num(el, "--seam") / 100) * W;
      const last = knots.at(-1);
      if (last && Math.abs(last.x - x) < 1)
        last.to = Math.max(last.from + 60, Math.min(last.to, top));
      else knots.push({ from: foot, to: Math.max(foot + 60, top), x });
      foot = Math.max(foot, b.bottom - P.top);
    }
  };

  const zap = createZap(o.page, canvas, () => {
    run = -0.05;
    flash = Math.max(flash, reduced ? 0.15 : 0.6);
  });

  const loop = live(renderer, canvas, {
    ease: 18,
    resize(w, h, ratio) {
      fitPixelCamera(camera, w, h);
      flat.right = w;
      flat.bottom = -h;
      flat.updateProjectionMatrix();
      measure();
      maps.sharpen(Math.max(...stands.map((el) => el.offsetWidth)) * ART.w * ratio);
      behind.flat().forEach((x) => x.draw(ratio));
      const size = [Math.round(w * ratio), Math.round(h * ratio)] as const;
      storm.setSize(...size);
      named.setSize(...size);
      splitAt.setSize(Math.round(w / 2), Math.round(h / 2));
      heat.resize(w, h, ratio);
      liquid.resize(w, h);
      bolts.resize(w, h, ratio);
      sky.resize(w, h);
      uSize.value.set(w, h);
      write(ratio);
    },
    frame({ dt, t, w, h, p }) {
      const tt = reduced ? 2.2 : t;
      const view = canvas.getBoundingClientRect();
      const P = o.page.getBoundingClientRect();
      const off = view.top - P.top;
      const moved = was === null ? 0 : off - was;
      was = off;
      uOff.value = off;
      uTime.value = tt;
      reach = Math.min(1, reach + dt / 0.11);
      flash = damp(flash, 0, 4.2, dt);

      // which of its stands are on the screen: one in the storm, one on the heat, or one in both
      const seen = stands
        .map((el): Stand => {
          const b = el.getBoundingClientRect();
          const own = el.parentElement!.getBoundingClientRect();
          const turned = el.dataset.turned !== undefined;
          return {
            x: b.left - view.left + b.width / 2,
            y: b.top - view.top,
            u: b.width,
            cut: num(el, "--cut") || 0.9,
            turned,
            // one that hangs is on its own screen only, not on the one above it
            top: turned ? own.top - view.top : b.top - view.top - b.width * 0.85,
            foot: turned ? own.bottom - view.top : b.top - view.top + b.width * 1.55,
            on: el.dataset.stand ?? "",
          };
        })
        .filter((s) => s.top < h && s.foot > 0);
      const cold = seen.find((s) => s.on !== "heat") ?? seen[0];
      const hot = seen.find((s) => s.on !== "storm") ?? cold;
      const at = cold ?? hot;
      const shown = !!at;
      const { x: cx, y: cy, u: unit } = at ?? { x: w / 2, y: -1e5, u: 1 };
      const drops: Drop[] = [];

      bolts.begin();
      let tips: Record<"left" | "tip" | "right", { x: number; y: number }> | null = null;
      const aimed = target?.isConnected ? target.getBoundingClientRect() : null;
      const goal = aimed && {
        x: aimed.left - view.left + aimed.width / 2,
        y: aimed.top - view.top + aimed.height / 2,
      };
      const g = tri.group;
      g.rotation.order = "ZYX";
      const lookX = goal ? goal.x : p.on > 0.2 ? p.x : cx + Math.sin(t * 0.5) * w * 0.16;
      const lookY = goal ? goal.y : p.on > 0.2 ? p.y : h * 0.4;
      const turnY = clamp01((lookX - cx) / w + 0.5) * 0.9 - 0.45;
      const way = at?.turned ? -1 : 1;
      g.rotation.y = damp(g.rotation.y, turnY * way, 4.5, dt);
      g.rotation.x = damp(g.rotation.x, (clamp01(lookY / h) - 0.45) * 0.22 * way, 4.5, dt);
      const stand = (s: Stand) => {
        g.rotation.z = s.turned ? Math.PI : 0;
        g.scale.setScalar(s.u);
        g.position.set(s.x - w / 2, h / 2 - s.y + (reduced ? 0 : Math.sin(t * 0.9) * 4), 0);
        g.updateMatrixWorld();
        u.uUnit.value = s.u;
        u.uCut.value.set(s.cut, s.cut + 0.09);
      };
      if (at) {
        stand(at);
        const on = (n: Place) => tri.screen(n, camera, w, h);
        tips = { left: on("left"), tip: on("tip"), right: on("right") };
        // named as they are seen: hung from above, its left is on the right
        if (at.turned) tips = { left: tips.right, tip: tips.tip, right: tips.left };
      }
      for (const two of behind)
        for (const x of two) {
          x.place(view);
          x.mesh.position.x -= w / 2;
          x.mesh.position.y += h / 2;
        }

      // each side is struck by its own prong, and what is for both by two of them
      let power = 0;
      let lx = cx;
      let ly = cy;
      if (goal && tips && aimed) {
        const prongs = ((target as HTMLElement).dataset.aim || "tip").split(" ") as Place[];
        prongs.forEach((n, i) => {
          const from = tips![n as "tip"];
          const over = from.y < goal.y;
          // to the near end of the word, so that the word itself is left to be read
          const ex =
            from.x < aimed.left - view.left
              ? aimed.left - view.left - 4
              : from.x > aimed.right - view.left
                ? aimed.right - view.left + 4
                : goal.x;
          const ey =
            ex === goal.x ? (over ? aimed.top - view.top : aimed.bottom - view.top) : goal.y;
          const seed = 3 + i * 11 + Math.round(aimed.width);
          bolts.strike(from.x, from.y, ex, ey, tt, {
            width: 3.2,
            jag: 0.085,
            forks: 5,
            seed,
            reach,
          });
          bolts.strike(from.x, from.y, ex, ey, tt, {
            width: 1.3,
            jag: 0.17,
            forks: 2,
            seed: 41 + seed,
            power: 0.55,
            reach,
          });
        });
        lx = goal.x;
        ly = goal.y;
        power = 1;
      }
      const struck = zap.draw(bolts, tips ? Object.values(tips) : [{ x: cx, y: -30 }], tt, dt);
      power = Math.max(power, struck);
      if (tips && !reduced) {
        const beat = Math.floor(t / 1.3);
        const phase = (t / 1.3) % 1;
        if (t > 1 && phase < 0.22) {
          const [a, b] = beat % 2 ? [tips.left, tips.tip] : [tips.tip, tips.right];
          bolts.strike(a.x, a.y, b.x, b.y, t, {
            width: 1.3,
            jag: 0.16,
            forks: 2,
            seed: beat,
            power: 0.7 * (1 - phase * 0.6),
          });
        }
      }

      // the liquid: on the pointer, anywhere on the page
      hand.y -= moved;
      const held = p.on > 0.15;
      const wet = pouring;
      pouring = !reduced && held;
      if (pouring) {
        const R = Math.min(112, Math.max(64, w * 0.062));
        const hx = p.rx;
        const hy = Math.min(p.ry, P.height - Math.max(w, 1400) * 0.1083 - off - R);
        const old = { ...hand };
        if (!wet || Math.hypot(hx - hand.x, hy - hand.y) > Math.max(w, h) * 0.6)
          Object.assign(old, { x: hx, y: hy });
        hand.x = damp(old.x, hx, 34, dt);
        hand.y = damp(old.y, hy, 34, dt);
        const d = { ax: old.x, ay: old.y, bx: hand.x, by: hand.y, r: R * Math.min(1, p.on * 1.2) };
        if (d.r > 9) drops.push(d);
        liquid.push(d, (hand.x - old.x) / dt, (hand.y - old.y) / dt, 0.02);
      }
      liquid.step(dt, drops, { at: [0, 0], reach: 0 }, 0.36, moved);

      // the storm side
      sky.uniforms.uTime.value = tt;
      sky.uniforms.uFlash.value = flash;
      // it rains where the trident is; beside a product nothing moves but the product
      sky.uniforms.uRain.value = reduced ? 0 : 1.6 * clamp01(1 - off / (h * 0.8));
      sky.uniforms.uRing.value.set(cx, cy, h * 0.4);
      sky.uniforms.uHit.value.set(cx, cy);
      sky.uniforms.uHitOn.value = 1.1 + 0.2 * Math.sin(tt * 1.7);
      const pu = page.uniforms;
      if (at && hot && cold) {
        u.uTime.value = tt;
        u.uCam.value.copy(camera.position);
        u.uRun.value = reduced ? 2 : Math.min(2, (run += dt * 0.95));
        u.uCharge.value = 1 + 0.35 * power + flash * 0.8;
        u.uFlash.value = flash * 0.9;
        const reachX = unit * 0.75;
        const px = THREE.MathUtils.clamp((held && !goal ? p.x : lx) - cx, -reachX, reachX);
        const py = THREE.MathUtils.clamp((held && !goal ? p.y : ly) - cy, -unit * 0.9, unit * 1.1);
        u.uPos.value.set(cx - w / 2 + px, h / 2 - cy - py, unit * 0.36);
        const b = Math.max(power, p.on * 0.8) * 2.4;
        u.uPosCol.value.set(b * 0.55, b * 0.88, b * 1.05);
        stand(hot);
        heat.draw(camera, [hot.x, hot.y, hot.u, hot.turned ? Math.PI : 0]);
        stand(cold);
      }
      pu.uTri!.value.set(hot?.x ?? 0, hot?.y ?? -1e5, hot?.u ?? 1);
      pu.uTurn!.value = hot?.turned ? -1 : 1;
      sky.drift(renderer);
      bolts.draw(renderer);
      tri.group.visible = shown;
      renderer.setRenderTarget(storm);
      renderer.clear();
      renderer.render(solid, camera);
      renderer.setRenderTarget(named);
      renderer.setClearColor(0, 0);
      renderer.clear();
      let some = false;
      for (const [el, x] of words) {
        const b = el.getBoundingClientRect();
        x.mesh.visible = b.bottom > -40 && b.top < h + 40 && !el.closest("[data-solid]");
        if (!x.mesh.visible) continue;
        some = true;
        x.place(view);
      }
      if (some) renderer.render(writing, flat);

      const su = split.uniforms;
      for (let i = 0; i < KNOTS; i++) {
        const n = knots[i] ?? knots.at(-1)!;
        su.uKnot!.value[i].set(n.from, n.to, n.x);
      }
      for (let i = 0; i < HOLES; i++) {
        const b = holes[i]?.getBoundingClientRect();
        // from beyond the left edge, so that it is the page that opens and not a box on it
        const right = b ? b.right - view.left : 0;
        const wide = right > w * 0.9 ? w + 300 : right;
        su.uHole!.value[i].set(
          (wide - 300) / 2,
          b ? b.top - P.top + b.height / 2 : 0,
          (wide + 300) / 2,
          b ? b.height / 2 : 0,
        );
      }
      screen.render(renderer, split, splitAt);
      pu.tPhi!.value = liquid.field;
      pu.tBody!.value = liquid.body;
      screen.render(renderer, page, null);
    },
  });
  // the page under it moves when a product comes in
  const ro = new ResizeObserver(measure);
  ro.observe(o.page);
  find(".lv").forEach((el) => ro.observe(el));

  await loop.first;
  return {
    aim(el) {
      if (el === target) return;
      target = el;
      reach = 0;
      if (el) {
        flash = Math.max(flash, 0.4);
        run = -0.05;
      }
    },
    destroy() {
      loop.stop();
      ro.disconnect();
      [zap, liquid, heat, sky, bolts, storm, splitAt, named, split, page, screen, tile].forEach(
        (x) => x.dispose(),
      );
      [...behind.flat(), ...words.values(), tri, maps, renderer].forEach((x) => x.dispose());
    },
  };
}
