import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowUpRight } from "lucide-react";
import { useRef } from "react";
import { Live } from "@/components/live/Live";
import { ContactClose, SiteFooter, SiteNav } from "@/components/site/Chrome";
import { Ground } from "@/components/site/Ground";
import { siteHead } from "@/components/site/head";
import { useScripted } from "@/components/site/hooks";
import { liveProjects, platformOf, vtName, word, Word } from "@/components/site/project";
import { early, useStage } from "@/components/site/useStage";
import type { WorkHandle } from "@/components/three/work-scene";
import type { Project } from "@/lib/projects-data";
import { trail } from "@/lib/trail";
import workCss from "@/styles/work.css?url";

const COUNT = `${Word(trail.length)} products, ${word(liveProjects.length)} of them live.`;

export const Route = createFileRoute("/projects/")({
  head: () =>
    siteHead({
      title: "Work — DaarLabs",
      description: `${COUNT} Apps, web tools and research built by Aaditya Rana.`,
      path: "/projects",
      css: [workCss],
    }),
  component: Work,
});

const scene = early(() => import("@/components/three/work-scene"));

/** Which side of the tear a product stands on: what it runs on. */
const sideOf = (p: Project) =>
  ({ iOS: "ios", "the web": "web", "iOS and the web": "both" })[platformOf(p)]!;
/** The prong that is for that side; what runs on both has two. */
const PRONG = { ios: "left", web: "right", both: "left right" } as Record<string, string>;

const SIDES = [
  { on: "ios", name: "iOS" },
  { on: "web", name: "Web" },
].map((s) => ({ ...s, has: trail.filter((p) => [s.on, "both"].includes(sideOf(p))) }));

/**
 * iOS to the left of the trident and the web to the right, and the tear it stands in goes on down the
 * whole page: every product stands on the side it runs on, and the one that runs on both, across it.
 * Beside each only its name, what it is and the way in; the rest is in its case study.
 */
function Work() {
  const root = useScripted<HTMLDivElement>();
  const page = useRef<HTMLElement>(null);
  const { canvasRef, gl, handle } = useStage<WorkHandle>(async (canvas, reduced) =>
    (await scene()).mountWork({ canvas, page: page.current!, reduced }),
  );
  // whatever is pointed at, or reached with the keyboard, is struck
  const aim = (e: { target: EventTarget }) =>
    handle.current?.aim((e.target as Element).closest("a[data-aim]"));
  return (
    <div className="dl wk" data-gl={gl} ref={root}>
      <SiteNav />
      <main
        id="main"
        tabIndex={-1}
        className="wk-page"
        ref={page}
        onPointerOver={(e) => e.pointerType === "mouse" && aim(e)}
        onPointerLeave={() => handle.current?.aim(null)}
        onFocus={(e) => e.target.matches(":focus-visible") && aim(e)}
        onBlur={() => handle.current?.aim(null)}
      >
        <div className="wk-behind" aria-hidden>
          <canvas className="wk-canvas" ref={canvasRef} />
        </div>
        <section className="wk-hero" data-seam aria-label="Work">
          <h1 className="dl-sr">Work. {COUNT}</h1>
          {SIDES.map((s) => (
            <div key={s.on} className="wk-side" data-on={s.on}>
              <ul>
                {s.has.map((p) => (
                  <li key={p.slug}>
                    <a href={`#${p.slug}`} data-aim={PRONG[sideOf(p)]}>
                      {p.name}
                    </a>
                  </li>
                ))}
              </ul>
              <a
                className="wk-big"
                href={`#${s.has.find((p) => sideOf(p) === s.on)!.slug}`}
                data-aim={PRONG[s.on]}
              >
                <span data-word>{s.name}</span>
              </a>
            </div>
          ))}
          <i data-stand aria-hidden />
        </section>
        {trail.map((p) => (
          <section
            key={p.slug}
            id={p.slug}
            className="wk-item dl-wrap"
            data-on={sideOf(p)}
            data-seam
            aria-label={p.name}
          >
            <Text p={p} />
            <Live p={p} quiet />
          </section>
        ))}
        <div data-seam className="wk-end">
          <ContactClose />
        </div>
      </main>
      <Ground over="heat">
        <SiteFooter />
      </Ground>
    </div>
  );
}

function Text({ p }: { p: Project }) {
  const to = { to: "/projects/$slug", params: { slug: p.slug }, viewTransition: true } as const;
  return (
    <div className="wk-text">
      <h2 className="wk-name">
        <Link {...to}>
          <span style={{ viewTransitionName: vtName(p) }}>{p.name}</span>
        </Link>
      </h2>
      <p>{p.brief}</p>
      <div className="wk-act">
        <Link
          {...to}
          className="dl-btn dl-btn-primary"
          aria-label={`Read the ${p.name} case study`}
        >
          Case study
        </Link>
        {p.liveUrl ? (
          <a
            className="dl-btn"
            href={p.liveUrl}
            target="_blank"
            rel="noreferrer noopener"
            aria-label={`Open ${p.name}`}
          >
            Open
            <ArrowUpRight aria-hidden />
          </a>
        ) : (
          <p className="wk-state">{p.note}</p>
        )}
      </div>
    </div>
  );
}
