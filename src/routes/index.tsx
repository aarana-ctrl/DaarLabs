import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useRef, useState, type MouseEvent } from "react";
import { Charged } from "@/components/site/Charged";
import { Current } from "@/components/site/Current";
import { Pic } from "@/components/site/Pic";
import { Poster } from "@/components/site/Poster";
import { early, landed, useStage } from "@/components/site/useStage";
import { ContactClose, GITHUB, LINKEDIN, SiteFooter, SiteNav } from "@/components/site/Chrome";
import { SITE_URL, siteHead } from "@/components/site/head";
import { useCopy, useScripted, useSeen } from "@/components/site/hooks";
import { liveProjects, word, Word } from "@/components/site/project";
import { DESCRIPTION, FACTS, LEDE } from "@/components/site/studio";
import type { HomeHandle, Pose } from "@/components/three/home-scene";
import { CONTACT_EMAIL } from "@/lib/contact-shared";
import { projects } from "@/lib/projects-data";
import homeCss from "@/styles/home.css?url";

/** Trial: what follows the first screen. 2: the trident's current runs on down the page; 3: its three prongs;
    4: the prongs, with a chart of them under the storm for the liquid to show. */
type End = 2 | 3 | 4;

export const Route = createFileRoute("/")({
  validateSearch: (q: Record<string, unknown>): { end?: End } =>
    [2, 3, 4].includes(Number(q.end)) ? { end: Number(q.end) as End } : {},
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

function Home() {
  const rootRef = useScripted<HTMLDivElement>();
  const stageRef = useRef<HTMLDivElement>(null);

  const asked = Route.useSearch().end;
  const end = asked ?? 3;
  const { canvasRef, gl, handle } = useStage<HomeHandle>(async (canvas, reduced) => {
    const [{ mountHome }] = await Promise.all([
      scene(),
      document.fonts?.load('200px "Special Gothic Expanded One"').catch(() => undefined),
    ]);
    const stage = stageRef.current!;
    const words = [...stage.querySelectorAll<HTMLElement>(".hx-name .hx-word")];
    return mountHome({
      canvas,
      reduced,
      stage,
      words,
      settled: landed(),
      pose: (narrow) =>
        narrow ? between() : pose([0.494, 0.53, 1], [0, 0], [0.494, 0.5, 0.41, 0]),
      ...(end !== 2 && {
        lead: stage.querySelector<HTMLElement>(".hx-hero")!,
        under: {
          ways: [...stage.querySelectorAll<HTMLElement>("[data-prong]")],
          words: [...stage.querySelectorAll<HTMLElement>(".hx-mean > *, .hx-end")],
          width: (w: number, h: number, narrow: boolean) =>
            narrow ? Math.min(w * 0.74, h * 0.4) : Math.min(h * 0.56, w * 0.4),
          chart: end === 4,
          landed: () => stage.querySelector(".hx-ways")?.setAttribute("data-struck", ""),
        },
      }),
      unit,
    });
  });

  const onChart = (on: boolean, e: MouseEvent<HTMLElement>) => {
    const b = e.currentTarget.getBoundingClientRect();
    handle.current?.chart(on, b.left + b.width / 2, b.top + b.height / 2);
  };

  return (
    <div className="dl hx" data-gl={gl} data-end={end} ref={rootRef}>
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
              <span className="hx-word" data-w="daar" data-arrive aria-hidden>
                Daar
              </span>
              <span className="hx-word" data-w="labs" data-arrive aria-hidden>
                Labs
              </span>
            </h1>
            <div className="hx-intro" data-arrive>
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

          {end === 2 ? <Rest /> : <Prongs onChart={end === 4 ? onChart : undefined} />}
        </div>
      </main>
      {end === 2 && <SiteFooter />}
      {(import.meta.env.DEV || asked) && (
        <nav className="hx-trial" aria-label="Try each version">
          {(
            [
              [2, "The current"],
              [3, "Three prongs"],
              [4, "Prongs + map"],
            ] as const
          ).map(([n, name]) => (
            <a key={n} href={`/?end=${n}`} aria-current={end === n ? "true" : undefined}>
              {name}
            </a>
          ))}
        </nav>
      )}
    </div>
  );
}

const PRODUCTS = `${Word(projects.length)} products, ${word(liveProjects.length)} of them live.`;

function Facts() {
  return (
    <dl className="hx-facts">
      {FACTS.map((f) => (
        <div key={f.label}>
          <dt>{f.label}</dt>
          <dd>{f.n}</dd>
        </div>
      ))}
    </dl>
  );
}

/** The page after the storm: the person, the work, how to reach him, and one current through all of it. */
function Rest() {
  const whoRef = useSeen<HTMLElement>();
  return (
    <div className="hx-rest">
      <Current />
      <section className="hx-who" ref={whoRef} aria-labelledby="hx-who">
        <div className="hx-ink">
          <h2 id="hx-who" className="hx-h">
            Daar is Hindi for fear.
          </h2>
          <p className="hx-p">It was never the obstacle. It was the map.</p>
          <div className="hx-person">
            <h3 className="hx-h3">Aaditya Rana</h3>
            <p className="hx-p">One person, building across iOS, the web, tooling and research.</p>
            <Facts />
            <Link to="/founders" viewTransition className="dl-btn">
              About Aaditya
            </Link>
          </div>
        </div>
        <figure className="hx-photo" data-current="frame">
          <Pic
            src="/founders/aaditya-rana.jpg"
            alt="Aaditya Rana"
            sizes="(max-width: 860px) 90vw, 560px"
          />
        </figure>
      </section>
      <section className="hx-into" aria-labelledby="hx-work">
        <h2 id="hx-work">
          <Link to="/projects" viewTransition className="hx-door" data-current="letters">
            <span className="hx-word" data-w="work">
              Work
            </span>
          </Link>
        </h2>
        <div className="hx-ink">
          <p className="hx-p">
            {PRODUCTS} What each one does, how it was built, and where to try it.
          </p>
          <Link to="/projects" viewTransition className="dl-btn dl-btn-primary">
            See the work
          </Link>
        </div>
      </section>
      <div className="hx-talk">
        <ContactClose />
      </div>
    </div>
  );
}

/** The second and last screen: each prong holds a current to one way on. */
function Prongs({ onChart }: { onChart?: (on: boolean, e: MouseEvent<HTMLElement>) => void }) {
  const [chart, setChart] = useState(false);
  // the words are ink while any of the chart is up, so for as long as it takes to go, too
  const [ink, setInk] = useState(false);
  useEffect(() => {
    if (chart) return setInk(true);
    const off = window.setTimeout(() => setInk(false), 1300);
    return () => window.clearTimeout(off);
  }, [chart]);
  const { copied, copy } = useCopy(CONTACT_EMAIL);
  return (
    <section
      className="hx-three"
      data-chart={chart || ink ? "" : undefined}
      aria-label="Where to go next"
    >
      <ul className="hx-ways">
        <li data-prong>
          <h2 className="hx-way">
            <Link to="/founders" viewTransition data-strike>
              <Charged>Founder</Charged>
            </Link>
          </h2>
          <p className="hx-p">
            Aaditya Rana. One person, building across iOS, the web, tooling and research.
          </p>
          <Link to="/founders" viewTransition className="dl-btn" data-strike>
            About Aaditya
          </Link>
        </li>
        <li data-prong>
          <h2 className="hx-way">
            <Link to="/projects" viewTransition data-strike>
              <Charged>Work</Charged>
            </Link>
          </h2>
          <p className="hx-p">
            {PRODUCTS} What each one does, how it was built, and where to try it.
          </p>
          <Link to="/projects" viewTransition className="dl-btn dl-btn-primary" data-strike>
            See the work
          </Link>
        </li>
        <li data-prong>
          <h2 className="hx-way">
            <Link to="/contact" viewTransition data-strike>
              <Charged>Contact</Charged>
            </Link>
          </h2>
          <p className="hx-p">
            Hiring, or building something? Email is the quickest way to reach me.
          </p>
          <button type="button" className="dl-btn" onClick={copy} data-strike>
            {copied ? "Copied" : CONTACT_EMAIL}
          </button>
        </li>
      </ul>
      <div className="hx-mean">
        <Pic src="/founders/aaditya-rana.jpg" alt="Aaditya Rana" sizes="180px" />
        <div>
          <h2 className="hx-h3">Daar is Hindi for fear.</h2>
          <p className="hx-p">It was never the obstacle. It was the map.</p>
          {onChart && (
            <div className="dl-choice" role="group" aria-label="Show the trident as">
              {(["Storm", "Map"] as const).map((n, i) => (
                <button
                  key={n}
                  type="button"
                  aria-pressed={chart === !!i}
                  onClick={(e) => {
                    setChart(!!i);
                    onChart(!!i, e);
                  }}
                >
                  {n}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
      <div className="hx-end">
        <Facts />
        <footer>
          <ul className="hx-links">
            <li>
              <a href={GITHUB} target="_blank" rel="noreferrer noopener" className="dl-link">
                GitHub
              </a>
            </li>
            <li>
              <a href={LINKEDIN} target="_blank" rel="noreferrer noopener" className="dl-link">
                LinkedIn
              </a>
            </li>
            <li>
              <Link to="/privacy" viewTransition className="dl-link">
                Privacy
              </Link>
            </li>
          </ul>
        </footer>
      </div>
    </section>
  );
}
