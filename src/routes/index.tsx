import { createFileRoute, Link } from "@tanstack/react-router";
import { useRef } from "react";
import { Pic } from "@/components/site/Pic";
import { Poster } from "@/components/site/Poster";
import { early, useStage } from "@/components/site/useStage";
import { ContactClose, GITHUB, LINKEDIN, SiteFooter, SiteNav } from "@/components/site/Chrome";
import { SITE_URL, siteHead } from "@/components/site/head";
import { useScripted, useSeen } from "@/components/site/hooks";
import { liveProjects, word, Word } from "@/components/site/project";
import { DESCRIPTION, FACTS, LEDE } from "@/components/site/studio";
import type { HomeHandle, Pose } from "@/components/three/home-scene";
import { CONTACT_EMAIL } from "@/lib/contact-shared";
import { projects } from "@/lib/projects-data";
import homeCss from "@/styles/home.css?url";

export const Route = createFileRoute("/")({
  head: () =>
    siteHead({
      title: "DaarLabs",
      description: DESCRIPTION,
      path: "/",
      css: [homeCss],
      data: {
        "@type": "Organization",
        name: "DaarLabs",
        url: SITE_URL,
        logo: `${SITE_URL}/apple-touch-icon.png`,
        email: CONTACT_EMAIL,
        founder: { "@type": "Person", name: "Aaditya Rana", sameAs: [LINKEDIN, GITHUB] },
      },
    }),
  component: Home,
});

const scene = early(() => import("@/components/three/home-scene"));

/** Where the trident and the half ring stand on each of the four screens. */
const pose = (
  [x, y, size]: [number, number, number],
  [lean, turn]: [number, number],
  [rx, ry, r, tilt]: [number, number, number, number],
): Pose => ({ x, y, size, lean, turn, ring: { x: rx, y: ry, r, arc: 1, lean: tilt } });

/** The trident's width on the first screen, before a pose sizes it. */
const unit = (w: number, h: number, narrow: boolean) =>
  narrow ? Math.min(w * 0.72, h * 0.34) : Math.min(h * 0.6, w * 0.4);

/** On a phone the name is stacked: the head and drum fill the gap between its two words. home.css
    works the same thing out for the picture that stands in until the scene is up. */
const between = () => {
  const { innerWidth: w, innerHeight: h } = window;
  const word = Math.min(w * 0.345, h * 0.22) * 0.8;
  const top = 84 + word;
  const foot = h - Math.max(h * 0.03, 20) - 196 - word;
  const width = Math.max(h * 0.2, Math.min(w * 0.68, (foot - top + 34) / 1.43));
  const y = (top - 24 + width * 0.739) / h;
  return pose(
    [0.5, y, width / unit(w, h, true)],
    [0, 0],
    [0.5, y - 0.018, (width * 0.485) / Math.min(w * 1.25, h), 0],
  );
};

const poses = (narrow: boolean): Pose[] =>
  narrow
    ? [
        between(),
        pose([0.5, 0.3, 0.92], [0.1, 0.1], [0.5, 0.29, 0.25, 0.2]),
        pose([0.5, 0.29, 0.9], [-0.06, -0.1], [0.5, 0.28, 0.24, -0.2]),
        pose([0.79, 0.24, 0.56], [-0.1, 0], [0.79, 0.23, 0.16, 0]),
      ]
    : [
        pose([0.494, 0.53, 1], [0, 0], [0.494, 0.5, 0.41, 0]),
        pose([0.79, 0.55, 1.04], [-0.16, -0.22], [0.8, 0.5, 0.375, -0.34]),
        pose([0.8, 0.54, 1], [-0.04, -0.08], [0.8, 0.49, 0.375, -0.1]),
        pose([0.77, 0.53, 0.96], [-0.1, -0.1], [0.77, 0.5, 0.4, -0.2]),
      ];

const smooth = (x: number) => ((t) => t * t * (3 - 2 * t))(Math.min(1, Math.max(0, x)));

function Home() {
  const rootRef = useScripted<HTMLDivElement>();
  const stageRef = useRef<HTMLDivElement>(null);
  const whoRef = useSeen<HTMLElement>();

  const topsOf = () =>
    [...(stageRef.current?.querySelectorAll<HTMLElement>(":scope > section") ?? [])].map(
      (s) => s.getBoundingClientRect().top,
    );
  /** The screen the page is on, with fractions between. The page only ever scrolls as pages do. */
  const at = () => {
    const tops = topsOf();
    for (let i = tops.length - 1; i > 0; i--) {
      const gap = tops[i]! - tops[i - 1]!;
      const k = 1 - tops[i]! / gap;
      if (k > 0) return i - 1 + smooth((Math.min(1, k) - 0.12) / 0.7);
    }
    return 0;
  };
  /** 1 while a screen stands where it starts, 0 while it is on its way past. */
  const rest = () => {
    const tops = topsOf();
    // the last one has nothing after it to make room for
    if (tops[tops.length - 1]! <= 0) return 1;
    const off = Math.min(...tops.map(Math.abs)) / window.innerHeight;
    return 1 - smooth((off - 0.05) / 0.12);
  };

  const { canvasRef, gl } = useStage<HomeHandle>(async (canvas, reduced) => {
    const [{ mountHome }] = await Promise.all([
      scene(),
      document.fonts?.load('200px "Special Gothic Expanded One"').catch(() => undefined),
    ]);
    const stage = stageRef.current!;
    const words = [...stage.querySelectorAll<HTMLElement>(".hx-word")];
    return mountHome({
      canvas,
      reduced,
      stage,
      words,
      settled: Promise.all(
        words.flatMap((x) => x.getAnimations()).map((a) => a.finished.catch(() => undefined)),
      ),
      poses,
      at,
      rest,
      unit,
    });
  });

  return (
    <div className="dl hx" data-gl={gl} ref={rootRef}>
      <SiteNav />
      <main id="main" tabIndex={-1}>
        <div className="hx-stage" ref={stageRef}>
          <div className="hx-behind" aria-hidden>
            <div className="hx-back">
              <canvas className="hx-canvas" ref={canvasRef} />
            </div>
          </div>

          <section className="hx-hero" aria-labelledby="hx-name">
            <Poster gl={gl} />
            <h1 id="hx-name" className="hx-name">
              <span className="dl-sr">DaarLabs</span>
              <span className="hx-word" data-w="daar" aria-hidden>
                Daar
              </span>
              <span className="hx-word" data-w="labs" aria-hidden>
                Labs
              </span>
            </h1>
            <div className="hx-intro">
              <p className="hx-lede">{LEDE}</p>
              <div className="hx-act">
                <Link to="/projects" viewTransition className="dl-btn dl-btn-primary" data-strike>
                  See the work
                </Link>
                <Link to="/contact" viewTransition className="dl-btn" data-strike>
                  Get in touch
                </Link>
              </div>
            </div>
          </section>

          <section className="hx-who" ref={whoRef} aria-labelledby="hx-who">
            <div className="hx-mean hx-ink">
              <h2 id="hx-who" className="hx-h">
                Daar is Hindi for fear.
              </h2>
              <p className="hx-p">It was never the obstacle. It was the map.</p>
            </div>
            <div className="hx-person">
              <figure className="hx-photo">
                <Pic
                  src="/founders/aaditya-rana.jpg"
                  alt="Aaditya Rana"
                  sizes="(max-width: 860px) 40vw, 340px"
                />
              </figure>
              <div className="hx-ink">
                <h3 className="hx-h3">Aaditya Rana</h3>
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
                <Link to="/founders" viewTransition className="dl-btn" data-strike>
                  About Aaditya
                </Link>
              </div>
            </div>
          </section>

          <section className="hx-into" aria-labelledby="hx-work">
            <h2 id="hx-work">
              <Link to="/projects" viewTransition className="hx-door" data-strike="letters">
                <span className="hx-word" data-w="work">
                  Work
                </span>
              </Link>
            </h2>
            <div className="hx-ink">
              <p className="hx-p">
                {Word(projects.length)} products, {word(liveProjects.length)} of them live. What
                each one does, how it was built, and where to try it.
              </p>
              <div className="hx-act">
                <Link to="/projects" viewTransition className="dl-btn dl-btn-primary" data-strike>
                  See the work
                </Link>
              </div>
            </div>
          </section>

          <section className="hx-talk" aria-label="Contact">
            <ContactClose />
          </section>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
