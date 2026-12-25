import { createFileRoute, Link } from "@tanstack/react-router";
import { useRef } from "react";
import { Charged } from "@/components/site/Charged";
import { Poster } from "@/components/site/Poster";
import { early, landed, useStage } from "@/components/site/useStage";
import { GITHUB, LINKEDIN, SiteNav } from "@/components/site/Chrome";
import { SITE_URL, siteHead } from "@/components/site/head";
import { useCopy, useScripted } from "@/components/site/hooks";
import { liveProjects } from "@/components/site/project";
import { DESCRIPTION, LEDE } from "@/components/site/studio";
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

function Home() {
  const rootRef = useScripted<HTMLDivElement>();
  const stageRef = useRef<HTMLDivElement>(null);

  const { canvasRef, gl } = useStage<HomeHandle>(async (canvas, reduced) => {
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
      lead: stage.querySelector<HTMLElement>(".hx-hero")!,
      under: {
        ways: [...stage.querySelectorAll<HTMLElement>("[data-prong]")],
        width: (w: number, h: number, narrow: boolean) =>
          narrow ? Math.min(w * 0.74, h * 0.4) : Math.min(h * 0.56, w * 0.4),
        landed: () => stage.querySelector(".hx-ways")?.setAttribute("data-struck", ""),
      },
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

          <Ways />
        </div>
      </main>
    </div>
  );
}

/** The second and last screen: a way on from each prong, and the one thing to know about each. */
function Ways() {
  const { copied, copy } = useCopy(CONTACT_EMAIL);
  return (
    <section className="hx-three" aria-label="Where to go next">
      <ul className="hx-ways">
        <li data-prong>
          <h2 className="hx-way">
            <Link to="/founders" viewTransition data-strike>
              <Charged>Founder</Charged>
            </Link>
          </h2>
          <p className="hx-key">
            <a href={GITHUB} target="_blank" rel="noreferrer noopener" className="dl-link">
              GitHub
            </a>
            <a href={LINKEDIN} target="_blank" rel="noreferrer noopener" className="dl-link">
              LinkedIn
            </a>
          </p>
        </li>
        <li data-prong>
          <h2 className="hx-way">
            <Link to="/projects" viewTransition data-strike>
              <Charged>Work</Charged>
            </Link>
          </h2>
          <p className="hx-key">
            <span>{projects.length} products</span>
            <span>{liveProjects.length} live</span>
          </p>
        </li>
        <li data-prong>
          <h2 className="hx-way">
            <Link to="/contact" viewTransition data-strike>
              <Charged>Contact</Charged>
            </Link>
          </h2>
          <p className="hx-key">
            <button
              type="button"
              className="dl-link"
              onClick={copy}
              aria-label={copied ? "Email address copied" : `Copy the address, ${CONTACT_EMAIL}`}
            >
              {copied ? (
                "Copied"
              ) : (
                <>
                  <span className="hx-mail">{CONTACT_EMAIL}</span>
                  <span className="hx-mail" data-short="">
                    Copy email
                  </span>
                </>
              )}
            </button>
          </p>
        </li>
      </ul>
      <Link to="/privacy" viewTransition className="dl-link hx-small">
        Privacy
      </Link>
    </section>
  );
}
