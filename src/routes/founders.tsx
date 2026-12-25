import { createFileRoute } from "@tanstack/react-router";
import { ArrowUpRight } from "lucide-react";
import { ContactClose, GITHUB, LINKEDIN, SiteFooter, SiteNav } from "@/components/site/Chrome";
import { Ground } from "@/components/site/Ground";
import { siteHead } from "@/components/site/head";
import { useScripted } from "@/components/site/hooks";
import { Storm } from "@/components/site/Storm";
import { Pic } from "@/components/site/Pic";
import { Built } from "@/components/site/Built";
import { Why } from "@/components/site/Why";
import builtCss from "@/styles/built.css?url";
import liveCss from "@/styles/live.css?url";
import pagesCss from "@/styles/pages.css?url";

export const Route = createFileRoute("/founders")({
  head: () =>
    siteHead({
      title: "Founder — DaarLabs",
      description: "Aaditya Rana, founder of DaarLabs.",
      path: "/founders",
      css: [pagesCss, builtCss, liveCss],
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
            <Built />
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
