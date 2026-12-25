import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { useRef, type ReactNode } from "react";
import { SiteNav } from "@/components/site/Chrome";
import { siteHead } from "@/components/site/head";
import { useScripted } from "@/components/site/hooks";
import { liveProjects } from "@/components/site/project";
import { DESCRIPTION, LEDE } from "@/components/site/studio";
import { early, useStage } from "@/components/site/useStage";
import type { Design, Stand } from "@/components/three/homes-scene";
import { projects } from "@/lib/projects-data";
import homesCss from "@/styles/homes.css?url";

/* Trial home pages, side by side with the one in use. Nothing links here but their own switch. */

const PAGES = [Sides, Rings, Under, Stages];
const NAMES = ["Two sides", "Six rings", "Underneath", "Three stages"];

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

const scene = early(() => import("@/components/three/homes-scene"));

function Homes() {
  const n = Number(Route.useParams().n);
  const Page = PAGES[n - 1]!;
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
  design,
  stand,
  children,
}: {
  design: Design;
  stand: (w: number, h: number, narrow: boolean) => Stand;
  children: ReactNode;
}) {
  const root = useScripted<HTMLDivElement>();
  const { canvasRef, gl } = useStage(async (canvas, reduced) =>
    (await scene()).mountDesign({
      canvas,
      design,
      stand,
      reduced,
      picks: [...root.current!.querySelectorAll<HTMLElement>("[data-pick]")],
      boxes: [...root.current!.querySelectorAll<HTMLElement>("[data-box]")],
      count: [projects.length, liveProjects.length],
    }),
  );
  return (
    <div className="dl hs" data-design={design} data-gl={gl} ref={root}>
      <SiteNav />
      <canvas className="hs-canvas" ref={canvasRef} aria-hidden />
      <main id="main" tabIndex={-1} className="hs-stage">
        {children}
      </main>
    </div>
  );
}

const Contact = ({ loud = false }: { loud?: boolean }) => (
  <Link to="/contact" viewTransition className={loud ? "dl-btn dl-btn-primary" : "dl-btn"} data-box>
    Get in touch
  </Link>
);
const Work = () => (
  <Link to="/projects" viewTransition className="dl-btn dl-btn-primary" data-box>
    See the work
  </Link>
);

/** One sentence set across a page in two halves, because the work is for two things. */
function Sides() {
  return (
    <Frame
      design="sides"
      stand={(w, h, narrow) =>
        narrow
          ? [w * 0.5, h * 0.46, Math.min(w * 0.74, h * 0.4), 0]
          : [w / 2, h * 0.52, h * 0.64, 0]
      }
    >
      <h1 className="hs-across">
        <span className="hs-lede">Aaditya Rana builds apps for</span>{" "}
        <Link
          to="/projects"
          search={{ on: "iOS" }}
          hash="list"
          viewTransition
          className="hs-half"
          data-pick
        >
          iOS
        </Link>
        <span className="dl-sr"> and </span>
        <Link
          to="/projects"
          search={{ on: "web" }}
          hash="list"
          viewTransition
          className="hs-half"
          data-pick
        >
          Web
        </Link>
      </h1>
      <Contact />
    </Frame>
  );
}

/** Six products are six rings, and the live ones carry the trident's current. */
function Rings() {
  return (
    <Frame
      design="rings"
      stand={(w, h, narrow) =>
        narrow
          ? [w * 0.5, h * 0.345, Math.min(w * 0.6, h * 0.3), 0]
          : [w * 0.745, h * 0.545, Math.min(h * 0.47, w * 0.27), 0]
      }
    >
      <div className="hs-block">
        <h1 className="hs-name">DaarLabs</h1>
        <p className="hs-lede">{LEDE}</p>
        <div className="hs-act">
          <Work />
          <Contact />
        </div>
      </div>
      <p className="hs-numbers">
        <span data-pick>
          <b>{projects.length}</b> products
        </span>
        <span data-pick>
          <b>{liveProjects.length}</b> live
        </span>
      </p>
    </Frame>
  );
}

/** The design on top; under the pointer, the code that draws it. */
function Under() {
  return (
    <Frame
      design="under"
      stand={(w, h, narrow) =>
        narrow
          ? [w * 0.5, h * 0.46, Math.min(w * 0.84, h * 0.42), 0]
          : [w * 0.5, h * 0.62, Math.min(h * 0.74, w * 0.5), 0]
      }
    >
      <h1 className="hs-name" data-box>
        DaarLabs
      </h1>
      <p className="hs-lede" data-box>
        {LEDE}
      </p>
      <div className="hs-act">
        <Work />
        <Contact />
      </div>
    </Frame>
  );
}

/** A prong to each stage a product goes through: drawn, in code, finished. */
function Stages() {
  return (
    <Frame
      design="stages"
      stand={(w, h, narrow) => {
        const U = narrow ? Math.min(w * 1.42, h * 0.78) : Math.min(w * 0.76, h * 1.32);
        return [w / 2, (narrow ? h * 0.2 : h * 0.13) + U * 0.739, U, 0];
      }}
    >
      <h1 className="dl-sr">DaarLabs</h1>
      <p className="hs-lede">{LEDE}</p>
      <ul className="hs-three">
        {["Designed", "Coded", "Live"].map((x) => (
          <li key={x} data-pick>
            <span>{x}</span>
          </li>
        ))}
      </ul>
      <div className="hs-act">
        <Work />
        <Contact />
      </div>
    </Frame>
  );
}
