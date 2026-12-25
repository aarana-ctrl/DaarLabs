import * as THREE from "three";
import { createBolts } from "./bolts";
import { createHeat } from "./heat";
import { compile, createPass, known, live, NOISE_GLSL, pass } from "./live";
import { createSky } from "./sky";
// the very lines that draw the trident, to draw it with
import source from "./trident-live.ts?raw";
import {
  ART,
  createTrident,
  cutFor,
  damp,
  fitPixelCamera,
  loadTrident,
  pixelCamera,
} from "./trident-live";
import { createUnder } from "./under";
import { createWords } from "./words";

/*
 * The scenes for the trial home pages. In each, the shape of the picture is a fact about the work:
 *
 *   sides    the page is two halves because the work is for two things, iOS and the web
 *   under    the page is the design, and what the liquid lets through is the code that draws it
 */

export type Design = "sides" | "under";
/** Its middle on the screen, its width and its lean, in pixels and radians. */
export type Stand = [x: number, y: number, width: number, lean: number];

const SIDES = /* glsl */ `
uniform sampler2D tStorm, tHeat, tName; uniform vec2 uSize; uniform float uSeam, uTime;
varying vec2 vUv;
${NOISE_GLSL}
void main() {
  vec2 px = vUv * uSize;
  float d = px.x - uSeam + (fbm(vec2(px.y * .006, uTime * .05)) - .47) * 90. + (vnoise(vec2(px.y * .05, uTime * .12)) - .5) * 14.;
  vec3 storm = texture2D(tStorm, vUv).rgb, heat = texture2D(tHeat, vUv).rgb;
  // the sheet of heat lies on the storm: two burnt layers along its edge, and its shadow
  storm *= 1. - .75 * smoothstep(-70., -14., d);
  // the name lies under the tear as the page does, so a letter it runs through is in both colours
  float name = texture2D(tName, vUv).a;
  storm = mix(storm, vec3(.933, .957, .984), name);
  heat = mix(heat, vec3(.043, .012, .016), name);
  vec3 c = mix(storm, vec3(.2, .016, .035), smoothstep(-15., -13.8, d));
  c = mix(c, vec3(.56, .05, .047), smoothstep(-7.5, -6.3, d));
  c = mix(c, heat, smoothstep(-.6, .6, d));
  gl_FragColor = vec4(c, 1.);
}`;

/** What is under the design: the heat, with the source that draws it all printed across it. On the ground
    it is ink; on the trident it is what the steel is made of, lit by whatever light falls there. */
const CODE = /* glsl */ `
uniform sampler2D tText, tHeat, tSolo; uniform vec2 uSize; uniform float uRow, uTime;
varying vec2 vUv;
${NOISE_GLSL}
void main() {
  vec2 px = vec2(vUv.x, 1. - vUv.y) * uSize;
  vec4 t = texture2D(tText, vUv);
  vec3 c = texture2D(tHeat, vUv).rgb;
  vec4 s = texture2D(tSolo, vUv);
  float in_ = smoothstep(.35, .65, s.a), lum = dot(c, vec3(.3, .5, .2));
  // the line being run: a light that goes along each row in its own time
  float row = floor(px.y / uRow), at = fract(uTime * (.05 + .07 * hash12(vec2(row, 3.))) + hash12(vec2(row, 7.)));
  float back = at * 1.5 - .1 - vUv.x;
  float run = step(0., back) * exp(-back * 9.) * step(.55, hash12(vec2(row, 1.)));
  // on the ground
  vec3 ground = mix(c, c * vec3(.42, .3, .34), t.r * .62);
  ground = mix(ground, vec3(1., .86, .6), t.r * run * .85);
  // on the steel: hardly any metal between the letters, and each letter as bright as its place in the picture
  float tone = clamp(dot(s.rgb, vec3(.5, .3, .2)) * 1.7, 0., 1.);
  float vein = smoothstep(.5, .85, lum);
  vec3 hot = mix(vec3(.62, .09, .02), vec3(1., .4, .09), smoothstep(.06, .45, tone));
  hot = mix(hot, vec3(1., .93, .78), max(smoothstep(.5, .95, tone), run));
  vec3 steel = c * mix(.5, 1., vein);
  steel = mix(steel, hot, t.r * (1. - vein * .6) * (.35 + .65 * smoothstep(.02, .3, tone)));
  steel = mix(steel, vec3(.05, .008, .004), t.r * vein * .85);
  c = mix(ground, steel, in_);
  // round each part of the page, what it is
  c = mix(c, vec3(1., .95, .88), t.g);
  gl_FragColor = vec4(mix(c, vec3(.1, .012, .016), t.b), 1.);
}`;

/** How strongly each kind of thing in the source is printed: what is only said is fainter than what is done. */
const KIND =
  /(\/\*.*?\*\/|\/\/[^\n]*)|("[^"\n]*"|\b\d*\.?\d+\b|\b(?:const|let|return|export|function|import|from|if|for|new|void|vec2|vec3|vec4|float|uniform|varying|texture2D|smoothstep|mix)\b)/gs;

/** The source, set across the whole screen, and round the parts of the page what each one is. */
function createType(boxes: HTMLElement[]) {
  const canvas = document.createElement("canvas");
  // one long line of it, and how strongly each letter is printed
  let words = "";
  const weigh: number[] = [];
  const put = (text: string, k: number) => {
    const t = text.replace(/\s+/g, " ");
    words += t;
    for (let i = 0; i < t.length; i++) weigh.push(k);
  };
  let from = 0;
  for (const m of source.matchAll(KIND)) {
    put(source.slice(from, m.index), 0.72);
    put(m[0], m[1] ? 0.42 : 1);
    from = m.index + m[0].length;
  }
  put(source.slice(from), 0.72);
  let tex = new THREE.CanvasTexture(canvas);
  return {
    /** How tall a row of it is. */
    row: 15,
    get texture() {
      return tex;
    },
    draw(w: number, h: number, ratio: number, view: DOMRect) {
      canvas.width = Math.round(w * ratio);
      canvas.height = Math.round(h * ratio);
      const c = canvas.getContext("2d")!;
      c.scale(ratio, ratio);
      c.fillStyle = "#000";
      c.fillRect(0, 0, w, h);
      const size = w < 700 ? 9 : 11.5;
      const face = "ui-monospace, Menlo, Consolas, monospace";
      c.font = `600 ${size}px ${face}`;
      c.textBaseline = "middle";
      const wide = c.measureText("M").width;
      this.row = Math.round(size * 1.24);
      const cols = Math.ceil(w / wide);
      for (let y = 0, at = 0; y * this.row < h; y++, at = (at + cols) % (words.length - cols))
        for (let a = at; a < at + cols;) {
          let b = a + 1;
          while (b < at + cols && weigh[b] === weigh[a]) b++;
          c.fillStyle = `rgb(${Math.round(weigh[a]! * 255)} 0 0)`;
          c.fillText(words.slice(a, b), (a - at) * wide, (y + 0.55) * this.row);
          a = b;
        }
      c.font = `600 13px ${face}`;
      for (const el of boxes) {
        const b = el.getBoundingClientRect();
        if (!b.width) continue;
        const [x, y] = [b.left - view.left, b.top - view.top];
        const label = `<${el.tagName.toLowerCase()}> ${Math.round(b.width)} × ${Math.round(b.height)}`;
        const wide = c.measureText(label).width + 14;
        c.fillStyle = "#000";
        c.fillRect(x - 10, y - 10, b.width + 20, b.height + 20);
        c.strokeStyle = "#0f0";
        c.lineWidth = 1.5;
        c.strokeRect(x - 8, y - 8, b.width + 16, b.height + 16);
        c.fillStyle = "#0f0";
        c.fillRect(x - 8.75, y - 30, wide, 22);
        c.fillStyle = "#00f";
        c.fillText(label, x - 1, y - 18.5);
      }
      tex.dispose();
      tex = new THREE.CanvasTexture(canvas);
      tex.colorSpace = THREE.NoColorSpace;
      tex.generateMipmaps = false;
      tex.minFilter = THREE.LinearFilter;
    },
    dispose: () => tex.dispose(),
  };
}

export async function mountDesign(o: {
  canvas: HTMLCanvasElement;
  design: Design;
  stand: (w: number, h: number, narrow: boolean) => Stand;
  /** The two sides, where they are pointed at: the one that is opens up. */
  picks: HTMLElement[];
  /** The parts of the page that are marked up in the code under it. */
  boxes: HTMLElement[];
  /** The halves of the name, for the tear to run through. */
  name: HTMLElement[];
  reduced: boolean;
}) {
  const { canvas, design, reduced, picks } = o;
  const sides = design === "sides";
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: false,
    powerPreference: "high-performance",
  });
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
  renderer.autoClear = false;
  renderer.debug.checkShaderErrors = import.meta.env.DEV;
  const maps = await loadTrident(renderer);
  const metal = createTrident(maps, { depth: 0.075 });
  const camera = pixelCamera(1, 1);
  const flat = new THREE.OrthographicCamera(0, 1, 0, -1, -10, 10);
  const sky = createSky();
  const bolts = createBolts();
  const back = new THREE.Scene().add(sky.mesh);
  const solid = new THREE.Scene().add(metal.group, bolts.mesh);
  const screen = createPass();
  const drawn = new THREE.WebGLRenderTarget(1, 1, { samples: 4, depthBuffer: true });
  const uSize = { value: new THREE.Vector2(1, 1) };
  const uTime = { value: 0 };
  const heat = createHeat(renderer, metal, maps, sides);

  // two sides: the name by itself, coloured by whichever side of the tear it is on
  const words = o.name.map((el) => createWords(el, "#fff"));
  const writing = new THREE.Scene();
  words.forEach((x) => writing.add(x.mesh));
  const named = new THREE.WebGLRenderTarget(1, 1, { depthBuffer: false });
  const split = pass(SIDES, {
    tStorm: { value: drawn.texture },
    tHeat: { value: heat.texture },
    tName: { value: named.texture },
    uSize,
    uSeam: { value: 0 },
    uTime,
  });

  // underneath: the trident by itself, for the letters to take their light from
  const solo = new THREE.WebGLRenderTarget(1, 1, { depthBuffer: true });
  const inCode = new THREE.WebGLRenderTarget(1, 1, { depthBuffer: false });
  const type = sides ? null : createType(o.boxes);
  const code = pass(CODE, {
    tText: { value: null },
    tHeat: { value: heat.texture },
    tSolo: { value: solo.texture },
    uRow: { value: 15 },
    uSize,
    uTime,
  });
  const under = sides ? null : createUnder(renderer, metal, maps, drawn, inCode.texture, 1.4);

  await Promise.all([
    compile(renderer, solid, camera),
    compile(renderer, back, flat),
    screen.ready(renderer, sides ? split : code),
    sides && compile(renderer, writing, flat),
    sky.ready(renderer),
    bolts.ready(renderer),
    heat.ready(camera),
    under?.ready(camera),
  ]);
  known(renderer);

  const m = metal.uniforms;
  m.uKeyDir.value.set(-0.2, 0.9, 0.45);
  m.uKey.value.set(0.85, 1, 1.1);
  m.uRimL.value.set(0.3, 0.5, 0.65);
  m.uRimR.value.set(0.25, 0.44, 0.58);

  let at: Stand = [0, 0, 1, 0];
  let seam = 0.5;
  let run = 0;
  let due = 5;
  let flash = 0.6;
  let narrow = false;
  /** Which of the picks is being pointed at or stood on. */
  let over = -1;
  const find = (e: Event) => {
    over = picks.findIndex((x) => x.contains(e.target as Element));
  };
  document.addEventListener("pointerover", find);
  document.addEventListener("focusin", find);

  const loop = live(renderer, canvas, {
    maxRatio: 2,
    ease: 20,
    resize(w, h, ratio) {
      fitPixelCamera(camera, w, h);
      flat.right = w;
      flat.bottom = -h;
      flat.updateProjectionMatrix();
      const size = [Math.round(w * ratio), Math.round(h * ratio)] as const;
      drawn.setSize(...size);
      bolts.resize(w, h, ratio);
      sky.resize(w, h);
      heat.resize(w, h, ratio);
      under?.resize(w, h, ratio);
      uSize.value.set(w, h);
      const view = canvas.getBoundingClientRect();
      if (type) {
        solo.setSize(...size);
        inCode.setSize(...size);
        type.draw(w, h, ratio, view);
        code.uniforms.tText!.value = type.texture;
        code.uniforms.uRow!.value = type.row;
      } else {
        named.setSize(...size);
        words.forEach((x) => {
          x.draw(ratio);
          x.place(view);
        });
        renderer.setRenderTarget(named);
        renderer.setClearColor(0, 0);
        renderer.clear();
        renderer.render(writing, flat);
        renderer.setRenderTarget(null);
      }
      narrow = window.matchMedia("(max-width: 860px) and (max-aspect-ratio: 1/1)").matches;
      at = o.stand(w, h, narrow);
      // upright on a phone, the shaft would run through the words under it
      cutFor(narrow, m.uCut.value);
      maps.sharpen(at[2] * ART.w * ratio);
    },
    frame({ dt, t, w, h, p }) {
      const tt = reduced ? 2.2 : t;
      uTime.value = tt;
      if (!reduced && t > due) {
        due = t + 7.5;
        run = -0.05;
        flash = 0.7;
      }
      run = Math.min(2, run + dt * 0.95);
      flash = damp(flash, 0, 4, dt);
      const G = metal.group;
      G.rotation.order = "ZYX";
      const on = p.on > 0.05 && !reduced;
      G.rotation.x = damp(G.rotation.x, on ? (p.y / h - 0.5) * 0.2 : 0, 5, dt);
      G.rotation.y = damp(
        G.rotation.y,
        reduced ? 0 : on ? (p.x / w - 0.5) * 0.5 : Math.sin(t * 0.5) * 0.2,
        5,
        dt,
      );
      const [x, y, U, lean] = at;
      const bob = reduced ? 0 : Math.sin(t * 0.85) * 4;
      G.rotation.z = lean;
      G.scale.setScalar(U);
      G.position.set(x - w / 2, h / 2 - y - bob, 0);
      G.updateMatrixWorld();
      m.uUnit.value = U;
      const tips = (["left", "tip", "right"] as const).map((k) => metal.screen(k, camera, w, h));

      bolts.begin();
      const beat = Math.floor(t / 1.3);
      const phase = (t / 1.3) % 1;
      if (!reduced && t > 1 && phase < 0.25) {
        const [a, b] = beat % 2 ? [tips[0]!, tips[1]!] : [tips[1]!, tips[2]!];
        bolts.strike(a.x, a.y, b.x, b.y, t, {
          width: 1.3,
          jag: 0.16,
          forks: 2,
          seed: beat,
          power: 0.7 * (1 - phase * 0.6),
        });
      }

      m.uTime.value = tt;
      m.uCam.value.copy(camera.position);
      m.uRun.value = reduced ? 2 : run;
      m.uCharge.value = 1 + flash * 0.8;
      m.uFlash.value = flash * 0.5;
      m.uPos.value.set(p.x - w / 2, h / 2 - p.y, U * 0.42);
      const hand = p.on * 3.4;
      m.uPosCol.value.set(hand * 0.62, hand * 0.88, hand);

      const S = sky.uniforms;
      S.uTime.value = tt;
      S.uRing.value.set(x, y, h * 0.4);
      S.uArc.value.set(0, 0, 0);
      S.uFlash.value = flash;
      S.uHitOn.value = 0;
      S.uRain.value = reduced ? 0 : 1;
      sky.drift(renderer);
      bolts.draw(renderer);
      renderer.setRenderTarget(drawn);
      renderer.clear();
      renderer.render(back, flat);
      renderer.render(solid, camera);
      heat.draw(camera, at);

      if (sides) {
        // the side being chosen opens up
        const to = over === 0 ? 0.16 : over === 1 ? -0.16 : on ? (0.5 - p.x / w) * 0.2 : 0;
        seam = damp(seam, x / w + (narrow ? to * 0.8 : to), 4, dt);
        split.uniforms.uSeam!.value = seam * w;
        return screen.render(renderer, split, null);
      }
      renderer.setRenderTarget(solo);
      renderer.setClearColor(0, 0);
      renderer.clear();
      renderer.render(metal.group, camera);
      screen.render(renderer, code, inCode);
      under!.draw({
        dt,
        t: tt,
        w,
        h,
        camera,
        stand: at,
        tip: tips[1]!,
        hand: { x: p.rx, y: p.ry, on: p.on > 0.2 },
        open: true,
        reduced,
      });
    },
  });
  await loop.first;
  let gone = false;
  void document.fonts?.ready.then(() => {
    if (!gone) loop.refresh();
  });
  return {
    async destroy() {
      gone = true;
      loop.stop();
      document.removeEventListener("pointerover", find);
      document.removeEventListener("focusin", find);
      [under, type].forEach((x) => x?.dispose());
      [drawn, solo, inCode, named, code, split, heat, ...words].forEach((x) => x.dispose());
      [bolts, sky, screen, metal, maps, renderer].forEach((x) => x.dispose());
    },
  };
}
export type DesignHandle = Awaited<ReturnType<typeof mountDesign>>;
