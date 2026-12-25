import { createFileRoute } from "@tanstack/react-router";
import { ChevronDown } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Poster } from "@/components/site/Poster";
import { early, landed, useStage } from "@/components/site/useStage";
import { ContactClose, SiteFooter, SiteNav } from "@/components/site/Chrome";
import { Ground } from "@/components/site/Ground";
import { siteHead } from "@/components/site/head";
import { reducedMotion, useScripted } from "@/components/site/hooks";
import { liveProjects, word, Word } from "@/components/site/project";
import { CHOICES, shownOf, WorkList } from "@/components/site/WorkList";
import type { RiverHandle } from "@/components/three/river-scene";
import { projects } from "@/lib/projects-data";
import workCss from "@/styles/work.css?url";

const COUNT = `${Word(projects.length)} products, ${word(liveProjects.length)} of them live.`;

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
  /** The name being pointed at, and the product on screen, by their places in the list. */
  const [hover, setHover] = useState<number | null>(null);
  const [at, setAt] = useState(0);
  const { on: asked } = Route.useSearch();
  /** What the list is narrowed to. */
  const [tool, setTool] = useState<number | null>(() =>
    asked ? CHOICES.findIndex((c) => c.on === asked) : null,
  );
  const shown = shownOf(tool);
  const { canvasRef, gl, handle } = useStage<RiverHandle>(async (canvas, reduced) => {
    const { mountRiver } = await scene();
    const page = pageRef.current!;
    return mountRiver({
      canvas,
      reduced,
      page,
      spear: page.querySelector<HTMLElement>(".dl-poster img")!,
      settled: landed(),
      names: () => [...page.querySelectorAll<HTMLElement>(".wk-index a")],
      products: () => [...page.querySelectorAll<HTMLElement>(".wl-item > .lv")],
    });
  });
  useEffect(() => {
    if (gl === "on") handle.current?.aim(hover);
  }, [hover, gl, handle]);

  // once, as the page opens, it strikes the name of the product it stands beside
  useEffect(() => {
    if (gl !== "on" || reducedMotion()) return;
    const on = window.setTimeout(() => setHover((h) => h ?? 0), 900);
    const off = window.setTimeout(() => setHover((h) => (h === 0 ? null : h)), 1900);
    return () => {
      window.clearTimeout(on);
      window.clearTimeout(off);
    };
  }, [gl]);

  // the index says which one is on screen
  const indexRef = useRef<HTMLUListElement>(null);
  useEffect(() => {
    const items = [...pageRef.current!.querySelectorAll(".wl-item")];
    setAt(0);
    const io = new IntersectionObserver(
      (es) => es.forEach((e) => e.isIntersecting && setAt(items.indexOf(e.target))),
      { rootMargin: "-45% 0px -54% 0px" },
    );
    items.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [tool]);
  useEffect(() => {
    const ul = indexRef.current!;
    const a = ul.children[at] as HTMLElement | undefined;
    if (a) ul.scrollTo({ left: a.offsetLeft - ul.clientWidth / 2 + a.offsetWidth / 2 });
  }, [at]);

  return (
    <div className="dl wk" ref={rootRef} data-gl={gl}>
      <SiteNav />
      <main id="main" tabIndex={-1} className="wk-page" ref={pageRef}>
        <div className="wk-behind" aria-hidden>
          <canvas className="wk-canvas" ref={canvasRef} />
        </div>
        <div className="wk-stage" aria-hidden>
          <Poster gl={gl} ring={false} />
        </div>
        <section id="list" aria-labelledby="wk-h">
          <div className="wk-index">
            <div className="dl-wrap">
              <nav aria-label="Products">
                <ul ref={indexRef}>
                  {shown.map((p, i) => (
                    <li key={p.slug}>
                      <a
                        href={`#${p.slug}`}
                        aria-current={at === i ? "true" : undefined}
                        onPointerEnter={(e) => e.pointerType === "mouse" && setHover(i)}
                        onPointerLeave={() => setHover(null)}
                        onFocus={(e) => e.currentTarget.matches(":focus-visible") && setHover(i)}
                        onBlur={() => setHover(null)}
                      >
                        {p.name}
                      </a>
                    </li>
                  ))}
                </ul>
              </nav>
              <label className="wk-by">
                <span className="dl-sr">Show products by platform or tool</span>
                <select
                  value={tool ?? ""}
                  onChange={(e) => setTool(e.target.value === "" ? null : Number(e.target.value))}
                >
                  <option value="">All {word(projects.length)}</option>
                  {CHOICES.map((c, i) => (
                    <option key={c.name} value={i}>
                      {c.name}
                    </option>
                  ))}
                </select>
                <ChevronDown aria-hidden />
              </label>
            </div>
          </div>
          <div className="dl-wrap wl">
            <h1 id="wk-h" className="wl-title">
              <span className="dl-sr">Work. </span>
              {tool === null ? COUNT : `${Word(shown.length)} ${CHOICES[tool]!.held}.`}
            </h1>
            <WorkList shown={shown} />
          </div>
        </section>
        <ContactClose />
      </main>
      <Ground over="heat">
        <SiteFooter />
      </Ground>
    </div>
  );
}
