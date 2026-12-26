import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode, type RefObject } from "react";
import { Live } from "@/components/live/Live";
import { ContactClose, SiteFooter, SiteNav } from "@/components/site/Chrome";
import { Ground } from "@/components/site/Ground";
import { siteHead } from "@/components/site/head";
import { useScripted } from "@/components/site/hooks";
import { liveProjects, platformOf, word, Word } from "@/components/site/project";
import { early, useStage } from "@/components/site/useStage";
import { WorkText } from "@/components/site/WorkList";
import type { WorksDesign, WorksHandle } from "@/components/three/works-scene";
import type { Project } from "@/lib/projects-data";
import { trail } from "@/lib/trail";
import workCss from "@/styles/work.css?url";
import worksCss from "@/styles/works.css?url";

/* Trial Work pages, side by side with the one in use. Nothing links here but their own switch. */

const PAGES = [Sides, Stage, Struck];
const NAMES = ["Two sides", "One stage", "Struck out"];

const COUNT = `${Word(trail.length)} products, ${word(liveProjects.length)} of them live.`;

export const Route = createFileRoute("/works/$n")({
  loader: ({ params }) => {
    if (!NAMES[Number(params.n) - 1]) throw notFound();
  },
  head: () => {
    const head = siteHead({
      title: "Work, trial — DaarLabs",
      description: COUNT,
      path: "/projects",
      css: [workCss, worksCss],
    });
    return { ...head, meta: [...head.meta, { name: "robots", content: "noindex" }] };
  },
  component: Works,
});

const scene = early(() => import("@/components/three/works-scene"));

function Works() {
  const n = Number(Route.useParams().n);
  const Page = PAGES[n - 1]!;
  return (
    <>
      <Page key={n} />
      <nav className="ws-switch" aria-label="Trial Work pages">
        <Link to="/projects">Now</Link>
        {NAMES.map((name, i) => (
          <Link key={name} to="/works/$n" params={{ n: String(i + 1) }} title={name}>
            {i + 1}
          </Link>
        ))}
      </nav>
    </>
  );
}

/** Which side of the tear a product stands on: what it runs on. */
const sideOf = (p: Project) =>
  ({ iOS: "ios", "the web": "web", "iOS and the web": "both" })[platformOf(p)];
/** The prong that is for that side; what runs on both has two. */
const PRONG = { ios: "left", web: "right", both: "left right" } as Record<string, string>;

function useWorks(design: WorksDesign) {
  const root = useScripted<HTMLDivElement>();
  const page = useRef<HTMLElement>(null);
  const stage = useStage<WorksHandle>(async (canvas, reduced) =>
    (await scene()).mountWorks({ canvas, page: page.current!, design, reduced }),
  );
  return { design, root, page, ...stage };
}
type Works = ReturnType<typeof useWorks>;

function Frame({ w, close, children }: { w: Works; close?: boolean; children: ReactNode }) {
  const { handle } = w;
  // whatever is pointed at, or reached with the keyboard, is struck
  const aim = (e: { target: EventTarget }) =>
    handle.current?.aim((e.target as Element).closest("a[data-aim]"));
  return (
    <div className="dl wk ws" data-design={w.design} data-gl={w.gl} ref={w.root}>
      <SiteNav />
      <main
        id="main"
        tabIndex={-1}
        className="wk-page"
        ref={w.page}
        onPointerOver={(e) => e.pointerType === "mouse" && aim(e)}
        onPointerLeave={() => handle.current?.aim(null)}
        onFocus={(e) => e.target.matches(":focus-visible") && aim(e)}
        onBlur={() => handle.current?.aim(null)}
      >
        <div className="wk-behind" aria-hidden>
          <canvas className="wk-canvas" ref={w.canvasRef} />
        </div>
        {children}
      </main>
      {close && (
        <Ground over="heat">
          <SiteFooter />
        </Ground>
      )}
    </div>
  );
}

/** Which of the products is in the middle of the screen. */
function useAt(page: RefObject<HTMLElement | null>) {
  const [at, setAt] = useState(0);
  useEffect(() => {
    const items = [...page.current!.querySelectorAll(".ws-item")];
    const io = new IntersectionObserver(
      (es) => es.forEach((e) => e.isIntersecting && setAt(items.indexOf(e.target))),
      { rootMargin: "-49% 0px -50% 0px" },
    );
    items.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [page]);
  return at;
}

/** The names, in reach the whole way: links down the page, or the choice of what is on the stage. */
function Names({ at, pick }: { at: number; pick?: (i: number) => void }) {
  const ref = useRef<HTMLUListElement>(null);
  useEffect(() => {
    const ul = ref.current!;
    const a = ul.children[at] as HTMLElement;
    ul.scrollTo({ left: a.offsetLeft - ul.clientWidth / 2 + a.offsetWidth / 2 });
  }, [at]);
  const next = trail[(at + 1) % trail.length]!;
  return (
    <div className="wk-index">
      <div className="dl-wrap">
        <nav aria-label="Products">
          <ul ref={ref}>
            {trail.map((p, i) => (
              <li key={p.slug}>
                <a
                  href={`#${p.slug}`}
                  aria-current={at === i ? "true" : undefined}
                  onClick={(e) => {
                    if (!pick) return;
                    e.preventDefault();
                    pick(i);
                  }}
                >
                  {p.name}
                </a>
              </li>
            ))}
          </ul>
        </nav>
        {pick && (
          <button type="button" className="ws-next" onClick={() => pick((at + 1) % trail.length)}>
            <span>{next.name}</span>
            <ArrowRight aria-hidden />
            <span className="dl-sr">, next product</span>
          </button>
        )}
      </div>
    </div>
  );
}

const Item = ({ p, children }: { p: Project; children?: ReactNode }) => (
  <section
    id={p.slug}
    className="ws-item dl-wrap"
    data-on={sideOf(p)}
    data-seam
    aria-label={p.name}
  >
    <WorkText p={p} />
    {children}
    <Live p={p} />
  </section>
);

/**
 * iOS to the left of the trident and the web to the right, and the tear it stands in goes on down the
 * whole page: every product stands on the side it runs on, and the one that runs on both, across it.
 */
function Sides() {
  const w = useWorks("sides");
  const at = useAt(w.page);
  return (
    <Frame w={w} close>
      <section className="ws-hero" data-seam aria-label="Work">
        <h1 className="dl-sr">Work. {COUNT}</h1>
        {[
          { on: "ios", name: "iOS" },
          { on: "web", name: "Web" },
        ].map((s) => {
          const has = trail.filter((p) => [s.on, "both"].includes(sideOf(p)!));
          return (
            <div key={s.on} className="ws-side" data-on={s.on}>
              <ul>
                {has.map((p) => (
                  <li key={p.slug}>
                    <a href={`#${p.slug}`} data-aim={PRONG[sideOf(p)!]}>
                      {p.name}
                    </a>
                  </li>
                ))}
              </ul>
              <a
                className="ws-big"
                href={`#${has.find((p) => sideOf(p) === s.on)!.slug}`}
                data-aim={PRONG[s.on]}
              >
                <span data-word>{s.name}</span>
              </a>
            </div>
          );
        })}
        <i data-stand aria-hidden />
      </section>
      <div>
        <Names at={at} />
        {trail.map((p) => (
          <Item key={p.slug} p={p} />
        ))}
      </div>
      <div data-seam className="ws-end">
        <ContactClose />
      </div>
    </Frame>
  );
}

/** The same two sides, on one screen: the trident goes across, and opens the side of what is chosen. */
function Stage() {
  const w = useWorks("stage");
  const [at, setAt] = useState(0);
  const p = trail[at]!;
  useEffect(() => {
    const h = w.handle.current;
    if (w.gl !== "on" || !h) return;
    h.go(0);
    return strike(h, w.page.current!.querySelector(".ws-item"));
  }, [at, w.gl, w.handle, w.page]);
  return (
    <Frame w={w}>
      <h1 className="dl-sr">Work. {COUNT}</h1>
      <Names at={at} pick={setAt} />
      <div className="ws-one" data-on={sideOf(p)}>
        <Item key={p.slug} p={p} />
        <i data-stand aria-hidden />
      </div>
    </Frame>
  );
}

/** Its lightning goes to the fear a product is there to end, and strikes it out (Fear.tsx draws the stroke). */
function strike(h: WorksHandle, item: Element | null | undefined) {
  const fear = item?.querySelector<HTMLElement>(".dl-fear > span");
  if (!fear) return;
  const on = window.setTimeout(() => h.aim(fear), 480);
  const off = window.setTimeout(() => h.aim(null), 1250);
  return () => {
    window.clearTimeout(on);
    window.clearTimeout(off);
    h.aim(null);
  };
}

/** The trident comes down beside each product in turn, strikes out its fear, and the ground opens there. */
function Struck() {
  const w = useWorks("struck");
  const at = useAt(w.page);
  useEffect(() => {
    const h = w.handle.current;
    if (w.gl !== "on" || !h) return;
    h.go(at);
    return strike(h, w.page.current!.querySelectorAll(".ws-item")[at]);
  }, [at, w.gl, w.handle, w.page]);
  return (
    <Frame w={w} close>
      <h1 className="dl-sr">Work. {COUNT}</h1>
      <Names at={at} />
      {trail.map((p) => (
        <Item key={p.slug} p={p}>
          <i data-stand aria-hidden />
        </Item>
      ))}
      <ContactClose />
    </Frame>
  );
}
