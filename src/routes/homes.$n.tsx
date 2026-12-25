import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { useRef, type ReactNode } from "react";
import { SiteNav } from "@/components/site/Chrome";
import { siteHead } from "@/components/site/head";
import { useScripted } from "@/components/site/hooks";
import { liveProjects } from "@/components/site/project";
import { DESCRIPTION, LEDE } from "@/components/site/studio";
import { early, useStage } from "@/components/site/useStage";
import type { Pose } from "@/components/three/home-scene";
import type { Ground, Stand } from "@/components/three/homes-scene";
import { projects } from "@/lib/projects-data";
import homesCss from "@/styles/homes.css?url";

/* Trial home pages, side by side with the one in use. Nothing links here but their own switch. */

const NAMES = ["Seam", "Heat", "Count", "Level", "Sentence"];

export const Route = createFileRoute("/homes/$n")({
  loader: ({ params }) => {
    if (!NAMES[Number(params.n) - 1]) throw notFound();
  },
  head: () => {
    const head = siteHead({
      title: "Home, trial — DaarLabs",
      description: DESCRIPTION,
      path: "/",
      css: [homesCss],
    });
    return { ...head, meta: [...head.meta, { name: "robots", content: "noindex" }] };
  },
  component: Homes,
});

const own = early(() => import("@/components/three/homes-scene"));
const first = early(() => import("@/components/three/home-scene"));

function Homes() {
  const n = Number(Route.useParams().n);
  const Page = [Seam, Heat, Count, Level, Sentence][n - 1]!;
  return (
    <>
      <Page key={n} />
      <nav className="hs-switch" aria-label="Trial home pages">
        <Link to="/">Now</Link>
        {NAMES.map((name, i) => (
          <Link key={name} to="/homes/$n" params={{ n: String(i + 1) }} title={name}>
            {i + 1}
          </Link>
        ))}
      </nav>
    </>
  );
}

function Frame({
  name,
  ground,
  stand,
  children,
}: {
  name: string;
  ground: Ground;
  stand: (w: number, h: number, narrow: boolean) => Stand;
  children: ReactNode;
}) {
  const root = useScripted<HTMLDivElement>();
  const stage = useRef<HTMLElement>(null);
  const { canvasRef, gl } = useStage(async (canvas, reduced) =>
    (await own()).mountDesign({
      canvas,
      inks: [...root.current!.querySelectorAll<HTMLElement>("[data-ink], .dl-nav-in a")],
      ground,
      stand,
      reduced,
      ways: [...stage.current!.querySelectorAll<HTMLElement>("[data-prong]")],
    }),
  );
  return (
    <div className="dl hs" data-design={name} data-gl={gl} ref={root}>
      <SiteNav />
      <canvas className="hs-canvas" ref={canvasRef} aria-hidden />
      <main id="main" tabIndex={-1} className="hs-stage" ref={stage}>
        {children}
      </main>
    </div>
  );
}

/** The same, on the home page's own scene: the lightning goes to what is about to be pressed. */
function Storm({ name, pose, children }: { name: string; pose: Pose[]; children: ReactNode }) {
  const root = useScripted<HTMLDivElement>();
  const stage = useRef<HTMLElement>(null);
  const { canvasRef, gl } = useStage(async (canvas, reduced) =>
    (await first()).mountHome({
      canvas,
      reduced,
      stage: stage.current!,
      words: [],
      pose: (narrow) => pose[narrow ? 1 : 0]!,
      unit: (w, h) => Math.min(h * 0.6, w),
    }),
  );
  return (
    <div className="dl hs" data-design={name} data-gl={gl} ref={root}>
      <SiteNav />
      <canvas className="hs-canvas" ref={canvasRef} aria-hidden />
      <main id="main" tabIndex={-1} className="hs-stage" ref={stage}>
        {children}
      </main>
    </div>
  );
}

const at = (x: number, y: number, size: number, lean = 0): Pose => ({
  x,
  y,
  size,
  lean,
  turn: 0,
  ring: { x, y, r: 0.4, arc: 0, lean: 0 },
});

const Act = () => (
  <div className="hs-act">
    <Link to="/projects" viewTransition className="dl-btn dl-btn-primary" data-strike>
      See the work
    </Link>
    <Link to="/contact" viewTransition className="dl-btn" data-strike>
      Get in touch
    </Link>
  </div>
);

const Numbers = () => (
  <p className="hs-numbers">
    <span>
      <b data-ink>{projects.length}</b> <span data-ink>products</span>
    </span>
    <span>
      <b data-ink>{liveProjects.length}</b> <span data-ink>live</span>
    </span>
  </p>
);

/** Both sides of the site at once, with the trident on the seam. The side the pointer is on opens. */
function Seam() {
  return (
    <Frame
      name="seam"
      ground="split"
      stand={(w, h, narrow) =>
        narrow
          ? [w * 0.42, h * 0.45, Math.min(w * 0.7, h * 0.4), 0]
          : [w / 2, h * 0.52, h * 0.62, 0]
      }
    >
      <h1 className="hs-name">
        <span className="dl-sr">DaarLabs</span>
        <span aria-hidden>Daar</span>
        <span aria-hidden>Labs</span>
      </h1>
      <div className="hs-side">
        <p className="hs-lede">{LEDE}</p>
        <Act />
      </div>
      <div className="hs-side">
        <Numbers />
      </div>
    </Frame>
  );
}

/** The red side on top: a black trident, black type, and the storm under the liquid. */
function Heat() {
  return (
    <Frame
      name="heat"
      ground="heat"
      stand={(w, h, narrow) =>
        narrow
          ? [w * 0.5, h * 0.365, Math.min(w * 0.72, h * 0.36), 0]
          : [w * 0.76, h * 0.65, Math.min(h * 0.68, w * 0.38), 0]
      }
    >
      <div className="hs-block">
        <h1 className="hs-name" data-ink>
          DaarLabs
        </h1>
        <p className="hs-lede" data-ink>
          {LEDE}
        </p>
        <Act />
      </div>
      <div className="hs-foot">
        <Numbers />
      </div>
    </Frame>
  );
}

/** Three numbers, each the way to what it counts. */
function Count() {
  const rows = [
    { n: projects.length, of: "products", to: "/projects" },
    { n: liveProjects.length, of: "live", to: "/projects" },
    { n: 1, of: "founder", to: "/founders" },
  ] as const;
  return (
    <Storm name="count" pose={[at(0.83, 0.68, 1.22), at(0.72, 0.8, 0.82)]}>
      <h1 className="hs-lede">
        <span className="dl-sr">DaarLabs. </span>
        {LEDE}
      </h1>
      <ul className="hs-count">
        {rows.map((r) => (
          <li key={r.of}>
            <Link to={r.to} viewTransition data-strike>
              <b>{r.n}</b> {r.of}
            </Link>
          </li>
        ))}
      </ul>
      <Link to="/contact" viewTransition className="dl-btn dl-btn-primary hs-corner" data-strike>
        Get in touch
      </Link>
    </Storm>
  );
}

/** The trident laid level, a prong to each way on. */
function Level() {
  return (
    <Frame
      name="level"
      ground="storm"
      stand={(w, h, narrow) => {
        const U = narrow ? Math.min(h * 0.4, w * 0.86) : Math.min(h * 0.6, w * 0.34);
        return [w * (narrow ? 0.42 : 0.53) - U * 0.74, h * 0.52, U, -Math.PI / 2];
      }}
    >
      <h1 className="hs-name">DaarLabs</h1>
      <ul className="hs-ways">
        <li data-prong>
          <Link to="/projects" viewTransition>
            Work
          </Link>
          <Numbers />
        </li>
        <li data-prong>
          <Link to="/founders" viewTransition>
            Founder
          </Link>
          <p>Aaditya Rana</p>
        </li>
        <li data-prong>
          <Link to="/contact" viewTransition>
            Contact
          </Link>
        </li>
      </ul>
      <p className="hs-lede">{LEDE}</p>
    </Frame>
  );
}

/** Who and what, said once, as large as it goes. */
function Sentence() {
  return (
    <Storm name="sentence" pose={[at(0.81, 0.9, 1.7, 0.14), at(0.82, 0.86, 0.85, 0.14)]}>
      <h1 className="hs-say">
        <span className="dl-sr">DaarLabs. </span>
        {LEDE}
      </h1>
      <div className="hs-foot">
        <Act />
        <Numbers />
      </div>
    </Storm>
  );
}
