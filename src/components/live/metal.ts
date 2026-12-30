/*
 * TaskFlow's body of metal, as its iPhone app draws it: the app's own shader (LiquidMetal.swift), put
 * into WebGL. A core with one lobe swimming round it for each task that waits; finish one and it sheds
 * a drop, add one and a drop comes home. It draws only while it is in view and something has happened
 * lately; left alone it slows to a stop.
 */

export const FINISHES = [
  {
    name: "Chrome",
    says: "A clean silver mirror",
    accent: "#ff6a2b",
    grain: "#9aa3ae",
  },
  {
    name: "Black chrome",
    says: "A dark mirror; the lights stay white",
    accent: "#ff6a2b",
    grain: "#6e7480",
  },
  {
    name: "Black & purple",
    says: "Polished black stone with purple veins deep inside it. The app’s accent turns purple",
    accent: "#b07cff",
    grain: "#b07cff",
  },
  {
    name: "Black & blue",
    says: "Polished black stone with blue veins deep inside it. The app’s accent turns blue",
    accent: "#4d94ff",
    grain: "#4d94ff",
  },
  {
    name: "Black & red",
    says: "Polished black stone with red veins deep inside it. The app’s accent turns red",
    accent: "#ff3b30",
    grain: "#ff3b30",
  },
] as const;

/** The stage it is drawn on, in the app's points: its own height and how far it reaches up behind the title. */
const OWN = 340;
const ALL = OWN + 44;
const OFFSET = (0.12 * OWN) / ALL;
const LIFT = (0.12 * OWN - 22) / ALL;
const ZOOM = (1.26 * ALL) / OWN;
/** How long it keeps moving once nothing happens, in seconds. */
const PATIENCE = 14;

const VERTEX = `#version 300 es
out vec2 uv;
void main() {
  vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
  uv = p;
}`;

// smoothstep is undefined when its edges run backwards, and pow when its base is negative; Metal allows both
const FRAGMENT = `#version 300 es
precision highp float;
in vec2 uv;
out vec4 color;
uniform vec4 a; // resolution, time, drop
uniform vec4 b; // touch, how much of it, offset
uniform vec4 c; // level, finish, zoom, lobes
uniform vec4 d; // lift, -, ring, fade at the edges
uniform vec2 e; // the finish before, how far the new one has spread

float sq(float x) { return x * x; }
float ss(float p, float q, float x) {
  float t = clamp((x - p) / (q - p), 0.0, 1.0);
  return t * t * (3.0 - 2.0 * t);
}
float smin(float p, float q, float k) {
  float h = clamp(0.5 + 0.5 * (q - p) / k, 0.0, 1.0);
  return mix(q, p, h) - k * h * (1.0 - h);
}
float band(vec3 p, float t) {
  float ay = 0.5 * sin(t * 0.21), ax = 0.62 + 0.1 * sin(t * 0.33);
  float cy = cos(ay), sy = sin(ay), cx = cos(ax), sx = sin(ax);
  p = vec3(cy * p.x + sy * p.z, p.y, -sy * p.x + cy * p.z);
  p = vec3(p.x, cx * p.y + sx * p.z, -sx * p.y + cx * p.z);
  float r = 0.135 + 0.045 * sin(atan(p.y, p.x) - 0.9 + t * 0.16);
  return length(vec2(length(p.xy) - 0.56, p.z)) - r;
}
float map(vec3 p) {
  float t = a.z, L = c.x, ring = ss(0.0, 1.0, d.z);
  float m = length(p * vec3(1.0, 1.08, 1.0)) - 0.58;
  for (int i = 0; i < 4; i++) {
    float fi = float(i), w = clamp(c.w - fi, 0.0, 1.0);
    if (w < 0.001) continue;
    vec3 at = vec3(sin(t * 0.43 + fi * 1.7) * 0.52, cos(t * 0.37 + fi * 2.3) * 0.34, sin(t * 0.29 + fi) * 0.28) * (1.0 + 0.4 * L);
    float r = (0.27 + 0.05 * sin(t * 0.8 + fi * 2.0) + 0.06 * L) * w;
    m = smin(m, length(p - at) - r, 0.44 * w + 0.001);
  }
  if (ring > 0.001) m = mix(m, band(p, t), ring);
  if (b.z > 0.001) {
    float o = ss(0.0, 1.0, b.z);
    vec2 from = mix(b.xy * 0.12, b.xy / max(length(b.xy), 0.001) * 0.54, ring);
    m = smin(m, length(p - vec3(mix(from, b.xy, o), 0.2 * o)) - 0.25 * b.z, 0.6 * ss(0.0, 0.35, b.z) + 0.001);
  }
  if (a.w > 0.0) {
    float x = a.w * a.w, g = ss(0.0, 0.2, a.w);
    vec3 at = vec3(0.45 * g + x * 1.9, 0.30 * g + x * 2.2, 0.15 * g);
    m = smin(m, length(p - at) - 0.2 * (1.0 - a.w * 0.5) * g, 0.38 * (1.0 - a.w) * g + 0.001);
  }
  m += (0.01 + 0.02 * L) * sin(p.x * 9.0 + t * 1.4) * sin(p.y * 8.0 - t * 1.1);
  return m + 0.018 * L * sin(p.z * 13.0 + t * 3.0) * sin(p.x * 11.0 - t * 2.6);
}
vec3 normalAt(vec3 p) {
  const float h = 0.0012;
  const vec2 k = vec2(1.0, -1.0);
  return normalize(k.xyy * map(p + k.xyy * h) + k.yyx * map(p + k.yyx * h) + k.yxy * map(p + k.yxy * h) + k.xxx * map(p + k.xxx * h));
}
// a dark studio: a softbox overhead, a tall strip to the left, a cool rim to the right, a warm kick from
// below and a faint horizon
vec3 studio(vec3 r) {
  vec3 o = mix(vec3(0.035, 0.036, 0.04), vec3(0.42, 0.44, 0.48), ss(-0.35, 0.9, r.y));
  o += ss(0.25, 0.7, r.y) * ss(1.05, 0.2, abs(r.x + 0.1)) * 2.2;
  o += vec3(0.95, 0.97, 1.0) * ss(0.55, 0.9, -r.x) * ss(0.85, 0.05, abs(r.y - 0.1)) * 1.8;
  o += ss(0.6, 0.85, r.x) * ss(0.2, 0.6, r.y) * 1.4;
  o += vec3(0.55, 0.64, 0.8) * ss(0.7, 0.98, r.x) * 0.9;
  o += vec3(1.0, 0.46, 0.18) * ss(0.74, 0.98, -r.y) * ss(0.05, 0.85, r.x) * 1.8;
  o = mix(o, vec3(0.02), ss(-0.05, -0.45, r.y) * 0.75);
  return o + 0.55 * exp(-abs(r.y + 0.04) * 22.0);
}
vec3 stoneLights(vec3 r) {
  vec3 o = vec3(ss(0.8, 0.85, r.y) * ss(0.3, 0.25, abs(r.x + 0.1)) * 7.0);
  o += vec3(0.95, 0.97, 1.0) * ss(0.9, 0.93, -r.x) * ss(0.32, 0.27, abs(r.y - 0.12)) * 4.5;
  o += ss(0.78, 0.81, r.x) * ss(0.32, 0.36, r.y) * ss(0.62, 0.58, r.y) * 3.0;
  return o + 0.6 * exp(-abs(r.y + 0.04) * 60.0);
}
vec3 hash33(vec3 p) {
  p = vec3(dot(p, vec3(127.1, 311.7, 74.7)), dot(p, vec3(269.5, 183.3, 246.1)), dot(p, vec3(113.5, 271.9, 124.6)));
  return -1.0 + 2.0 * fract(sin(p) * 43758.5453123);
}
float gnoise(vec3 p) {
  vec3 i = floor(p), f = fract(p);
  vec3 w = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  const vec2 o = vec2(0.0, 1.0);
  return mix(mix(mix(dot(hash33(i), f), dot(hash33(i + o.yxx), f - o.yxx), w.x),
                 mix(dot(hash33(i + o.xyx), f - o.xyx), dot(hash33(i + o.yyx), f - o.yyx), w.x), w.y),
             mix(mix(dot(hash33(i + o.xxy), f - o.xxy), dot(hash33(i + o.yxy), f - o.yxy), w.x),
                 mix(dot(hash33(i + o.xyy), f - o.xyy), dot(hash33(i + o.yyy), f - o.yyy), w.x), w.y), w.z);
}
float veins(vec3 p, float spread) {
  float s = sin(a.z * 0.035), k = cos(a.z * 0.035);
  vec3 q = vec3(k * p.x + s * p.z, p.y, -s * p.x + k * p.z) * 1.15;
  q += vec3(0.8, 0.45, -0.6) * gnoise(q * 0.85 + 4.2);
  float x = gnoise(q * 1.42), y = gnoise(q * 3.8 + 9.1);
  return exp(-sq(x / (0.027 * spread))) + exp(-sq(y / (0.018 * spread))) * ss(0.24, 0.03, abs(x)) * 0.42;
}
vec3 finish(vec3 p, vec3 n, vec3 rd, float m) {
  float fres = pow(1.0 - clamp(dot(n, -rd), 0.0, 1.0), 5.0);
  vec3 r = reflect(rd, n);
  if (m < 1.5) {
    vec3 o = studio(r) * (0.85 + 0.7 * fres) * vec3(0.96, 0.97, 1.0);
    return m < 0.5 ? o : pow(o, vec3(1.55)) * 0.6 + vec3(0.16, 0.18, 0.22) * fres;
  }
  vec3 vein = vec3(0.85, 0.006, 0.018), hot = vec3(1.0, 0.1, 0.07);
  if (m < 2.5) { vein = vec3(0.38, 0.03, 0.92); hot = vec3(0.66, 0.36, 1.0); }
  else if (m < 3.5) { vein = vec3(0.01, 0.16, 0.92); hot = vec3(0.3, 0.56, 1.0); }
  vec3 rr = refract(rd, n, 0.667);
  float acc = 0.0, surf = 0.0;
  const float depths[5] = float[5](0.0, 0.035, 0.085, 0.155, 0.25);
  for (int k = 0; k < 5; k++) {
    float ds = depths[k], spread = 1.0 + ds * 10.0, v = veins(p + rr * ds, spread);
    acc += v * exp(-ds * 10.5) / spread;
    if (k == 0) surf = v;
  }
  float F = 0.04 + 0.96 * fres;
  float g = acc * mix(0.22, 1.0, ss(0.06, 0.75, acc));
  vec3 glow = vein * g * 1.6 + hot * ss(0.55, 1.0, surf) * 0.28;
  return stoneLights(r) * (F * 1.1 + 0.02) + fres * 0.1 + (1.0 - F) * (glow + vec3(0.0012, 0.0012, 0.0016) + vein * 0.005 * acc);
}
void main() {
  vec2 at = (uv - 0.5) * vec2(a.x / a.y, 1.0);
  at = (at - vec2(b.w, d.x)) * c.z;
  vec3 ro = vec3(0.0, 0.0, 4.4), rd = normalize(vec3(at, -2.2)), p = ro;
  color = vec4(0.0);
  float t = 0.0, close = 1e9;
  bool hit = false;
  if (b.z <= 0.001 && a.w <= 0.0) {
    // what misses a ball round all of it needn't be followed; what doesn't can start there
    float k = dot(ro, rd), h = k * k - dot(ro, ro) + sq(1.62 + 0.36 * c.x);
    if (h < 0.0) return;
    t = max(-k - sqrt(h), 0.0);
  }
  for (int i = 0; i < 80; i++) {
    p = ro + rd * t;
    float s = map(p);
    close = min(close, s);
    if (s < 0.0006) { hit = true; break; }
    t += s * 0.78;
    if (t > 8.5) break;
  }
  // it dissolves into the stage before the edge of the picture
  float fade = mix(1.0, ss(0.0, 0.1, uv.y) * ss(1.0, 0.94, uv.y), d.w);
  if (!hit) {
    // one pixel of the edge is let through, so that it is smooth
    color = vec4(exp(-close * 22.0) * 0.06 * fade);
    return;
  }
  vec3 n = normalAt(p);
  float m = c.y;
  if (e.y < 1.0) {
    // a new finish floods up through the body behind an uneven front
    float h = p.y + 0.3 * p.x + 0.13 * sin(p.x * 4.0 + 1.0) + 0.08 * sin(p.z * 5.0 + p.x * 7.0);
    float grain = fract(sin(dot(floor(gl_FragCoord.xy), vec2(12.9898, 78.233))) * 43758.5453);
    if (h - mix(-1.9, 1.9, ss(0.0, 1.0, e.y)) > 0.07 * (grain - 0.5)) m = e.x;
  }
  vec3 o = finish(p, n, rd, m) * (0.7 + 0.3 * clamp(map(p + n * 0.12) / 0.12, 0.0, 1.0));
  o = pow(max(o / (1.0 + o), 0.0), vec3(0.82));
  color = vec4(o, 1.0) * fade;
}`;

type State = { lobes: number; urgent: boolean; finish: number; ring: boolean; shown: boolean };
export type Metal = {
  set(next: Partial<State>): void;
  /** A finger on it, in shares of its picture; nothing once it lets go. */
  touch(at: { x: number; y: number } | null): void;
  /** A finished task leaves as a drop. */
  shed(): void;
  /** A new one comes home as one. */
  feed(): void;
  wake(): void;
  dispose(): void;
};

/** Null where it can't be drawn. `beads` are called for once, with a small picture of each finish. */
export function createMetal(
  canvas: HTMLCanvasElement,
  first: State,
  still: boolean,
  beads: (pictures: string[]) => void,
): Metal | null {
  const gl = canvas.getContext("webgl2", {
    antialias: false,
    depth: false,
    stencil: false,
    powerPreference: "low-power",
  });
  if (!gl) return null;
  const quick = gl.getExtension("KHR_parallel_shader_compile");
  const program = gl.createProgram();
  for (const [kind, text] of [
    [gl.VERTEX_SHADER, VERTEX],
    [gl.FRAGMENT_SHADER, FRAGMENT],
  ] as const) {
    const s = gl.createShader(kind)!;
    gl.shaderSource(s, text);
    gl.compileShader(s);
    gl.attachShader(program, s);
  }
  gl.linkProgram(program);
  gl.bindVertexArray(gl.createVertexArray());

  let want = first;
  let ready = false;
  let gone = false;
  let frame = 0;
  let last = 0;
  let clock = 3.4;
  let pace = 1;
  let until = 0;
  let lobes = first.lobes;
  let level = first.urgent ? 0.35 : 0;
  let ring = first.ring ? 1 : 0;
  let old = first.finish;
  let spread = 1;
  let drop = { at: -10, home: false };
  let finger: { x: number; y: number } | null = null;
  let pulled = [0.6, 0];
  let pull = 0;
  let near = false;
  let at: Record<"a" | "b" | "c" | "d" | "e", WebGLUniformLocation | null>;

  const size = () => {
    // what it covers on the glass, whatever it has been scaled by on the way there
    const w = canvas.getBoundingClientRect().width * Math.min(window.devicePixelRatio || 1, 2);
    const width = Math.round(Math.min(Math.max(w, 402), 1000));
    const height = Math.round((width * ALL) / 402);
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }
  };
  const paint = (dropped: number) => {
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.uniform4f(at.a, canvas.width, canvas.height, clock, dropped);
    gl.uniform4f(at.b, pulled[0]!, pulled[1]!, pull, OFFSET);
    gl.uniform4f(at.c, level, want.finish, ZOOM, lobes);
    gl.uniform4f(at.d, LIFT, 0, ring, 1);
    gl.uniform2f(at.e, old, spread);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
  /** The core alone, filling a small square, at a moment that shows the veins. */
  const smalls = () => {
    const px = 112;
    const out = document.createElement("canvas");
    out.width = out.height = px;
    const pen = out.getContext("2d")!;
    const pictures = FINISHES.map((_, i) => {
      gl.viewport(0, 0, px, px);
      gl.uniform4f(at.a, px, px, 6, 0);
      gl.uniform4f(at.b, 0, 0, 0, 0);
      gl.uniform4f(at.c, 0, i, 0.62, 0);
      gl.uniform4f(at.d, 0, 0, 0, 0);
      gl.uniform2f(at.e, 0, 1);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      pen.clearRect(0, 0, px, px);
      pen.drawImage(canvas, 0, canvas.height - px, px, px, 0, 0, px, px);
      return out.toDataURL();
    });
    beads(pictures);
  };

  const tick = (ms: number) => {
    frame = 0;
    if (gone || gl.isContextLost()) return;
    if (!ready) {
      if (quick && !gl.getProgramParameter(program, quick.COMPLETION_STATUS_KHR)) return next();
      if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
        console.warn("The metal can't be drawn", gl.getProgramInfoLog(program));
        return;
      }
      gl.useProgram(program);
      at = {
        a: gl.getUniformLocation(program, "a"),
        b: gl.getUniformLocation(program, "b"),
        c: gl.getUniformLocation(program, "c"),
        d: gl.getUniformLocation(program, "d"),
        e: gl.getUniformLocation(program, "e"),
      };
      ready = true;
      size();
      smalls();
      canvas.dataset.on = "";
    }
    const now = ms / 1000;
    // sixty a second is plenty, on faster screens too
    if (last && now - last < 0.0125) return next();
    const dt = last ? Math.min(now - last, 0.05) : 1 / 60;
    last = now;
    const awake = now < until;
    pace = awake ? Math.min(pace + dt * 2.5, 1) : Math.max(pace - dt * 0.6, 0);
    if (still) {
      lobes = want.lobes;
      level = want.urgent ? 0.35 : 0;
      ring = want.ring ? 1 : 0;
      spread = 1;
    } else {
      clock += dt * pace;
      const go = Math.min(dt * 2.2, 1);
      lobes += (want.lobes - lobes) * go;
      level += ((want.urgent ? 0.35 : 0) - level) * go;
      ring += ((want.ring ? 1 : 0) - ring) * go;
      spread = Math.min(spread + dt / 1.1, 1);
      if (finger) {
        const k = (4.4 / 2.2) * ZOOM;
        const to = [((finger.x - 0.5) * (402 / ALL) - OFFSET) * k, (0.5 - finger.y - LIFT) * k];
        // it stretches as far as it will hold together, and no further
        const far = Math.max(Math.hypot(to[0]!, to[1]!) / 1.05, 1);
        const f = Math.min(dt * 9, 1);
        pulled = pulled.map((v, i) => v + (to[i]! / far - v) * f);
        pull = Math.min(pull + dt * 4, 1);
      } else pull = Math.max(pull - dt * 2.2, 0);
    }
    const since = still ? 1 : Math.min((now - drop.at) / 1.25, 1);
    paint(since >= 1 ? 0 : drop.home ? 1 - since : since);
    const settled = pull <= 0 && spread >= 1 && since >= 1 && Math.abs(want.lobes - lobes) < 0.02;
    if (still || (settled && pace <= 0)) return;
    next();
  };
  const next = () => {
    if (!frame && near && want.shown && !document.hidden) frame = requestAnimationFrame(tick);
  };
  const wake = () => {
    until = performance.now() / 1000 + PATIENCE;
    if (!frame) last = 0;
    next();
  };
  const seen = new IntersectionObserver((all) => {
    near = all.at(-1)!.isIntersecting;
    if (near) wake();
  });
  seen.observe(canvas);
  const sized = new ResizeObserver(() => {
    if (!ready) return;
    size();
    wake();
  });
  sized.observe(canvas);
  document.addEventListener("visibilitychange", wake);

  return {
    set(to) {
      if (to.finish !== undefined && to.finish !== want.finish) {
        old = want.finish;
        spread = 0;
      }
      want = { ...want, ...to };
      wake();
    },
    touch(p) {
      finger = p;
      wake();
    },
    shed() {
      drop = { at: performance.now() / 1000, home: false };
      wake();
    },
    feed() {
      drop = { at: performance.now() / 1000, home: true };
      wake();
    },
    wake,
    dispose() {
      gone = true;
      cancelAnimationFrame(frame);
      seen.disconnect();
      sized.disconnect();
      document.removeEventListener("visibilitychange", wake);
      gl.deleteProgram(program);
      // given back at once, unless the same canvas is about to be drawn on again
      setTimeout(() => {
        if (!canvas.isConnected) gl.getExtension("WEBGL_lose_context")?.loseContext();
      });
    },
  };
}
