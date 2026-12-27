import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowUpRight } from "lucide-react";
import { useRef, type CSSProperties } from "react";
import { Live } from "@/components/live/Live";
import { ContactClose, SiteFooter, SiteNav } from "@/components/site/Chrome";
import { Ground } from "@/components/site/Ground";
import { siteHead } from "@/components/site/head";
import { useScripted } from "@/components/site/hooks";
import { liveProjects, vtName, word, Word } from "@/components/site/project";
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

/** How wide each name is set at a size of one, so that it can be as large as the page takes. */
const WIDE: Record<string, number> = {
  ridepool: 4.95,
  tabs: 2.67,
  taskflow: 5.27,
  liquid: 3.37,
  daarforce: 5.88,
  "suits-ai": 4.24,
};
const wide = (n: number) => ({ "--wide": n }) as CSSProperties;

/**
 * The trident stands before the word Work, and then each product stands where it stood, before its own
 * name, one to a screen. The ground turns over between them: the storm, the heat, the storm again.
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
        <section className="wk-screen wk-first" data-seam aria-label="Work" style={wide(3.16)}>
          <h1 className="wk-name">
            <span data-behind>Work</span>
            <span className="dl-sr">. {COUNT}</span>
          </h1>
          <i data-stand aria-hidden />
          <ul className="wk-list">
            {trail.map((p) => (
              <li key={p.slug}>
                <a href={`#${p.slug}`} data-aim="tip">
                  {p.name}
                </a>
              </li>
            ))}
          </ul>
        </section>
        {trail.map((p, i) => (
          <section
            key={p.slug}
            id={p.slug}
            className="wk-screen wk-item"
            style={wide(WIDE[p.slug] ?? 6)}
            data-on={i % 2 ? "storm" : "heat"}
            data-seam
            aria-label={p.name}
          >
            <h2 className="wk-name" data-ink>
              <span style={{ viewTransitionName: vtName(p) }}>{p.name}</span>
            </h2>
            <Live p={p} quiet />
            <div className="wk-foot">
              <p data-ink>{p.brief}</p>
              <Act p={p} />
            </div>
          </section>
        ))}
        <div data-seam data-on={trail.length % 2 ? "storm" : "heat"} className="wk-end">
          <ContactClose />
        </div>
      </main>
      <Ground over="heat">
        <SiteFooter />
      </Ground>
    </div>
  );
}

/** The ways into a product, or how far along it is. */
function Act({ p }: { p: Project }) {
  return (
    <div className="wk-act">
      <Link
        to="/projects/$slug"
        params={{ slug: p.slug }}
        viewTransition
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
  );
}
