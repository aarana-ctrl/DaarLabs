import { useState } from "react";
import { projects, VALUES } from "@/lib/projects-data";
import { useSeen } from "./hooks";

const ART = {
  src: "/trident/art-1120.webp",
  srcSet: "/trident/art-560.webp 560w, /trident/art-1120.webp 1120w",
  sizes: "(max-width: 860px) 70vw, 400px",
  width: 1120,
  height: 2244,
  alt: "",
  loading: "lazy",
  crossOrigin: "anonymous",
} as const;

type Spot = [x: number, y: number];
/** The room between the points and the words, in the units the lightning is drawn in. */
const W = 1360;
const H = 130;
/** From each point to under its own word. */
const RUNS: [Spot, Spot][] = [
  [
    [586, 150],
    [W / 6, 2],
  ],
  [
    [677, 101],
    [W / 2, 2],
  ],
  [
    [770, 150],
    [(W * 5) / 6, 2],
  ],
];

/** A line broken in the middle, and each half again, the same way every time. */
function crack([a, b]: [Spot, Spot], rough: number, seed: number) {
  const next = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647 - 0.5;
  };
  let line: Spot[] = [a, b];
  for (let k = 0, by = rough; k < 5; k++, by *= 0.56)
    line = line.flatMap((p, i) => {
      const q = line[i + 1];
      if (!q) return [p];
      const far = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1;
      const off = next() * by;
      return [
        p,
        [
          (p[0] + q[0]) / 2 + ((p[1] - q[1]) / far) * off,
          (p[1] + q[1]) / 2 + ((q[0] - p[0]) / far) * off,
        ],
      ];
    });
  return line;
}
const drawn = (line: Spot[]) =>
  "M" + line.map((p) => p.map((n) => n.toFixed(1)).join(" ")).join("L");

/** Each bolt, and the smaller ones that leave it on the way. */
const BOLTS = RUNS.map(([a, b], i) => {
  const main = crack([a, b], i === 1 ? 30 : 74, 77 + i * 31);
  const forks = [9, 17, 24].map((at, k) => {
    const [x, y] = main[at]!;
    const long = i === 1 ? 26 : 74 - k * 14;
    const way = Math.atan2(b[1] - a[1], b[0] - a[0]) + (k % 2 ? 0.62 : -0.55) * (i === 2 ? -1 : 1);
    return crack(
      [
        [x, y],
        [x + Math.cos(way) * long, y + Math.sin(way) * long],
      ],
      long * 0.3,
      11 + i * 7 + k * 13,
    );
  });
  return { main: drawn(main), forks: forks.map(drawn).join("") };
});

/**
 * What the trident is for. The name means fear, and three things answer it in every product here. They
 * are values, not steps: three points of one size, all of them always lit, each with its own word.
 */
export function Why() {
  const ref = useSeen<HTMLElement>(0.3);
  const [at, setAt] = useState(() =>
    Math.max(
      projects.findIndex((p) => p.slug === "taskflow"),
      0,
    ),
  );
  const [held, setHeld] = useState<number | null>(null);
  const p = projects[at]!;
  return (
    <section className="fo-why" aria-labelledby="fo-why" ref={ref}>
      <div className="dl-wrap fo-why-in" data-held={held ?? undefined}>
        <div className="fo-why-say">
          <h2 id="fo-why">
            Daar, <span lang="hi">डर</span>, is Hindi for fear.
          </h2>
          <p>Everything here answers it with the same three things.</p>
        </div>
        <ul className="fo-three">
          {VALUES.map((name, i) => (
            <li
              key={name}
              data-now={held === i ? "" : undefined}
              onPointerEnter={(e) => e.pointerType === "mouse" && setHeld(i)}
              onPointerLeave={() => setHeld(null)}
            >
              <h3>{name}</h3>
              <p key={p.slug}>{p.values[i]}</p>
            </li>
          ))}
        </ul>
        <svg
          className="fo-bolts"
          viewBox={`0 0 ${W} ${H}`}
          preserveAspectRatio="none"
          aria-hidden
          focusable="false"
        >
          {BOLTS.map(({ main, forks }, i) => (
            <g key={VALUES[i]} data-now={held === i ? "" : undefined}>
              <path d={main} />
              <path d={forks} />
              <path d={main} />
            </g>
          ))}
        </svg>
        <div className="fo-why-art" aria-hidden>
          <div>
            <img {...ART} />
            {VALUES.map((name, i) => (
              <img {...ART} key={name} data-point={i} data-now={held === i ? "" : undefined} />
            ))}
          </div>
        </div>
        <div className="fo-pick" role="group" aria-label="Show how each product does it">
          {projects.map((q, i) => (
            <button key={q.slug} type="button" aria-pressed={i === at} onClick={() => setAt(i)}>
              {q.name}
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}
