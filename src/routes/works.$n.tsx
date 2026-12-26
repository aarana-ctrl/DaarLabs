import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { ArrowUpRight } from "lucide-react";
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { Live, warm } from "@/components/live/Live";
import { ContactClose, SiteFooter, SiteNav } from "@/components/site/Chrome";
import { Ground } from "@/components/site/Ground";
import { siteHead } from "@/components/site/head";
import { reducedMotion, useScripted } from "@/components/site/hooks";
import { liveProjects, word, Word } from "@/components/site/project";
import { early, useStage } from "@/components/site/useStage";
import type { WorksHandle } from "@/components/three/works-scene";
import type { Project } from "@/lib/projects-data";
import { trail } from "@/lib/trail";
import workCss from "@/styles/work.css?url";
import worksCss from "@/styles/works.css?url";

/* Trial Work pages, beside the one in use (/projects). Nothing links here but their own switch. */

const PAGES = [Place, Three, Opened];
const NAMES = ["In its place", "Three and three", "Opened"];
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

function useWorks() {
  const root = useScripted<HTMLDivElement>();
  const page = useRef<HTMLElement>(null);
  const stage = useStage<WorksHandle>(async (canvas, reduced) =>
    (await scene()).mountWorks({ canvas, page: page.current!, reduced }),
  );
  return { root, page, ...stage };
}

function Frame({
  w,
  design,
  children,
}: {
  w: ReturnType<typeof useWorks>;
  design: string;
  children: ReactNode;
}) {
  // whatever is pointed at, or reached with the keyboard, is struck
  const aim = (e: { target: EventTarget }) =>
    w.handle.current?.aim((e.target as Element).closest("a[data-aim], button[data-aim]"));
  return (
    <div className="dl wk ws" data-design={design} data-gl={w.gl} ref={w.root}>
      <SiteNav />
      <main
        id="main"
        tabIndex={-1}
        className="wk-page"
        ref={w.page}
        onPointerOver={(e) => e.pointerType === "mouse" && aim(e)}
        onPointerLeave={() => w.handle.current?.aim(null)}
        onFocus={(e) => e.target.matches(":focus-visible") && aim(e)}
        onBlur={() => w.handle.current?.aim(null)}
      >
        <div className="wk-behind" aria-hidden>
          <canvas className="wk-canvas" ref={w.canvasRef} />
        </div>
        {children}
        <div data-seam className="ws-end">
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
const Act = ({ p }: { p: Project }) => (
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
 * name. The ground says how far along it is: hot under what is live, dark under what is being built.
 */
function Place() {
  const w = useWorks();
  return (
    <Frame w={w} design="place">
      <section className="wp wp-first" data-seam>
        <h1 className="wp-name" style={wide(3.16)}>
          <span data-behind>Work</span>
          <span className="dl-sr">. {COUNT}</span>
        </h1>
        <i data-stand aria-hidden />
        <ul className="wp-list">
          {trail.map((p) => (
            <li key={p.slug}>
              <a href={`#${p.slug}`} data-aim="tip">
                {p.name}
              </a>
            </li>
          ))}
        </ul>
      </section>
      {trail.map((p) => (
        <section
          key={p.slug}
          id={p.slug}
          className="wp"
          data-on={p.liveUrl ? "heat" : "storm"}
          data-seam
          aria-label={p.name}
        >
          <h2 className="wp-name" data-ink style={wide(WIDE[p.slug] ?? 6)}>
            {p.name}
          </h2>
          <Live p={p} quiet />
          <div className="wp-foot">
            <p data-ink>{p.brief}</p>
            <Act p={p} />
          </div>
        </section>
      ))}
    </Frame>
  );
}

const HALVES = [
  { on: "storm", say: ["Live", "now"], has: trail.filter((p) => p.liveUrl), note: "Sample data" },
  {
    on: "heat",
    say: ["In the", "works"],
    has: trail.filter((p) => !p.liveUrl),
    note: "Sample data in RidePool",
  },
];

/**
 * Three products are live and three are being built, and a trident has three points: it hangs over them,
 * a point to each. The one it strikes shows itself, then the next.
 */
function Three() {
  const w = useWorks();
  return (
    <Frame w={w} design="three">
      <h1 className="dl-sr">Work. {COUNT}</h1>
      {HALVES.map((s) => (
        <Trio key={s.on} {...s} w={w} />
      ))}
    </Frame>
  );
}

const POINTS = ["left", "tip", "right"];

function Trio({
  on,
  say,
  has,
  note,
  w,
}: (typeof HALVES)[number] & { w: ReturnType<typeof useWorks> }) {
  const [at, setAt] = useState(0);
  const ref = useRef<HTMLElement>(null);
  const [near, setNear] = useState(false);
  useEffect(() => {
    const io = new IntersectionObserver((all) => setNear(!!all.at(-1)?.isIntersecting), {
      rootMargin: "-45% 0px",
    });
    io.observe(ref.current!);
    return () => io.disconnect();
  }, []);
  // the point strikes the one that is about to show itself
  const { handle, gl } = w;
  useEffect(() => {
    const h = handle.current;
    const el = ref.current!.querySelectorAll("[data-aim]")[at];
    if (gl !== "on" || !near || !h || !el || reducedMotion()) return;
    const a = window.setTimeout(() => h.aim(el), 500);
    const b = window.setTimeout(() => h.aim(null), 1300);
    return () => {
      window.clearTimeout(a);
      window.clearTimeout(b);
      h.aim(null);
    };
  }, [at, near, gl, handle]);
  return (
    <section className="wt" data-on={on} data-seam ref={ref}>
      <h2 className="wt-say">
        <span data-ink>{say[0]}</span> <span data-ink>{say[1]}</span>
      </h2>
      <i data-stand={on} data-turned aria-hidden />
      <ul>
        {has.map((p, i) => (
          <li key={p.slug} id={p.slug}>
            <h3>
              <Link
                to="/projects/$slug"
                params={{ slug: p.slug }}
                viewTransition
                data-aim={POINTS[i]}
                data-ink
              >
                {p.name}
              </Link>
            </h3>
            <Live p={p} bare turn={at === i} done={() => setAt((n) => (n === i ? n + 1 : n))} />
            <Link
              to="/projects/$slug"
              params={{ slug: p.slug }}
              viewTransition
              className="dl-btn dl-btn-primary"
              aria-label={`Read the ${p.name} case study`}
            >
              Case study
            </Link>
          </li>
        ))}
      </ul>
      <p className="wt-note" data-ink>
        {note}
      </p>
    </section>
  );
}

/** How long the ground takes to open, in ms. The styles use the same. */
const OPEN = 620;

/** Six names. The trident strikes the one that is picked, and the ground opens under it. */
function Opened() {
  const w = useWorks();
  // so that what is picked is there when the ground has opened
  useEffect(() => {
    const t = window.setTimeout(() => trail.forEach((p) => warm(p.slug)), 1500);
    return () => window.clearTimeout(t);
  }, []);
  const [open, setOpen] = useState<string | null>(null);
  /** The one still closing: its product stays until the ground has shut over it. */
  const [last, setLast] = useState<string | null>(null);
  const timers = useRef<number[]>([]);
  useEffect(() => () => timers.current.forEach(window.clearTimeout), []);
  const pick = (slug: string, row: HTMLElement) => {
    const next = open === slug ? null : slug;
    setLast(open);
    setOpen(next);
    timers.current.forEach(window.clearTimeout);
    timers.current = [window.setTimeout(() => setLast(null), OPEN + 60)];
    if (!next) return;
    // its name goes to the top, under the nav, while everything above and below it moves
    const from = row.getBoundingClientRect().top;
    const began = performance.now();
    const still = reducedMotion();
    const step = () => {
      const k = still ? 1 : Math.min(1, (performance.now() - began) / OPEN);
      const want = from + (76 - from) * (1 - Math.pow(1 - k, 3));
      window.scrollBy({ top: row.getBoundingClientRect().top - want, behavior: "instant" });
      if (k < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  };
  return (
    <Frame w={w} design="opened">
      <section className="wn" data-seam>
        <h1 className="dl-sr">Work. {COUNT}</h1>
        <div className="wn-list">
          {trail.map((p) => (
            <article key={p.slug} id={p.slug} data-open={open === p.slug ? "" : undefined}>
              <h2>
                <button
                  type="button"
                  data-aim="left"
                  aria-expanded={open === p.slug}
                  onClick={(e) => pick(p.slug, e.currentTarget.closest("article")!)}
                >
                  {p.name}
                </button>
              </h2>
              <div className="wn-fold">
                <div>
                  {(open === p.slug || last === p.slug) && (
                    <div className="wn-in" data-hole>
                      <Live p={p} quiet />
                      <Act p={p} />
                    </div>
                  )}
                </div>
              </div>
            </article>
          ))}
        </div>
        <div className="wn-by">
          <i data-stand aria-hidden />
        </div>
      </section>
    </Frame>
  );
}
