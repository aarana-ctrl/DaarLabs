import { Link } from "@tanstack/react-router";
import { ArrowUpRight } from "lucide-react";
import { useLayoutEffect, useRef, type CSSProperties, type ReactNode } from "react";
import { Live } from "@/components/live/Live";
import { legs, listed, tools, trail } from "@/lib/trail";
import { stateOf, vtName, word, Word } from "./project";
import { way } from "./way";

/**
 * The route walked: it leaves the map and runs on down the page, and every stop on it is the product
 * itself, working. Following a tool leaves only the stops that use it.
 */
export function WorkList({
  tool,
  follow,
}: {
  tool: number | null;
  follow: (tool: number | null) => void;
}) {
  const held = tool === null ? null : tools[tool]!;
  const stops = held ? held.stops : trail.map((_, i) => i);
  return (
    <section className="dl-wrap wl" id="list" aria-labelledby="wl-h">
      <div className="wl-head">
        <h2 id="wl-h" className="wl-title">
          {held ? `${Word(stops.length)} with ${held.name}` : `All ${word(trail.length)}, working`}
        </h2>
        <div className="dl-choice" role="group" aria-label="Show products built with">
          <button type="button" aria-pressed={!held} onClick={() => follow(null)}>
            Everything
          </button>
          {tools.map((t, i) => (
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
          const next = stops[i + 1];
          const shared = next === at + 1 ? legs[at]! : held ? [held.name] : [];
          return (
            <Stop key={p.slug} i={i}>
              <span className="wl-dot" aria-hidden />
              <div className="wl-text">
                <p className="wl-state" data-live={p.liveUrl ? "" : undefined}>
                  {stateOf(p)}
                </p>
                <h3 className="wl-name">
                  <Link to="/projects/$slug" params={{ slug: p.slug }} viewTransition>
                    <span style={{ viewTransitionName: vtName(p) }}>{p.name}</span>
                  </Link>
                </h3>
                <p className="wl-line">{p.line}</p>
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
              {next !== undefined && (
                <>
                  <Leg n={i} />
                  <p className="wl-share">
                    {listed(shared)} {shared.length > 1 ? "carry" : "carries"} on to{" "}
                    {trail[next]!.name}
                  </p>
                </>
              )}
            </Stop>
          );
        })}
      </ol>
    </section>
  );
}

/** One stop. The leg out of it is torn open once, when the reader gets to it. */
function Stop({ i, children }: { i: number; children: ReactNode }) {
  const ref = useRef<HTMLLIElement>(null);
  useLayoutEffect(() => {
    const el = ref.current!;
    if (el.getBoundingClientRect().top > window.innerHeight) el.dataset.wait = "";
    const io = new IntersectionObserver(
      ([e]) => {
        el.toggleAttribute("data-near", Boolean(e?.isIntersecting));
        if (e?.isIntersecting && el.dataset.wait === "") el.dataset.wait = "over";
      },
      { rootMargin: "0px 0px -30% 0px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return (
    <li
      className="wl-item"
      ref={ref}
      data-side={i % 2 ? "right" : "left"}
      style={{ "--n": i } as CSSProperties}
    >
      {children}
    </li>
  );
}

/** The channel from one stop to the next: torn through the paper, with the storm running in it. */
function Leg({ n }: { n: number }) {
  const { path, bolts } = way(n);
  return (
    <svg className="wl-leg" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden>
      <path className="wl-shade" d={path} />
      <path className="wl-cut" d={path} />
      {bolts.map((d, i) => (
        <g key={i} className="wl-bolt">
          <path d={d} />
          <path d={d} />
        </g>
      ))}
    </svg>
  );
}
