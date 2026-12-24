import { Link } from "@tanstack/react-router";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import type { TrailHandle } from "@/components/three/trail-scene";
import { legs, listed, tools, trail } from "@/lib/trail";
import { stateOf, word } from "./project";
import { early, useStage } from "./useStage";

const scene = early(() => import("@/components/three/trail-scene"));

/** Where each stop stands, as shares of the map: three to a side of the trident, up and down. */
const AT: [number, number][] = [
  [8.5, 63],
  [21.5, 40],
  [33.5, 63],
  [67, 40],
  [78.5, 63],
  [90, 40],
];
const LAST = trail.length - 1;
const NARROW = "(max-width: 860px)";

type Pick = { tool?: number; stop?: number } | null;

/** The six products as one route, each sharing its tools with the next. */
export function ProjectMap({
  held,
  follow,
}: {
  /** The tool that was pressed and stays. */
  held: number | null;
  follow: (tool: number | null) => void;
}) {
  const rootRef = useRef<HTMLElement>(null);
  const [open, setOpen] = useState(false);
  /** What is pointed at. */
  const [hover, setHover] = useState<Pick>(null);
  const pick: Pick = hover ?? (held === null ? null : { tool: held });
  const { canvasRef, gl, handle } = useStage<TrailHandle>(async (canvas, reduced) => {
    const root = rootRef.current!;
    const { mountTrail } = await scene();
    return mountTrail({
      canvas,
      reduced,
      stops: [...root.querySelectorAll<HTMLElement>(".tr-dot")],
      words: () => [...root.querySelectorAll<HTMLElement>(".tr-stop a, .tr-leg")],
      down: () => window.matchMedia(NARROW).matches,
      stand: (w, h) => {
        if (!window.matchMedia(NARROW).matches) {
          const U = Math.min(h * 0.42, w * 0.29);
          return [w / 2, h * 0.12 + U * 0.745, U];
        }
        const U = Math.min(w * 0.64, 320);
        const top = root.querySelector(".tr-foot")!.getBoundingClientRect().top;
        return [w * 0.77, top - canvas.getBoundingClientRect().top - U * 0.62, U];
      },
      opened: () => setOpen(true),
    });
  }, true);

  const tool = pick?.tool === undefined ? null : tools[pick.tool]!;
  const stop = pick?.stop ?? null;
  const from = tool ? tool.stops[0]! : stop === null ? 0 : Math.max(0, stop - 1);
  const to = tool ? tool.stops.at(-1)! : stop === null ? LAST : Math.min(LAST, stop + 1);
  useEffect(() => {
    if (gl === "on") handle.current?.show(from, to, stop, stop ?? from);
  }, [gl, handle, from, to, stop]);

  const say = tool
    ? `${tool.name} runs through ${listed(tool.stops.map((i) => trail[i]!.name))}.`
    : stop !== null
      ? trail[stop]!.line
      : "Every stop shares its tools with the next. Pick a tool to follow it.";
  const lit = (i: number) => i >= from && i <= to;

  return (
    <section
      className="tr"
      id="map"
      ref={rootRef}
      data-gl={gl}
      data-open={open || gl === "off" ? "" : undefined}
      data-pick={pick ? "" : undefined}
      aria-labelledby="tr-h"
    >
      <canvas className="tr-canvas" ref={canvasRef} aria-hidden />
      <div className="dl-shore" aria-hidden />
      <Drawn />
      <h2 id="tr-h" className="tr-title">
        One route through all {word(trail.length)}
      </h2>
      <div className="tr-foot">
        <div className="tr-tools" role="group" aria-label="Follow a tool">
          {tools.map((x, i) => (
            <button
              key={x.name}
              type="button"
              aria-pressed={held === i}
              onClick={() => {
                setHover(null);
                follow(held === i ? null : i);
              }}
              onPointerEnter={(e) => e.pointerType === "mouse" && setHover({ tool: i })}
              onPointerLeave={(e) => e.pointerType === "mouse" && setHover(null)}
            >
              {x.name}
            </button>
          ))}
        </div>
        <p className="tr-say">{say}</p>
      </div>
      <ol className="tr-stops">
        {trail.map((p, i) => {
          const [x, y] = AT[i] ?? [50, 50];
          return (
            <li
              key={p.slug}
              className="tr-stop"
              data-side={x < 50 ? "left" : "right"}
              data-high={y < 50 ? "" : undefined}
              data-lit={lit(i) ? "" : undefined}
              style={{ "--x": `${x}%`, "--y": `${y}%`, "--n": i } as CSSProperties}
            >
              <span className="tr-dot" aria-hidden />
              <Link
                to="/projects/$slug"
                params={{ slug: p.slug }}
                viewTransition
                onPointerEnter={(e) => e.pointerType === "mouse" && setHover({ stop: i })}
                onPointerLeave={(e) => e.pointerType === "mouse" && setHover(null)}
                onFocus={(e) => e.currentTarget.matches(":focus-visible") && setHover({ stop: i })}
                onBlur={() => setHover(null)}
              >
                <span className="tr-name">{p.name}</span>
                <span className="tr-state">{stateOf(p)}</span>
              </Link>
              {legs[i] && (
                <span
                  className="tr-leg"
                  data-lit={i >= from && i < to ? "" : undefined}
                  style={leg(i)}
                >
                  <span aria-hidden>
                    {legs[i]!.map((t) => (
                      <span key={t}>{t}</span>
                    ))}
                  </span>
                  <span className="dl-sr">
                    Shares {listed(legs[i]!)} with {trail[i + 1]!.name}
                  </span>
                </span>
              )}
            </li>
          );
        })}
      </ol>
    </section>
  );
}

/** Where a leg's tools are written: beside the middle of it, or past the trident on the one that crosses it. */
function leg(i: number) {
  const a = AT[i]!;
  const b = AT[i + 1]!;
  const over = a[0] < 50 && b[0] > 50;
  const x = over ? b[0] - 6 : (a[0] + b[0]) / 2;
  const y = over ? b[1] + 4 : (a[1] + b[1]) / 2;
  return { "--lx": `${x}%`, "--ly": `${y}%` } as CSSProperties;
}

/** The route as a plain line, for where the scene can't run. */
function Drawn() {
  const d = AT.map(([x, y], i) => {
    if (!i) return `M${x} ${y}`;
    const [px, py] = AT[i - 1]!;
    const m = (px + x) / 2;
    return `C${m} ${py} ${m} ${y} ${x} ${y}`;
  }).join("");
  return (
    <div className="tr-drawn" aria-hidden>
      <svg viewBox="0 0 100 100" preserveAspectRatio="none">
        <path d={d} vectorEffect="non-scaling-stroke" />
      </svg>
    </div>
  );
}
