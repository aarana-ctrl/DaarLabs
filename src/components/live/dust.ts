/*
 * TaskFlow's dust (Particles.swift): the count is nine hundred grains that part round a finger and flow
 * back, and a new number is blown out of the old one; a finished task leaves the screen as grains too.
 * Every length is in the app's points.
 */

const FONT = `system-ui, -apple-system, sans-serif`;
type Draw = (pen: CanvasRenderingContext2D) => void;

/** Points inside what is drawn, `step` apart. */
function points(w: number, h: number, step: number, draw: Draw) {
  const page = document.createElement("canvas");
  const k = 2;
  page.width = Math.ceil(w * k);
  page.height = Math.ceil(h * k);
  const pen = page.getContext("2d", { willReadFrequently: true })!;
  pen.scale(k, k);
  draw(pen);
  const { data } = pen.getImageData(0, 0, page.width, page.height);
  const out: [number, number][] = [];
  for (let y = 0; y < h; y += step)
    for (let x = 0; x < w; x += step)
      if (data[(Math.floor(y * k) * page.width + Math.floor(x * k)) * 4 + 3]! > 110)
        out.push([x, y]);
  return out;
}
const mix = <T>(all: T[]) => {
  for (let i = all.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [all[i], all[j]] = [all[j]!, all[i]!];
  }
  return all;
};
/** The canvas as fine as the glass it is on, its pen in the app's points. */
function pen(canvas: HTMLCanvasElement, w: number, h: number) {
  const k = Math.min(
    Math.max((canvas.getBoundingClientRect().width / w) * (window.devicePixelRatio || 1), 1),
    3,
  );
  const [pw, ph] = [Math.round(w * k), Math.round(h * k)];
  if (canvas.width !== pw || canvas.height !== ph) {
    canvas.width = pw;
    canvas.height = ph;
  }
  const p = canvas.getContext("2d")!;
  p.setTransform(k, 0, 0, k, 0, 0);
  p.clearRect(0, 0, w, h);
  return p;
}

/** The count's own room, and where its line stands in it; round it there is room to fly. */
const ROOM = { x: 70, y: 90, w: 330, h: 300 };
export const COUNT = ROOM;

export function createCount(canvas: HTMLCanvasElement, still: boolean) {
  const N = 900;
  const g = Array.from({ length: N }, () => ({
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    hx: 0,
    hy: 0,
    s: Math.random(),
  }));
  let frame = 0;
  let last = 0;
  let finger: { x: number; y: number } | null = null;
  let grain = "#9aa3ae";
  let shown = "";
  const paint = () => {
    const p = pen(canvas, ROOM.w, ROOM.h);
    for (const hot of [false, true]) {
      p.fillStyle = hot ? grain : "#fff";
      p.beginPath();
      for (const q of g) {
        if (q.s > 0.965 !== hot) continue;
        const r = 0.6 + q.s * 0.75;
        p.moveTo(q.x + r, q.y);
        p.arc(q.x, q.y, r, 0, 7);
      }
      p.fill();
    }
  };
  const tick = (ms: number) => {
    frame = 0;
    const dt = last ? Math.min(Math.max((ms - last) / 1000, 1 / 240), 1 / 30) : 1 / 60;
    last = ms;
    const drag = 0.88 ** (dt * 60);
    let moving = Boolean(finger);
    for (const q of g) {
      let ax = (q.hx - q.x) * 52;
      let ay = (q.hy - q.y) * 52;
      if (finger) {
        const dx = q.x - finger.x;
        const dy = q.y - finger.y;
        const d = Math.hypot(dx, dy) + 0.01;
        if (d < 52) {
          const f = ((1 - d / 52) * (5200 + 2600 * q.s)) / d;
          ax += dx * f;
          ay += dy * f;
        }
      }
      q.vx = (q.vx + ax * dt) * drag;
      q.vy = (q.vy + ay * dt) * drag;
      q.x += q.vx * dt;
      q.y += q.vy * dt;
      if (Math.abs(q.vx) + Math.abs(q.vy) > 2 || Math.abs(q.hx - q.x) + Math.abs(q.hy - q.y) > 0.6)
        moving = true;
    }
    paint();
    if (moving) frame = requestAnimationFrame(tick);
  };
  const wake = () => {
    if (frame) return;
    last = 0;
    frame = requestAnimationFrame(tick);
  };
  return {
    show(text: string, colour: string) {
      grain = colour;
      if (text === shown) return still ? paint() : wake();
      const homes = mix(
        points(ROOM.w, ROOM.h, 1.6, (p) => {
          p.translate(ROOM.x, ROOM.y + 108);
          if (text === "done") {
            p.lineWidth = 8;
            p.lineCap = p.lineJoin = "round";
            p.stroke(new Path2D("M10 -44 34 -14 82 -80"));
            return;
          }
          p.font = `300 124px ${FONT}`;
          p.letterSpacing = "-3.7px";
          p.fillText(text, 0, 0);
        }),
      );
      const start = !shown;
      shown = text;
      if (!homes.length) return;
      g.forEach((q, i) => {
        const [x, y] = homes[i % homes.length]!;
        q.hx = x + Math.random() * 1.2 - 0.6;
        q.hy = y + Math.random() * 1.2 - 0.6;
        if (still || start) {
          // the first is there already: it is what the page is read by
          q.x = q.hx;
          q.y = q.hy;
        } else {
          const way = Math.random() * 2 * Math.PI;
          const speed = 180 + Math.random() * 440;
          q.vx += Math.cos(way) * speed;
          q.vy += Math.sin(way) * speed - 120;
        }
      });
      if (still || start) paint();
      else wake();
    },
    touch(p: { x: number; y: number } | null) {
      if (still) return;
      finger = p;
      wake();
    },
    again() {
      if (shown) paint();
    },
    dispose() {
      cancelAnimationFrame(frame);
    },
  };
}

/** Words let go of the screen: they blow up and away from where they stood. */
export function blow(
  canvas: HTMLCanvasElement,
  text: string,
  at: { x: number; y: number; size: number; weight: number; accent: string },
) {
  const [w, h] = [402, 874];
  const from = mix(
    points(w, at.size * 1.5, at.size > 20 ? 1.7 : 1.3, (p) => {
      p.font = `${at.weight} ${at.size}px ${FONT}`;
      p.letterSpacing = at.size > 20 ? "-0.6px" : "0px";
      p.fillText(text, at.x, at.size * 1.1, w - at.x - 20);
    }),
  ).slice(0, 1100);
  const grains = from.map(([x, y]) => ({
    x,
    y: y + at.y - at.size * 0.72,
    vx: 60 + Math.random() * 230 + x * 0.25,
    vy: -40 - Math.random() * 190,
    s: Math.random(),
    // it goes from the left, as it is read
    wait: (x / w) * 0.3 + Math.random() * 0.12,
  }));
  let begun = 0;
  let last = 0;
  const tick = (ms: number) => {
    begun ||= ms;
    const t = (ms - begun) / 1000;
    const dt = Math.min(last ? (ms - last) / 1000 : 0, 1 / 30);
    last = ms;
    const p = pen(canvas, w, h);
    let left = false;
    for (const q of grains) {
      const own = t - q.wait;
      const fade = 1 - Math.max(own, 0) / (0.7 + q.s * 0.5);
      if (fade <= 0) continue;
      left = true;
      if (own > 0) {
        const swirl = Math.sin(q.y * 0.03 + t * 5 + q.s * 6) * 130;
        q.vx += (180 - q.vx * 0.9) * dt;
        q.vy += (swirl - 60 - q.vy * 0.7) * dt;
        q.x += q.vx * dt;
        q.y += q.vy * dt;
      }
      p.globalAlpha = Math.min(fade * 1.4, 1);
      p.fillStyle = q.s > 0.94 ? at.accent : "#fff";
      const r = 0.55 + q.s * 0.6;
      p.fillRect(q.x - r, q.y - r, r * 2, r * 2);
    }
    if (left && canvas.isConnected) requestAnimationFrame(tick);
    else p.clearRect(0, 0, w, h);
  };
  requestAnimationFrame(tick);
}
