import { Link } from "@tanstack/react-router";
import pagesCss from "@/styles/pages.css?url";
import siteCss from "@/styles/site.css?url";
import { SiteNav } from "./Chrome";
import { FONTS } from "./head";

/** A page for when there isn't one: a wrong address, or something that broke. It brings its own styles. */
export function Lost({ title, line, retry }: { title: string; line: string; retry?: () => void }) {
  return (
    <div className="dl">
      {[FONTS, siteCss, pagesCss].map((href) => (
        <link key={href} rel="stylesheet" href={href} precedence="default" />
      ))}
      <SiteNav />
      <main id="main" tabIndex={-1} className="nf">
        <img className="nf-still" src="/trident/still.webp" alt="" />
        <div className="dl-wrap nf-in">
          <div>
            <h1>{title}</h1>
            <p>{line}</p>
          </div>
          <div className="nf-act">
            {retry && (
              <button type="button" className="dl-btn dl-btn-primary" onClick={retry}>
                Try again
              </button>
            )}
            <Link to="/" className={retry ? "dl-btn" : "dl-btn dl-btn-primary"}>
              Go home
            </Link>
            {!retry && (
              <Link to="/projects" className="dl-btn">
                See the work
              </Link>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
