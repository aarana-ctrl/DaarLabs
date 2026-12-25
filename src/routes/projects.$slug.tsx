import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { ArrowUpRight } from "lucide-react";
import { Live } from "@/components/live/Live";
import { Onward } from "@/components/site/Onward";
import { ContactClose, SiteFooter, SiteNav } from "@/components/site/Chrome";
import { State } from "@/components/site/Points";
import { Fear } from "@/components/site/Fear";
import { Ground } from "@/components/site/Ground";
import { SITE_URL, siteHead } from "@/components/site/head";
import { useScripted } from "@/components/site/hooks";
import { Storm } from "@/components/site/Storm";
import { platformOf, stateOf, vtName } from "@/components/site/project";
import { idOf, ReadingMap } from "@/components/site/ReadingMap";
import { getProject, type FeatureGroup, type Project } from "@/lib/projects-data";
import caseCss from "@/styles/case.css?url";
import liveCss from "@/styles/live.css?url";
import mapCss from "@/styles/map.css?url";

export const Route = createFileRoute("/projects/$slug")({
  loader: ({ params }) => {
    const project = getProject(params.slug);
    if (!project) throw notFound();
    return { project };
  },
  head: ({ loaderData }) => {
    const p = loaderData?.project;
    return siteHead({
      title: p ? `${p.name} — DaarLabs` : "Work — DaarLabs",
      description: p?.line ?? "A DaarLabs product.",
      path: p ? `/projects/${p.slug}` : undefined,
      image: p?.cover,
      css: [caseCss, mapCss, liveCss],
      data: p && {
        "@type": "SoftwareApplication",
        name: p.name,
        description: p.line,
        url: p.liveUrl ?? `${SITE_URL}/projects/${p.slug}`,
        author: { "@type": "Person", name: "Aaditya Rana" },
      },
    });
  },
  component: CaseStudy,
});

function CaseStudy() {
  const { project: p } = Route.useLoaderData() as { project: Project };
  const rootRef = useScripted<HTMLDivElement>();

  const platform = platformOf(p);

  return (
    <div className="dl cs" ref={rootRef} key={p.slug}>
      <SiteNav />
      <main id="main" tabIndex={-1}>
        <div className="cs-top">
          <Storm />
          <header className="dl-wrap cs-head">
            <Link to="/projects" viewTransition className="dl-link cs-back">
              All the work
            </Link>
            <Fear>{p.fear}</Fear>
            <h1 className="cs-name">
              <span style={{ viewTransitionName: vtName(p) }}>{p.name}</span>
            </h1>
            <div className="cs-intro">
              <div className="cs-meta">
                <p className="cs-line">{p.line}</p>
                <div className="cs-act">
                  {p.liveUrl && (
                    <a
                      className="dl-btn dl-btn-primary"
                      data-strike
                      href={p.liveUrl}
                      target="_blank"
                      rel="noreferrer noopener"
                    >
                      Open {p.name}
                      <ArrowUpRight aria-hidden />
                    </a>
                  )}
                  {p.url && (
                    <a
                      className="dl-btn"
                      data-strike
                      href={p.url}
                      target="_blank"
                      rel="noreferrer noopener"
                    >
                      Read the source
                      <ArrowUpRight aria-hidden />
                    </a>
                  )}
                </div>
              </div>
              <dl className="cs-facts">
                <div>
                  <dt>Status</dt>
                  <dd className="cs-state" data-live={p.liveUrl ? "" : undefined}>
                    <State p={p} />
                  </dd>
                </div>
                <div>
                  <dt>Built in</dt>
                  <dd>{p.stack.join(", ")}</dd>
                </div>
                {!p.liveUrl && (
                  <div>
                    <dt>Runs on</dt>
                    <dd>{platform.replace(/^the/, "The")}</dd>
                  </div>
                )}
                {!p.url && (
                  <div>
                    <dt>Source</dt>
                    <dd>Private for now</dd>
                  </div>
                )}
                <div>
                  <dt>Year</dt>
                  <dd>{p.year}</dd>
                </div>
              </dl>
            </div>
          </header>

          <div className="cs-lead">
            <Live p={p} lead />
          </div>
        </div>

        <section className="dl-wrap cs-sec" aria-labelledby="cs-about">
          <div className="cs-two">
            <div>
              <h2 id="cs-about" className="cs-h2">
                What it is
              </h2>
            </div>
            <div>
              <p className="cs-prose">{p.longDescription}</p>
              <ul className="cs-points">
                {p.highlights.map((h) => (
                  <li key={h}>{h}</li>
                ))}
              </ul>
            </div>
          </div>
        </section>

        {p.features && p.features.length > 0 && <Walk groups={p.features} />}

        {p.mobileStatus && (
          <div className="dl-wrap">
            <p className="cs-note">{p.mobileStatus}</p>
          </div>
        )}

        <Ground>
          <Onward from={p} />
          <ContactClose />
        </Ground>
      </main>
      <Ground over="heat">
        <SiteFooter />
      </Ground>
    </div>
  );
}

/** The write-up, with its headings held beside it and the one you're in lit. */
function Walk({ groups }: { groups: FeatureGroup[] }) {
  return (
    <section className="dl-wrap cs-sec" aria-labelledby="cs-does">
      <h2 id="cs-does" className="cs-h2">
        How it works
      </h2>
      <div className="cs-walk">
        <ReadingMap label="In this case study" titles={groups.map((g) => g.title)} />
        <div>
          {groups.map((g) => (
            <article className="cs-group" id={idOf(g.title)} key={g.title}>
              <h3>{g.title}</h3>
              {g.blurb && <p>{g.blurb}</p>}
              <ul>
                {g.items.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
