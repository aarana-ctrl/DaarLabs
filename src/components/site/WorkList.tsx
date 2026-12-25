import { Link } from "@tanstack/react-router";
import { ArrowUpRight } from "lucide-react";
import type { CSSProperties, ReactNode } from "react";
import { Live } from "@/components/live/Live";
import { tools, trail } from "@/lib/trail";
import { Fear } from "./Fear";
import { platformOf, stateOf, vtName, word, Word } from "./project";

/** What the list can be narrowed to: what a product runs on, then what it is built with. */
export const CHOICES = [
  ...["iOS", "web"].map((on) => ({
    name: on === "web" ? "Web" : on,
    held: `for ${on === "web" ? "the web" : on}`,
    on,
    stops: trail.flatMap((p, i) => (platformOf(p).includes(on) ? [i] : [])),
  })),
  ...tools.map((t) => ({ ...t, held: `with ${t.name}`, on: "" })),
];

/**
 * The six products, each standing in the river that runs down the page (river-scene.ts), in an order
 * where every one shares its tools with the next. Following a tool leaves only the ones that use it.
 */
export function WorkList({
  tool,
  follow,
}: {
  tool: number | null;
  follow: (tool: number | null) => void;
}) {
  const held = tool === null ? null : CHOICES[tool]!;
  const stops = held ? held.stops : trail.map((_, i) => i);
  return (
    <section className="dl-wrap wl" id="list" aria-labelledby="wl-h">
      <div className="wl-head">
        <h2 id="wl-h" className="wl-title">
          {held ? `${Word(stops.length)} ${held.held}` : `All ${word(trail.length)}, working`}
        </h2>
        <div className="dl-choice" role="group" aria-label="Show products built with">
          <button type="button" aria-pressed={!held} onClick={() => follow(null)}>
            Everything
          </button>
          {CHOICES.map((t, i) => (
            <button key={t.name} type="button" aria-pressed={i === tool} onClick={() => follow(i)}>
              {t.name}
            </button>
          ))}
        </div>
        <p className="dl-sr" role="status">
          {stops.length} shown
        </p>
      </div>
      <ol className="wl-items">
        {stops.map((at, i) => {
          const p = trail[at]!;
          return (
            <Stop key={p.slug} i={i}>
              <div className="wl-text">
                <Fear>{p.fear}</Fear>
                <h3 className="wl-name">
                  <Link to="/projects/$slug" params={{ slug: p.slug }} viewTransition>
                    <span style={{ viewTransitionName: vtName(p) }}>{p.name}</span>
                  </Link>
                </h3>
                <p className="wl-line">{p.line}</p>
                <p className="wl-state" data-live={p.liveUrl ? "" : undefined}>
                  {stateOf(p)}
                </p>
                <p className="wl-stack">
                  <span className="dl-sr">Built in </span>
                  {p.stack.join(", ")}
                </p>
                <div className="wl-act">
                  <Link
                    to="/projects/$slug"
                    params={{ slug: p.slug }}
                    viewTransition
                    className="dl-btn dl-btn-primary"
                    aria-label={`Read the ${p.name} case study`}
                  >
                    Case study
                  </Link>
                  {p.liveUrl && (
                    <a
                      className="dl-btn"
                      href={p.liveUrl}
                      target="_blank"
                      rel="noreferrer noopener"
                    >
                      Open {p.name}
                      <ArrowUpRight aria-hidden />
                    </a>
                  )}
                  {p.url && (
                    <a
                      className="dl-btn"
                      href={p.url}
                      target="_blank"
                      rel="noreferrer noopener"
                      aria-label={`${p.name} source code`}
                    >
                      Source
                      <ArrowUpRight aria-hidden />
                    </a>
                  )}
                </div>
              </div>
              <Live p={p} />
            </Stop>
          );
        })}
      </ol>
    </section>
  );
}

/** One product, with the river on its side of the page. */
function Stop({ i, children }: { i: number; children: ReactNode }) {
  return (
    <li
      className="wl-item"
      data-side={i % 2 ? "right" : "left"}
      style={{ "--n": i } as CSSProperties}
    >
      {children}
    </li>
  );
}
