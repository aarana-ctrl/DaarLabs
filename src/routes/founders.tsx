import { createFileRoute } from "@tanstack/react-router";
import { ArrowUpRight } from "lucide-react";
import { useEffect, useRef, type CSSProperties } from "react";
import { ContactClose, GITHUB, LINKEDIN, SiteFooter, SiteNav } from "@/components/site/Chrome";
import { siteHead } from "@/components/site/head";
import { reducedMotion, useScripted } from "@/components/site/hooks";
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

        <section className="dl-wrap fo-built" aria-labelledby="fo-built">
          <h2 id="fo-built">Built so far</h2>
          <ProjectRows />
        </section>
        <ContactClose />
      </main>
      <SiteFooter />
    </div>
  );
}

/** The two paragraphs, set large; each word comes up to full strength as it is reached. */
function Say() {
  const ref = useRef<HTMLDivElement>(null);
  const words = SAY.map((p) => p.split(" "));
  const total = words.reduce((n, w) => n + w.length, 0);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (reducedMotion()) {
      el.style.setProperty("--k", String(total + 9));
      return;
    }
    let raf = 0;
    const read = () => {
      raf = 0;
      const b = el.getBoundingClientRect();
      const h = window.innerHeight;
      const k = (h * 0.86 - b.top) / (b.height + h * 0.2);
      el.style.setProperty("--k", (Math.min(1.1, Math.max(0, k)) * (total + 4)).toFixed(2));
    };
    const ask = () => {
      if (!raf) raf = requestAnimationFrame(read);
    };
    read();
    window.addEventListener("scroll", ask, { passive: true });
    window.addEventListener("resize", ask);
    return () => {
      window.removeEventListener("scroll", ask);
      window.removeEventListener("resize", ask);
      cancelAnimationFrame(raf);
    };
  }, [total]);
  let n = 0;
  return (
    <div className="fo-say" ref={ref}>
      {words.map((p, k) => (
        <p key={k}>
          {p.map((w) => {
            const i = n++;
            return (
              <i key={i} style={{ "--i": i } as CSSProperties}>
                {w}{" "}
              </i>
            );
          })}
        </p>
      ))}
    </div>
  );
}
