import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { ContactClose, SiteFooter, SiteNav } from "@/components/site/Chrome";
import { siteHead } from "@/components/site/head";
import { useScripted } from "@/components/site/hooks";
import { ProjectRows } from "@/components/site/ProjectRows";
import { projects, type ProjectCategory } from "@/lib/projects-data";
import caseCss from "@/styles/case.css?url";
import rowsCss from "@/styles/rows.css?url";

export const Route = createFileRoute("/projects/all")({
  head: () =>
    siteHead({
      title: "All the work — DaarLabs",
      description: "Every DaarLabs product as a list: what it is, and whether you can use it yet.",
      css: [caseCss, rowsCss],
    }),
  component: Archive,
});

type Filter = "All" | ProjectCategory;
const LABEL: Record<Filter, string> = {
  All: "Everything",
  iOS: "iOS",
  Web: "Web",
  Tool: "Tools",
  Research: "Research",
};
const filters = (Object.keys(LABEL) as Filter[]).filter(
  (f) => f === "All" || projects.some((p) => p.category === f),
);

function Archive() {
  const rootRef = useScripted<HTMLDivElement>();
  const [filter, setFilter] = useState<Filter>("All");
  const list = filter === "All" ? projects : projects.filter((p) => p.category === filter);

  return (
    <div className="dl cs" ref={rootRef}>
      <SiteNav />
      <main id="main" tabIndex={-1}>
        <section className="dl-wrap ar-head" aria-labelledby="ar-h">
          <h1 id="ar-h" className="cs-name">
            All of it
          </h1>
          <div className="ar-filter" role="group" aria-label="Show">
            {filters.map((f) => (
              <button
                key={f}
                type="button"
                aria-pressed={f === filter}
                onClick={() => setFilter(f)}
              >
                {LABEL[f]}
              </button>
            ))}
          </div>
          <p className="dl-sr" role="status">
            {list.length} shown
          </p>
          <ProjectRows list={list} />
        </section>
        <ContactClose />
      </main>
      <SiteFooter />
    </div>
  );
}
