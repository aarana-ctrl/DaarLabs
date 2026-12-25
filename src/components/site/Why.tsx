import { useState } from "react";
import { projects } from "@/lib/projects-data";
import { useSeen } from "./hooks";
import { POINTS, reached } from "./Points";
import { stateOf } from "./project";

const ART = {
  src: "/trident/art-1120.webp",
  srcSet: "/trident/art-560.webp 560w, /trident/art-1120.webp 1120w",
  sizes: "(max-width: 860px) 70vw, 560px",
  width: 1120,
  height: 2244,
  alt: "",
  loading: "lazy",
  crossOrigin: "anonymous",
} as const;

/**
 * What the trident is doing here. Its three points are the three things done for every product, so it
 * can be read like a gauge: pick a product and the points it has got through are lit.
 */
export function Why() {
  const ref = useSeen<HTMLElement>(0.45);
  const [at, setAt] = useState(() =>
    Math.max(
      projects.findIndex((p) => p.slug === "taskflow"),
      0,
    ),
  );
  const [held, setHeld] = useState<number | null>(null);
  const p = projects[at]!;
  const n = reached(p);
  const says = [
    p.fear,
    `${p.name}. ${p.line}`,
    p.liveUrl ? `${stateOf(p)}.` : `Not yet. ${stateOf(p)}.`,
  ];
  return (
    <section className="fo-why" aria-labelledby="fo-why" ref={ref}>
      <div className="dl-wrap fo-why-in">
        <div className="fo-why-art" data-held={held ?? undefined} aria-hidden>
          <div>
            <img {...ART} />
            {POINTS.map((name, i) => (
              <img
                {...ART}
                key={name}
                data-point={i}
                data-lit={i < n ? "" : undefined}
                data-now={held === i ? "" : undefined}
              />
            ))}
          </div>
        </div>
        <div className="fo-why-say">
          <h2 id="fo-why">Why a trident</h2>
          <p>
            Daar, <span lang="hi">डर</span>, is Hindi for fear. Everything here starts with one, and
            the three points are how I go at it.
          </p>
          <ol className="fo-points">
            {POINTS.map((name, i) => (
              <li
                key={name}
                data-lit={i < n ? "" : undefined}
                onPointerEnter={(e) => e.pointerType === "mouse" && setHeld(i)}
                onPointerLeave={() => setHeld(null)}
              >
                <h3>{name}</h3>
                <p key={p.slug}>{says[i]}</p>
              </li>
            ))}
          </ol>
          <div className="dl-choice" role="group" aria-label="Show the three points for">
            {projects.map((q, i) => (
              <button key={q.slug} type="button" aria-pressed={i === at} onClick={() => setAt(i)}>
                {q.name}
              </button>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
