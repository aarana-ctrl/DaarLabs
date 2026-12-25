import { Link } from "@tanstack/react-router";
import { ArrowUpRight } from "lucide-react";
import { Live } from "@/components/live/Live";
import type { Project } from "@/lib/projects-data";
import { tools, trail } from "@/lib/trail";
import { Fear } from "./Fear";
import { platformOf, stateOf, vtName } from "./project";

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

/** The products of one choice, or all of them. */
export const shownOf = (choice: number | null) =>
  choice === null ? trail : CHOICES[choice]!.stops.map((i) => trail[i]!);

/**
 * The products, each standing in the river that runs down the page (river-scene.ts), in an order
 * where every one shares its tools with the next. The first stands beside the trident.
 */
export function WorkList({ shown }: { shown: Project[] }) {
  return (
    <ol className="wl-items">
      {shown.map((p, i) => (
        <li key={p.slug} id={p.slug} className="wl-item" data-side={i % 2 ? "left" : "right"}>
          <div className="wl-text">
            <Fear>{p.fear}</Fear>
            <h2 className="wl-name">
              <Link to="/projects/$slug" params={{ slug: p.slug }} viewTransition>
                <span style={{ viewTransitionName: vtName(p) }}>{p.name}</span>
              </Link>
            </h2>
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
          <Live p={p} />
        </li>
      ))}
    </ol>
  );
}
