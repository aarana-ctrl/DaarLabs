import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { useRef, type ReactNode } from "react";
import { SiteNav } from "@/components/site/Chrome";
import { siteHead } from "@/components/site/head";
import { useScripted } from "@/components/site/hooks";
import { DESCRIPTION, LEDE } from "@/components/site/studio";
import { early, useStage } from "@/components/site/useStage";
import type { Design, Stand } from "@/components/three/homes-scene";
import homesCss from "@/styles/homes.css?url";

/* Trial home pages, side by side with the one in use. Nothing links here but their own switch. */

const PAGES = [Sides, Under];
const NAMES = ["Two sides", "Underneath"];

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
  touch,
  children,
}: {
  design: Design;
  stand: (w: number, h: number, narrow: boolean) => Stand;
  touch?: boolean;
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
      name: [...root.current!.querySelectorAll<HTMLElement>("[data-name]")],
    }),
  );
  return (
    <div className="dl hs" data-design={design} data-gl={gl} ref={root}>
      <SiteNav touch={touch} />
      <canvas className="hs-canvas" ref={canvasRef} aria-hidden />
      <main id="main" tabIndex={-1} className="hs-stage">
        {children}
      </main>
    </div>
  );
}

/** The name across a page torn in two, because the work is for two things: a half of it to each. */
function Sides() {
  return (
    <Frame
      design="sides"
      touch
      stand={(w, h, narrow) =>
        narrow
          ? [w * 0.5, h * 0.44, Math.min(w * 0.7, h * 0.38), 0]
          : [w / 2, h * 0.52, h * 0.64, 0]
      }
    >
      <h1 className="hs-split">
        <span className="dl-sr">DaarLabs</span>
        <span data-name aria-hidden>
          Daar
        </span>
        <span data-name aria-hidden>
          Labs
        </span>
      </h1>
      <p className="hs-for">
        <span className="hs-lede">Aaditya Rana builds apps for</span>{" "}
        <Link to="/projects" search={{ on: "iOS" }} hash="list" viewTransition data-pick>
          iOS
        </Link>
        <span className="dl-sr"> and </span>
        <Link to="/projects" search={{ on: "web" }} hash="list" viewTransition data-pick>
          Web
        </Link>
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
        <Link to="/projects" viewTransition className="dl-btn dl-btn-primary" data-box>
          See the work
        </Link>
        <Link to="/contact" viewTransition className="dl-btn" data-box>
          Get in touch
        </Link>
      </div>
    </Frame>
  );
}
