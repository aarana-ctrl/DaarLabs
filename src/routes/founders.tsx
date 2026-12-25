import { createFileRoute } from "@tanstack/react-router";
import { ArrowUpRight } from "lucide-react";
import { ContactClose, GITHUB, LINKEDIN, SiteFooter, SiteNav } from "@/components/site/Chrome";
import { Ground } from "@/components/site/Ground";
import { siteHead } from "@/components/site/head";
import { useScripted } from "@/components/site/hooks";
import { Storm } from "@/components/site/Storm";
import { Pic } from "@/components/site/Pic";
import { ProjectRows } from "@/components/site/ProjectRows";
import pagesCss from "@/styles/pages.css?url";
import rowsCss from "@/styles/rows.css?url";

export const Route = createFileRoute("/founders")({
  head: () =>
    siteHead({
      title: "Founder — DaarLabs",
      description: "Aaditya Rana, founder of DaarLabs.",
      path: "/founders",
      css: [pagesCss, rowsCss],
    }),
  component: Founder,
});

const SAY = [
  "DaarLabs began with a simple conviction: the most valuable products live on the other side of the things people are afraid to try. Daar — fear — was never the obstacle. It was the map.",
  "The studio builds apps and services with that lens: small, sharp teams, ambitious problems, and the patience to sit with a hard question until it opens.",
];

function Founder() {
  const rootRef = useScripted<HTMLDivElement>();
  return (
    <div className="dl fo" ref={rootRef}>
      <SiteNav />
      <main id="main" tabIndex={-1}>
        <div className="fo-top">
          <Storm />
          <section className="dl-wrap fo-head" aria-labelledby="fo-h">
            <h1 id="fo-h" className="fo-name">
              <span>Aaditya</span> <span>Rana</span>
            </h1>
            <figure className="fo-photo">
              <Pic
                src="/founders/aaditya-rana.jpg"
                alt="Aaditya Rana"
                sizes="(max-width: 860px) 92vw, 38vw"
                eager
              />
            </figure>
            <div className="fo-intro">
              <p className="fo-role">Founder &amp; Chief Visionary of DaarLabs</p>
              <div className="fo-links">
                <a
                  className="dl-btn"
                  data-strike
                  href={LINKEDIN}
                  target="_blank"
                  rel="noreferrer noopener"
                >
                  LinkedIn
                  <ArrowUpRight aria-hidden />
                </a>
                <a
                  className="dl-btn"
                  data-strike
                  href={GITHUB}
                  target="_blank"
                  rel="noreferrer noopener"
                >
                  GitHub
                  <ArrowUpRight aria-hidden />
                </a>
              </div>
            </div>
          </section>
        </div>

        <div className="dl-wrap">
          <Say />
        </div>
        <Why />

        <Ground>
          <section className="dl-wrap fo-built" aria-labelledby="fo-built">
            <h2 id="fo-built">Built so far</h2>
            <ProjectRows />
          </section>
          <ContactClose />
        </Ground>
      </main>
      <Ground over="heat">
        <SiteFooter />
      </Ground>
    </div>
  );
}

/** What the trident is doing here. */
function Why() {
  return (
    <section className="fo-why" aria-labelledby="fo-why">
      <div className="dl-wrap fo-why-in">
        <div className="fo-why-art" aria-hidden>
          <img
            src="/trident/art-1120.webp"
            srcSet="/trident/art-560.webp 560w, /trident/art-1120.webp 1120w"
            sizes="(max-width: 860px) 70vw, 560px"
            width={1120}
            height={2244}
            alt=""
            loading="lazy"
            crossOrigin="anonymous"
          />
        </div>
        <div className="fo-why-say">
          <h2 id="fo-why">Why a trident</h2>
          <p>
            Daar, <span lang="hi">डर</span>, is Hindi for fear. The Sanskrit word behind it,{" "}
            <i lang="sa-Latn">dara</i>, was also used for something split open. You need something
            to split it with.
          </p>
          <p>
            It has three points for the reason a fishing spear does. In water you can&rsquo;t see
            into, a single point has to be right. Three give you a chance.
          </p>
        </div>
      </div>
    </section>
  );
}

/** The two paragraphs, set large. */
function Say() {
  return (
    <div className="fo-say">
      {SAY.map((p) => (
        <p key={p}>{p}</p>
      ))}
    </div>
  );
}
