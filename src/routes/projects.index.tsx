import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { Poster } from "@/components/site/Poster";
import { early, landed, useStage } from "@/components/site/useStage";
import { ContactClose, SiteFooter, SiteNav } from "@/components/site/Chrome";
import { Ground } from "@/components/site/Ground";
import { siteHead } from "@/components/site/head";
import { reducedMotion, useScripted } from "@/components/site/hooks";
import { liveProjects, word, Word } from "@/components/site/project";
import { CHOICES, WorkList } from "@/components/site/WorkList";
import type { RiverHandle } from "@/components/three/river-scene";
import { projects } from "@/lib/projects-data";
import workCss from "@/styles/work.css?url";

const COUNT = `${Word(projects.length)} products, ${word(liveProjects.length)} of them live.`;
/** What the trident is for. */
const SAY = `${Word(projects.length)} everyday fears, and what I built to go after each one. ${Word(liveProjects.length)} are live.`;

export const Route = createFileRoute("/projects/")({
  // a way in can ask for one platform only: /projects?on=iOS
  validateSearch: (s: Record<string, unknown>): { on?: string } =>
    CHOICES.some((c) => c.on && c.on === s.on) ? { on: s.on as string } : {},
  head: () =>
    siteHead({
      title: "Work — DaarLabs",
      description: `${COUNT} Apps, web tools and research built by Aaditya Rana.`,
      path: "/projects",
      css: [workCss],
    }),
  component: Work,
});

const scene = early(() => import("@/components/three/river-scene"));

function Work() {
  const rootRef = useScripted<HTMLDivElement>();
  const pageRef = useRef<HTMLElement>(null);
  const stageRef = useRef<HTMLElement>(null);
  /** The one being pointed at. */
  const [hover, setHover] = useState<number | null>(null);
  /** The one the lightning has called out by itself. */
  const [called, setCalled] = useState<number | null>(null);
  const on = hover ?? called;
  /** The tool being followed down the river. */
  const { on: asked } = Route.useSearch();
  const [tool, setTool] = useState<number | null>(() =>
    asked ? CHOICES.findIndex((c) => c.on === asked) : null,
  );
  const { canvasRef, gl, handle } = useStage<RiverHandle>(async (canvas, reduced) => {
    const { mountRiver } = await scene();
    const page = pageRef.current!;
    return mountRiver({
      canvas,
      reduced,
      page,
      stage: stageRef.current!,
      settled: landed(),
      names: () => [...page.querySelectorAll<HTMLElement>(".wk-name")],
      products: () => [...page.querySelectorAll<HTMLElement>(".wl-item > .lv")],
    });
  });
  useEffect(() => {
    if (gl === "on") handle.current?.aim(on);
  }, [on, gl, handle]);

  // once round, each name is struck in turn; pointing at anything takes over for good
  const taken = useRef(false);
  useEffect(() => {
    if (gl !== "on" || reducedMotion()) return;
    let i = -1;
    const next = () => {
      if (taken.current) return;
      i++;
      setCalled(i < projects.length ? i : null);
      if (i < projects.length) timer = window.setTimeout(next, 1150);
    };
    let timer = window.setTimeout(next, 1700);
    return () => window.clearTimeout(timer);
  }, [gl]);

  const letGo = useRef<number | undefined>(undefined);
  const aim = (i: number | null) => {
    window.clearTimeout(letGo.current);
    taken.current = true;
    setCalled(null);
    // crossing from one name to the next shouldn't let the light drop
    if (i === null) letGo.current = window.setTimeout(() => setHover(null), 220);
    else setHover(i);
  };

  // past the first screen the nav stands on a ground of its own again
  useEffect(() => {
    const io = new IntersectionObserver(
      ([e]) => rootRef.current?.toggleAttribute("data-below", !e?.isIntersecting),
      { rootMargin: "-180px 0px 0px 0px" },
    );
    io.observe(stageRef.current!);
    return () => io.disconnect();
  }, [rootRef]);

  return (
    <div className="dl wk" ref={rootRef} data-gl={gl}>
      <SiteNav />
      <main id="main" tabIndex={-1} className="wk-page" ref={pageRef}>
        <div className="wk-behind" aria-hidden>
          <canvas className="wk-canvas" ref={canvasRef} />
        </div>
        <section
          className="wk-stage"
          ref={stageRef}
          data-aim={hover === null ? undefined : ""}
          aria-labelledby="wk-h"
        >
          <Poster gl={gl} ring={false} />
          <ul className="wk-names">
            {projects.map((p, i) => {
              const letters = [...p.name];
              return (
                <li key={p.slug}>
                  <Link
                    to="/projects/$slug"
                    params={{ slug: p.slug }}
                    viewTransition
                    className="wk-name"
                    data-on={on === i ? "" : undefined}
                    onPointerEnter={(e) => e.pointerType === "mouse" && aim(i)}
                    onPointerLeave={(e) => e.pointerType === "mouse" && aim(null)}
                    onFocus={(e) => e.currentTarget.matches(":focus-visible") && aim(i)}
                    onBlur={() => aim(null)}
                  >
                    <span className="wk-word" data-word>
                      <span className="dl-sr">{p.name}</span>
                      <span aria-hidden>
                        {letters.map((c, k) => (
                          <i
                            key={k}
                            style={{ "--i": i < 3 ? letters.length - 1 - k : k } as CSSProperties}
                          >
                            {c === " " ? "\u00a0" : c}
                          </i>
                        ))}
                      </span>
                    </span>
                    <span className="wk-fear">{p.fear}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
          <div className="wk-foot">
            <div className="wk-say">
              <h1 id="wk-h" data-on={on === null ? "" : undefined}>
                <span className="dl-sr">Work. </span>
                {SAY}
              </h1>
              {projects.map((p, i) => (
                <p key={p.slug} data-on={on === i ? "" : undefined} aria-hidden={on !== i}>
                  {p.line}
                </p>
              ))}
            </div>
            <a className="dl-btn" href="#list">
              See all {word(projects.length)}
            </a>
          </div>
        </section>
        <WorkList tool={tool} follow={setTool} />
        <ContactClose />
      </main>
      <Ground over="heat">
        <SiteFooter />
      </Ground>
    </div>
  );
}
