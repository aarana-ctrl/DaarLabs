import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { ArrowUpRight } from "lucide-react";
import { ContactClose, SiteFooter, SiteNav } from "@/components/site/Chrome";
import { SITE_URL, siteHead } from "@/components/site/head";
import { useScripted } from "@/components/site/hooks";
import { platformOf, stateOf, vtName } from "@/components/site/project";
import { idOf, ReadingMap } from "@/components/site/ReadingMap";
import { ZoomShot } from "@/components/site/Zoom";
import { getProject, projects, type FeatureGroup, type Project } from "@/lib/projects-data";
import caseCss from "@/styles/case.css?url";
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
      css: [caseCss, mapCss],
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
  const next = projects[(projects.findIndex((q) => q.slug === p.slug) + 1) % projects.length]!;

  const desktop = p.screenshots.filter((s) => s.device !== "mobile");
  const phones = p.screenshots.filter((s) => s.device === "mobile");
  const [lead, ...rest] = desktop;
  const platform = platformOf(p);

  return (
    <div className="dl cs" ref={rootRef} key={p.slug}>
      <SiteNav />
      <main id="main" tabIndex={-1}>
        <header className="dl-wrap cs-head">
          <Link to="/projects" viewTransition className="dl-link cs-back">
            All the work
          </Link>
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
                    href={p.liveUrl}
                    target="_blank"
                    rel="noreferrer noopener"
                  >
                    Open {p.name}
                    <ArrowUpRight aria-hidden />
                  </a>
                )}
                {p.url && (
                  <a className="dl-btn" href={p.url} target="_blank" rel="noreferrer noopener">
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
                  {stateOf(p)}
                </dd>
              </div>
              <div>
                <dt>Built in</dt>
                <dd>{p.stack.join(", ")}</dd>
              </div>
              {!p.liveUrl && (
                <div>
                  <dt>Runs on</dt>
                  <dd>{platform.charAt(0).toUpperCase() + platform.slice(1)}</dd>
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

        {lead ? (
          <div className="cs-lead">
            <ZoomShot shot={lead} eager />
          </div>
        ) : phones.length > 0 ? (
          <div className="dl-wrap">
            <Phones shots={phones.slice(0, 3)} />
          </div>
        ) : (
          <div className="cs-none">
            <img src="/trident/still.webp" alt="" />
            <p>{p.note}. There are no screens to show yet.</p>
          </div>
        )}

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

        {(rest.length > 0 || (lead && phones.length > 0) || phones.length > 3) && (
          <section className="dl-wrap cs-sec" aria-labelledby="cs-screens">
            <h2 id="cs-screens" className="cs-h2">
              More of it
            </h2>
            {rest.length > 0 && (
              <div className="cs-shots">
                {rest.map((s) => (
                  <ZoomShot key={s.image} shot={s} />
                ))}
              </div>
            )}
            {lead ? (
              phones.length > 0 && <Phones shots={phones} />
            ) : (
              <Phones shots={phones.slice(3)} />
            )}
          </section>
        )}
        {(p.imageNote || (phones.length === 0 && p.mobileStatus)) && (
          <div className="dl-wrap">
            {phones.length === 0 && p.mobileStatus && <p className="cs-note">{p.mobileStatus}</p>}
            {p.imageNote && <p className="cs-note">{p.imageNote}</p>}
          </div>
        )}

        <Link
          to="/projects/$slug"
          params={{ slug: next.slug }}
          viewTransition
          className="cs-next"
          aria-label={`Next: ${next.name}`}
        >
          <div className="dl-wrap cs-next-in">
            <p>Next</p>
            <span className="cs-name">
              <span style={{ viewTransitionName: vtName(next) }}>{next.name}</span>
            </span>
          </div>
          {next.cover && <img className="cs-next-pic" src={next.cover} alt="" loading="lazy" />}
        </Link>
        <ContactClose />
      </main>
      <SiteFooter />
    </div>
  );
}

function Phones({ shots }: { shots: Project["screenshots"] }) {
  return (
    <div className="cs-phones" tabIndex={0} role="group" aria-label="Phone screens">
      {shots.map((s) => (
        <ZoomShot key={s.image} shot={s} />
      ))}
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
