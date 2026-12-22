import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowUpRight } from "lucide-react";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { useStage } from "@/components/site/useStage";
import { useSteps } from "@/components/site/useSteps";
import { ContactClose, SiteFooter, SiteNav } from "@/components/site/Chrome";
import { SITE_FONT, siteHead } from "@/components/site/head";
import { useScripted } from "@/components/site/hooks";
import { liveProjects, stateOf, word, Word } from "@/components/site/project";
import { cardOf } from "@/components/site/studio";
import type { WorkHandle } from "@/components/three/work-scene";
import { projects } from "@/lib/projects-data";
import workCss from "@/styles/work.css?url";

const COUNT = `${Word(projects.length)} products, ${word(liveProjects.length)} of them live.`;

export const Route = createFileRoute("/projects/")({
  head: () =>
    siteHead({
      title: "Work — DaarLabs",
      description: `${COUNT} Apps, web tools and research built by Aaditya Rana.`,
      css: [workCss],
    }),
  component: Work,
});

function Work() {
  const rootRef = useScripted<HTMLDivElement>();
  const stageRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const ringRef = useRef<SVGSVGElement>(null);
  const [hover, setHover] = useState<number | null>(null);
  // the first stop is the whole set; each one after it is a product
  const { trackRef, step, go } = useSteps<HTMLElement>(projects.length + 1);
  const on = hover ?? (step > 0 ? step - 1 : null);
  const { canvasRef, gl, handle } = useStage<WorkHandle>(async (canvas, reduced) => {
    const [{ mountWork }] = await Promise.all([
      import("@/components/three/work-scene"),
      document.fonts?.load("800 150px Geologica").catch(() => undefined),
    ]);
    return mountWork({
      canvas,
      reduced,
      stage: stageRef.current!,
      names: () => [...(listRef.current?.querySelectorAll<HTMLElement>(".wk-name") ?? [])],
      ring: ringRef.current,
      cards: projects.map(cardOf),
      font: SITE_FONT,
    });
  });
  useEffect(() => {
    if (gl === "on") handle.current?.aim(on);
  }, [on, gl, handle]);

  const letGo = useRef<number | undefined>(undefined);
  const aim = (i: number | null) => {
    window.clearTimeout(letGo.current);
    // crossing from one name to the next shouldn't let the light drop
    if (i === null) letGo.current = window.setTimeout(() => setHover(null), 220);
    else setHover(i);
  };

  return (
    <div className="dl wk" ref={rootRef}>
      <SiteNav />
      <main id="main" tabIndex={-1}>
        <section
          className="wk-track"
          ref={trackRef}
          data-gl={gl}
          style={{ "--n": projects.length } as CSSProperties}
          aria-labelledby="wk-h"
        >
          <div
            className="wk-stage"
            ref={stageRef}
            data-gl={gl}
            data-aim={on === null ? undefined : on < 3 ? "left" : "right"}
          >
            <img className="wk-still" src="/trident/still.webp" alt="" />
            <canvas className="wk-canvas" ref={canvasRef} aria-hidden />
            <svg className="wk-ring" ref={ringRef} viewBox="0 0 72 72" aria-hidden>
              <circle cx="36" cy="36" r="30" pathLength={1} transform="rotate(-90 36 36)" />
            </svg>
            <ul className="wk-names" ref={listRef}>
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
                      onFocus={(e) => {
                        if (e.currentTarget.matches(":focus-visible")) go(i + 1, "instant");
                      }}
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
                      <span className="wk-state">{stateOf(p)}</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
            <div className="wk-ticks" aria-hidden>
              {projects.map((p, i) => (
                <i key={p.slug} data-on={on === i ? "" : undefined} />
              ))}
            </div>
            <div className="wk-foot">
              <div className="wk-say">
                <h1 id="wk-h" data-on={on === null ? "" : undefined}>
                  <span className="dl-sr">Work. </span>
                  {COUNT} Scroll to go through them
                  <span className="wk-mouse">, or point at one</span>.
                </h1>
                {projects.map((p, i) => (
                  <p key={p.slug} data-on={on === i ? "" : undefined} aria-hidden={on !== i}>
                    {p.line}
                  </p>
                ))}
              </div>
              <div className="wk-side">
                <div className="wk-rest" data-on={on === null ? "" : undefined}>
                  <span>Press and hold to charge it</span>
                  <Link to="/projects/all" viewTransition className="dl-link">
                    See them as a list
                  </Link>
                </div>
                {projects.map((p, i) => (
                  <div
                    key={p.slug}
                    className="wk-acts"
                    data-on={on === i ? "" : undefined}
                    inert={on !== i}
                  >
                    <Link
                      to="/projects/$slug"
                      params={{ slug: p.slug }}
                      viewTransition
                      className="dl-btn dl-btn-primary"
                    >
                      Read the case study
                    </Link>
                    {p.liveUrl && (
                      <a className="dl-btn" href={p.liveUrl} target="_blank" rel="noreferrer">
                        Open {p.name}
                        <ArrowUpRight aria-hidden />
                      </a>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>
        <ContactClose />
      </main>
      <SiteFooter />
    </div>
  );
}
