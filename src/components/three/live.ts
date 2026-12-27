import * as THREE from "three";

/* The loop every live scene runs on: full speed while it is on screen, still when it is not, and a
 * pixel ratio that steps down on a machine that can't keep up. */

export type Pointer = {
  /** Where it is, eased, in CSS pixels from the canvas's top left. */
  x: number;
  y: number;
  /** Where it is, raw. */
  rx: number;
  ry: number;
  /** How fast it is going, in pixels a second. */
  vx: number;
  vy: number;
  /** 0 when there is no pointer over the page, 1 when there is. */
  on: number;
  down: boolean;
  mouse: boolean;
};

export type LoopFrame = { dt: number; t: number; w: number; h: number; p: Pointer };

export function live(
  renderer: THREE.WebGLRenderer,
  canvas: HTMLCanvasElement,
  opts: {
    frame: (f: LoopFrame) => void;
    resize: (w: number, h: number, ratio: number) => void;
    maxRatio?: number;
    ease?: number;
  },
) {
  const p: Pointer = { x: 0, y: 0, rx: 0, ry: 0, vx: 0, vy: 0, on: 0, down: false, mouse: false };
  let w = 1;
  let h = 1;
  let over = false;
  let seen = false;
  // as many pixels as the screen has, up to a good deal more than 4K of them
  const most = () =>
    Math.min(window.devicePixelRatio || 1, opts.maxRatio ?? 2, Math.sqrt(12e6 / (w * h)));
  const least = () => Math.min(most(), most() > 1.5 ? 1.5 : 1);
  /** How much of that a machine that can't keep up is left with. */
  let share = 1;
  let ratio = 1;
  const size = () => {
    const b = canvas.getBoundingClientRect();
    w = Math.max(1, Math.round(b.width));
    h = Math.max(1, Math.round(b.height));
    ratio = Math.max(least(), most() * share);
    renderer.setPixelRatio(ratio);
    renderer.setSize(w, h, false);
    opts.resize(w, h, ratio);
  };
  size();
  p.rx = p.x = w / 2;
  p.ry = p.y = h * 0.4;

  const move = (e: PointerEvent) => {
    const b = canvas.getBoundingClientRect();
    p.rx = e.clientX - b.left;
    p.ry = e.clientY - b.top;
    p.mouse = e.pointerType === "mouse";
    if (!seen) {
      p.x = p.rx;
      p.y = p.ry;
      seen = true;
    }
    over = p.mouse || p.down;
  };
  const down = (e: PointerEvent) => {
    p.down = true;
    move(e);
  };
  const up = () => {
    p.down = false;
    if (!p.mouse) {
      over = false;
      seen = false;
    }
  };
  const leave = () => {
    over = false;
    seen = false;
  };
  window.addEventListener("pointermove", move, { passive: true });
  window.addEventListener("pointerdown", down, { passive: true });
  window.addEventListener("pointerup", up);
  window.addEventListener("pointercancel", up);
  document.documentElement.addEventListener("pointerleave", leave);

  const ro = new ResizeObserver(size);
  ro.observe(canvas);

  let shown: () => void = () => undefined;
  const first = new Promise<void>((done) => (shown = done));
  let raf = 0;
  let last = performance.now();
  let t = 0;
  let slow = 0;
  let visible = true;
  const io = new IntersectionObserver((all) => {
    // several can come at once: the last is how it stands now
    visible = !!all.at(-1)?.isIntersecting;
    if (visible && !raf) {
      last = performance.now();
      raf = requestAnimationFrame(tick);
    }
  });
  io.observe(canvas);

  function tick(now: number) {
    raf = visible ? requestAnimationFrame(tick) : 0;
    const real = (now - last) / 1000;
    last = now;
    const dt = Math.min(0.05, Math.max(0.001, real));
    t += dt;
    // a machine that keeps missing frames gets fewer pixels, not fewer frames
    // the first seconds don't count, the page is still loading; and it never gets so few that it is soft
    slow = t > 3 && real > 0.024 && real < 0.2 ? slow + 1 : Math.max(0, slow - 0.5);
    if (slow > 40 && ratio > least()) {
      share *= 0.8;
      slow = 0;
      size();
    }
    const k = 1 - Math.exp(-dt * (opts.ease ?? 14));
    const px = p.x;
    const py = p.y;
    p.x += (p.rx - p.x) * k;
    p.y += (p.ry - p.y) * k;
    p.vx += ((p.x - px) / dt - p.vx) * 0.4;
    p.vy += ((p.y - py) / dt - p.vy) * 0.4;
    p.on += ((over ? 1 : 0) - p.on) * (1 - Math.exp(-dt * 5));
    opts.frame({ dt, t, w, h, p });
    shown();
  }
  raf = requestAnimationFrame(tick);

  return {
    /** Done once there is something on the canvas. */
    first,
    /** Measure and lay out again: once a face has loaded, or the page has moved something. */
    refresh: size,
    /** Start and stop with the rest of the page. */
    stop() {
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerdown", down);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
      document.documentElement.removeEventListener("pointerleave", leave);
    },
  };
}

/**
 * A pass as something that stands in a scene, behind or in front of the rest. Drawn with the rest it
 * costs nothing extra; as a pass of its own over a smoothed target, the whole target is smoothed again.
 */
export function createSheet(material: THREE.Material, order = 0) {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute(
    "position",
    new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3),
  );
  const mesh = new THREE.Mesh(geo, material);
  mesh.frustumCulled = false;
  mesh.renderOrder = order;
  return mesh;
}

/**
 * Build everything a scene needs without holding the page up. Chrome now and then never says that a
 * program is done, with nothing wrong with it, and a scene that waits for the word never starts. So
 * what is still unsaid after a while is asked for outright, one at a time: that always answers.
 */
export async function compile(
  renderer: THREE.WebGLRenderer,
  scene: THREE.Object3D,
  camera: THREE.Camera,
) {
  let done = false;
  const all = renderer.compileAsync(scene, camera).then(() => void (done = true));
  const pause = (ms: number) => Promise.race([all, new Promise((r) => setTimeout(r, ms))]);
  const gl = renderer.getContext();
  await pause(silent.has(renderer) ? 200 : 2000);
  while (!done && !gl.isContextLost()) {
    const late = renderer.info.programs?.find((p) => !(p as unknown as Late).isReady());
    if (late) {
      silent.add(renderer);
      gl.getProgramParameter(late.program as WebGLProgram, gl.LINK_STATUS);
    }
    await pause(30);
  }
}
type Late = { isReady: () => boolean };
/** The ones it has happened to already, which needn't be waited for that long again. */
const silent = new WeakSet<THREE.WebGLRenderer>();

/**
 * Look up what every program that has been built takes. Left to its first draw, each one is asked
 * while the graphics are busy with the last, and the page waits every time.
 */
export const known = (renderer: THREE.WebGLRenderer) =>
  renderer.info.programs?.forEach((p) => {
    p.getUniforms();
    p.getAttributes();
  });

/** A full-screen pass. */
export function createPass() {
  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const mesh = createSheet(new THREE.Material());
  scene.add(mesh);
  return {
    render(
      renderer: THREE.WebGLRenderer,
      material: THREE.Material,
      target: THREE.WebGLRenderTarget | null,
    ) {
      mesh.material = material;
      renderer.setRenderTarget(target);
      renderer.render(scene, camera);
    },
    /**
     * Build a pass's program ahead of its first use, without holding the page up. Every pass needs
     * this: one that is first built as it is drawn stops the page, for a third of a second in Safari.
     */
    ready(renderer: THREE.WebGLRenderer, material: THREE.Material) {
      mesh.material = material;
      return compile(renderer, scene, camera);
    },
    dispose: () => mesh.geometry.dispose(),
  };
}

export const PASS_VERT = /* glsl */ `
varying vec2 vUv;
void main() { vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }`;

export const pass = (
  fragmentShader: string,
  uniforms: Record<string, THREE.IUniform>,
  extra = {},
) =>
  new THREE.ShaderMaterial({
    vertexShader: PASS_VERT,
    fragmentShader,
    uniforms,
    depthTest: false,
    depthWrite: false,
    ...extra,
  });

/** Two targets that take turns, for a simulation that reads its own last state. */
export function pingPong(w: number, h: number, options: THREE.RenderTargetOptions = {}) {
  const make = () =>
    new THREE.WebGLRenderTarget(w, h, {
      type: THREE.HalfFloatType,
      depthBuffer: false,
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      ...options,
    });
  let a = make();
  let b = make();
  return {
    get read() {
      return a;
    },
    get write() {
      return b;
    },
    swap() {
      [a, b] = [b, a];
    },
    dispose() {
      a.dispose();
      b.dispose();
    },
  };
}

export const NOISE_GLSL = /* glsl */ `
float hash11(float p) { p = fract(p * .1031); p *= p + 33.33; p *= p + p; return fract(p); }
float hash12(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * .1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
vec2 hash22(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * vec3(.1031, .1030, .0973)); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.xx + p3.yz) * p3.zy); }
float vnoise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(hash12(i), hash12(i + vec2(1, 0)), f.x), mix(hash12(i + vec2(0, 1)), hash12(i + vec2(1, 1)), f.x), f.y); }
float fbm(vec2 p) { float a = .5, s = 0.; for (int i = 0; i < 4; i++) { s += a * vnoise(p); p = p * 2.03 + 17.1; a *= .5; } return s; }
`;
