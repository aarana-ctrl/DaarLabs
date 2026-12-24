import { Link } from "@tanstack/react-router";
import type { Project } from "@/lib/projects-data";
import { legs, listed, trail } from "@/lib/trail";
import { Pic } from "./Pic";
import { vtName } from "./project";

/** The end of a case study: the next stop on the route, what carries over to it, and the whole way. */
export function Onward({ from }: { from: Project }) {
  const here = trail.findIndex((p) => p.slug === from.slug);
  const at = (here + 1) % trail.length;
  const next = trail[at]!;
  const shared = legs[here];
  return (
    <section className="cs-on" aria-labelledby="cs-on">
      <Link to="/projects/$slug" params={{ slug: next.slug }} viewTransition className="cs-next">
        <div className="dl-wrap cs-next-in">
          <h2 id="cs-on">
            {shared
              ? `${listed(shared)} ${shared.length > 1 ? "carry" : "carries"} on to`
              : "Back to the start of the route"}
          </h2>
          <span className="cs-name">
            <span style={{ viewTransitionName: vtName(next) }}>{next.name}</span>
          </span>
          <p className="cs-next-line">{next.line}</p>
        </div>
        {next.cover && <Pic className="cs-next-pic" src={next.cover} alt="" sizes="540px" />}
      </Link>
      <nav className="dl-wrap cs-way" aria-label="The route through the work">
        <ol>
          {trail.map((p, i) => (
            <li key={p.slug} data-next={shared && i === at ? "" : undefined}>
              <Link
                to="/projects/$slug"
                params={{ slug: p.slug }}
                viewTransition
                aria-current={i === here ? "page" : undefined}
              >
                {p.name}
              </Link>
            </li>
          ))}
        </ol>
      </nav>
    </section>
  );
}
