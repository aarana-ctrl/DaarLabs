import { Link } from "@tanstack/react-router";
import { ArrowUpRight } from "lucide-react";
import { useState } from "react";
import { projects, type Project, type ProjectCategory } from "@/lib/projects-data";
import { Pic } from "./Pic";
import { stateOf, vtName, word } from "./project";

type Filter = "All" | ProjectCategory;
const LABEL: Record<Filter, string> = {
  All: "Everything",
  iOS: "iOS",
  Web: "Web",
  Tool: "Tools",
  Research: "Research",
};
const filters = (Object.keys(LABEL) as Filter[]).filter(
  (f) => f === "All" || projects.some((p) => p.category === f),
);

/** Every product in full: its picture, what it is, what it's built in, and the ways into it. */
export function WorkList() {
  const [filter, setFilter] = useState<Filter>("All");
  const list = filter === "All" ? projects : projects.filter((p) => p.category === filter);
  return (
    <section className="dl-wrap wl" id="list" aria-labelledby="wl-h">
      <div className="wl-head">
        <h2 id="wl-h" className="wl-title">
          All {word(projects.length)}
        </h2>
        <div className="dl-choice" role="group" aria-label="Show">
          {filters.map((f) => (
            <button key={f} type="button" aria-pressed={f === filter} onClick={() => setFilter(f)}>
              {LABEL[f]}
            </button>
          ))}
        </div>
        <p className="dl-sr" role="status">
          {list.length} shown
        </p>
      </div>
      <ul className="wl-items">
        {list.map((p) => (
          <li key={p.slug} className="wl-item">
            <Link
              to="/projects/$slug"
              params={{ slug: p.slug }}
              viewTransition
              className="wl-pic"
              tabIndex={-1}
              aria-hidden
            >
              <Picture p={p} />
            </Link>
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
                  <a className="dl-btn" href={p.liveUrl} target="_blank" rel="noreferrer noopener">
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
          </li>
        ))}
      </ul>
    </section>
  );
}

function Picture({ p }: { p: Project }) {
  if (p.cover) return <Pic src={p.cover} alt="" sizes="(max-width: 860px) 92vw, 52vw" />;
  if (p.coverPhones)
    return (
      <span className="wl-phones">
        {p.coverPhones.map((src) => (
          <Pic key={src} src={src} alt="" sizes="200px" />
        ))}
      </span>
    );
  return (
    <span className="wl-none">
      <img src="/trident/art-560.webp" alt="" loading="lazy" decoding="async" />
      <span>No screens to show yet</span>
    </span>
  );
}
