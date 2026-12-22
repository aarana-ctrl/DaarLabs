import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useRef, useState, type FocusEvent } from "react";
import { useStage } from "@/components/site/useStage";
import { ContactClose, SiteFooter, SiteNav } from "@/components/site/Chrome";
import { siteHead } from "@/components/site/head";
import { useScripted } from "@/components/site/hooks";
import { liveProjects, word, Word } from "@/components/site/project";
import { DESCRIPTION, FACTS, LEDE } from "@/components/site/studio";
import type { HomeHandle, Pose } from "@/components/three/home-scene";
import { projects } from "@/lib/projects-data";
import homeCss from "@/styles/home.css?url";

export const Route = createFileRoute("/")({
  head: () => siteHead({ title: "DaarLabs", description: DESCRIPTION, css: [homeCss] }),
  component: Home,
});

const STEPS = 5;

/** Where the trident, the half ring and the words stand at each step. */
const poses = (narrow: boolean): Pose[] =>
  narrow
    ? [
        {
          x: 0.5,
          y: 0.45,
          size: 1,
          lean: 0,
          turn: 0,
          storm: 0,
          words: [0, 0, 1],
          ring: { x: 0.5, y: 0.42, r: 0.3, arc: 1, lean: 0 },
        },
        {
          x: 0.6,
          y: 0.45,
          size: 1.08,
          lean: -0.2,
          turn: -0.2,
          storm: 1,
          words: [0, 1, 1],
          ring: { x: 0.58, y: 0.45, r: 0.3, arc: 1, lean: -0.3 },
        },
        {
          x: 0.74,
          y: 0.36,
          size: 0.9,
          lean: -0.12,
          turn: -0.2,
          storm: 1,
          words: [-1, 1, 1],
          ring: { x: 0.74, y: 0.36, r: 0.27, arc: 0.9, lean: 0.4 },
        },
        {
          x: 0.5,
          y: 0.45,
          size: 1,
          lean: 0,
          turn: 0,
          storm: 1,
          words: [-1, 1, 0],
          ring: { x: 0.5, y: 0.42, r: 0.31, arc: 1, lean: 0 },
        },
        {
          x: 0.62,
          y: 0.31,
          size: 0.74,
          lean: -0.1,
          turn: 0,
          storm: 0,
          words: [-1, 1, -1],
          ring: { x: 0.62, y: 0.3, r: 0.23, arc: 1, lean: 0 },
        },
      ]
    : [
        {
          x: 0.5,
          y: 0.53,
          size: 1,
          lean: 0,
          turn: 0,
          storm: 0,
          words: [0, 0, 1],
          ring: { x: 0.5, y: 0.5, r: 0.41, arc: 1, lean: 0 },
        },
        {
          x: 0.735,
          y: 0.55,
          size: 1.06,
          lean: -0.2,
          turn: -0.22,
          storm: 1,
          words: [0, 1, 1],
          ring: { x: 0.735, y: 0.52, r: 0.42, arc: 1, lean: -0.36 },
        },
        {
          x: 0.255,
          y: 0.55,
          size: 1.06,
          lean: 0.2,
          turn: 0.22,
          storm: 1,
          words: [-1, 1, 1],
          ring: { x: 0.255, y: 0.52, r: 0.42, arc: 1, lean: 0.36 },
        },
        {
          x: 0.5,
          y: 0.53,
          size: 0.96,
          lean: 0,
          turn: 0,
          storm: 1,
          words: [-1, 1, 0],
          ring: { x: 0.5, y: 0.5, r: 0.41, arc: 1, lean: 0 },
        },
        {
          x: 0.76,
          y: 0.53,
          size: 0.96,
          lean: -0.1,
          turn: -0.1,
          storm: 0,
          words: [-1, 1, -1],
          ring: { x: 0.76, y: 0.5, r: 0.4, arc: 1, lean: -0.2 },
        },
      ];

const smooth = (x: number) => ((t) => t * t * (3 - 2 * t))(Math.min(1, Math.max(0, x)));

function Home() {
  const rootRef = useScripted<HTMLDivElement>();
  const trackRef = useRef<HTMLElement>(null);
  const pinRef = useRef<HTMLDivElement>(null);
  const ringRef = useRef<SVGSVGElement>(null);
  const [step, setStep] = useState(0);

  /** The step the page is on. It rests at each one and moves between them, so nothing stops half way. */
  const at = () => {
    const el = trackRef.current;
    if (!el) return 0;
    const b = el.getBoundingClientRect();
    const run = b.height - window.innerHeight;
    if (run < 1) return 0;
    const k = Math.min(1, Math.max(0, -b.top / run)) * (STEPS - 1);
    const i = Math.min(STEPS - 2, Math.floor(k));
    return i + smooth((k - i - (i ? 0.2 : 0.03)) / (i ? 0.6 : 0.77));
  };

  const { canvasRef, gl, handle } = useStage<HomeHandle>(async (canvas, reduced) => {
    const [{ mountHome }] = await Promise.all([
      import("@/components/three/home-scene"),
      document.fonts?.load('200px "Special Gothic Expanded One"').catch(() => undefined),
    ]);
    return mountHome({
      canvas,
      reduced,
      stage: pinRef.current!,
      ring: ringRef.current,
      words: ["daar", "labs", "work"].map((w) =>
        pinRef.current!.querySelector<HTMLElement>(`.hx-word[data-w="${w}"]`)!,
      ),
      poses,
      at,
      unit: (w, h) => (w > 860 ? Math.min(h * 0.6, w * 0.4) : Math.min(w * 0.66, h * 0.31)),
    });
  });

  useEffect(() => {
    const read = () => setStep(Math.round(at()));
    read();
    window.addEventListener("scroll", read, { passive: true });
    window.addEventListener("resize", read);
    return () => {
      window.removeEventListener("scroll", read);
      window.removeEventListener("resize", read);
    };
  }, []);

  /** Focus moving into a step that isn't showing takes the page to it. */
  const reveal = (i: number) => (e: FocusEvent) => {
    const el = trackRef.current;
    if (gl === "off" || !el || i === step || !(e.target as Element).matches(":focus-visible"))
      return;
    const run = el.offsetHeight - window.innerHeight;
    window.scrollTo({
      top: el.getBoundingClientRect().top + window.scrollY + (run * i) / (STEPS - 1),
      behavior: "instant",
    });
  };
  const is = (i: number) => ({
    "data-on": step === i ? "" : undefined,
    "data-past": step > i ? "" : undefined,
  });

  return (
    <div className="dl hx" data-mood="calm" data-gl={gl} ref={rootRef}>
      <SiteNav />
      <main id="main" tabIndex={-1}>
        <section className="hx-track" ref={trackRef} aria-label="DaarLabs">
          <div className="hx-pin" ref={pinRef}>
            <img className="hx-still" src="/trident/black.webp" alt="" />
            <h1 className="hx-name">
              <span className="dl-sr">DaarLabs</span>
              <span className="hx-word" data-w="daar" aria-hidden>
                Daar
              </span>
              <span className="hx-word" data-w="labs" aria-hidden>
                Labs
              </span>
            </h1>
            <canvas className="hx-canvas" ref={canvasRef} aria-hidden />

            <figure className="hx-photo" {...is(2)}>
              <img src="/founders/aaditya-rana.jpg" alt="Aaditya Rana" width={1200} height={1500} />
            </figure>

            <div className="hx-over">
              <div className="hx-step hx-hero" {...is(0)} onFocus={reveal(0)}>
                <div>
                  <p className="hx-lede">{LEDE}</p>
                  <div className="hx-act">
                    <Link to="/projects" viewTransition className="dl-btn dl-btn-primary">
                      See the work
                    </Link>
                  </div>
                </div>
                <button type="button" className="hx-hint" onClick={() => handle.current?.charge()}>
                  Press and hold anywhere, then let go
                </button>
              </div>

              <div className="hx-step hx-mean" {...is(1)}>
                <h2 className="hx-h">
                  <span className="dl-sr">Daar </span>is Hindi for fear.
                </h2>
                <p className="hx-p">It was never the obstacle. It was the map.</p>
              </div>

              <div className="hx-step hx-who" {...is(2)} onFocus={reveal(2)}>
                <h2 className="hx-h">Aaditya Rana</h2>
                <p className="hx-p">
                  One person, building across iOS, the web, tooling and research.
                </p>
                <dl className="hx-facts">
                  {FACTS.map((f) => (
                    <div key={f.label}>
                      <dt>{f.label}</dt>
                      <dd>{f.n}</dd>
                    </div>
                  ))}
                </dl>
                <div className="hx-act">
                  <Link to="/founders" viewTransition className="dl-btn">
                    About Aaditya
                  </Link>
                </div>
              </div>

              <div className="hx-step hx-into" {...is(3)} onFocus={reveal(3)}>
                <h2>
                  <Link
                    to="/projects"
                    viewTransition
                    className="hx-door"
                    onPointerEnter={() => handle.current?.strike(true)}
                    onPointerLeave={() => handle.current?.strike(false)}
                    onFocus={() => handle.current?.strike(true)}
                    onBlur={() => handle.current?.strike(false)}
                  >
                    <span className="hx-word" data-w="work">
                      Work
                    </span>
                  </Link>
                </h2>
                <div className="hx-foot">
                  <p className="hx-p">
                    {Word(projects.length)} products, {word(liveProjects.length)} of them live. Go
                    through them one at a time.
                  </p>
                  <Link
                    to="/projects"
                    viewTransition
                    className="dl-btn dl-btn-primary"
                    onPointerEnter={() => handle.current?.strike(true)}
                    onPointerLeave={() => handle.current?.strike(false)}
                  >
                    Step into the work
                  </Link>
                </div>
              </div>

              <div className="hx-step hx-talk" {...is(4)} onFocus={reveal(4)}>
                <ContactClose />
              </div>
            </div>

            <svg className="hx-ring" ref={ringRef} viewBox="0 0 72 72" aria-hidden>
              <circle cx="36" cy="36" r="30" pathLength={1} transform="rotate(-90 36 36)" />
            </svg>
          </div>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
