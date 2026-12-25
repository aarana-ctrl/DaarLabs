import { Link } from "@tanstack/react-router";
import { Check, Copy } from "lucide-react";
import { useEffect, useRef } from "react";
import { Trident } from "@/components/Trident";
import { CONTACT_EMAIL } from "@/lib/contact-shared";
import { projects } from "@/lib/projects-data";
import { useCopy } from "./hooks";
import { DESCRIPTION } from "./studio";

/* The site's chrome in the new design: nav, footer, and the close every page can end on. */

export const GITHUB = "https://github.com/aarana-ctrl";
export const LINKEDIN = "https://www.linkedin.com/in/aaditya-rana-37868722b/";

export function Wordmark() {
  return (
    <Link to="/" activeOptions={{ exact: true }} viewTransition className="dl-wordmark">
      <Trident className="dl-wordmark-mark" strokeWidth={5.4} />
      DaarLabs
    </Link>
  );
}

/**
 * Fixed at the top. Clear over the page's first screen, it takes a veil once the page moves, steps
 * out of the way on the way down and comes back on the way up. Focus inside it always shows it.
 */
export function SiteNav({
  touch = false,
}: {
  /** The last link is the button to press. */ touch?: boolean;
}) {
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    let last = window.scrollY;
    let raf = 0;
    const update = () => {
      raf = 0;
      const y = window.scrollY;
      const dy = y - last;
      last = y;
      el.toggleAttribute("data-solid", y > 24);
      if (y < 200) el.removeAttribute("data-hidden");
      else if (dy > 6) el.setAttribute("data-hidden", "");
      else if (dy < -6) el.removeAttribute("data-hidden");
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      cancelAnimationFrame(raf);
    };
  }, []);

  return (
    <>
      <a className="dl-skip" href="#main">
        Skip to content
      </a>
      <header className="dl-nav" ref={ref}>
        <div className="dl-wrap dl-nav-in">
          <Wordmark />
          <nav aria-label="Main">
            <ul>
              <li>
                <Link to="/projects" viewTransition>
                  Work
                </Link>
              </li>
              <li>
                <Link to="/founders" viewTransition>
                  Founder
                </Link>
              </li>
              <li>
                <Link to="/contact" className={touch ? "dl-nav-touch" : undefined} viewTransition>
                  {touch && <span>Get in touch</span>}
                  {touch ? <span aria-hidden>Contact</span> : "Contact"}
                </Link>
              </li>
            </ul>
          </nav>
        </div>
      </header>
    </>
  );
}

const PAGES = [
  { to: "/projects", label: "Work" },
  { to: "/founders", label: "Founder" },
  { to: "/contact", label: "Contact" },
  { to: "/privacy", label: "Privacy" },
] as const;

export function SiteFooter() {
  return (
    <footer className="dl-foot">
      <div className="dl-wrap dl-foot-in">
        <div className="dl-foot-who">
          <Wordmark />
          <p>{DESCRIPTION}</p>
        </div>
        <nav aria-label="Pages">
          <ul>
            {PAGES.map((p) => (
              <li key={p.to}>
                <Link to={p.to} viewTransition className="dl-link">
                  {p.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <nav aria-label="Products">
          <ul>
            {projects.map((p) => (
              <li key={p.slug}>
                <Link
                  to="/projects/$slug"
                  params={{ slug: p.slug }}
                  viewTransition
                  className="dl-link"
                >
                  {p.name}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <ul>
          <li>
            <a href={`mailto:${CONTACT_EMAIL}`} className="dl-link">
              {CONTACT_EMAIL}
            </a>
          </li>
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
        </ul>
      </div>
    </footer>
  );
}

/** The ask every page can end on: the address to copy, and the other ways in. */
export function ContactClose({ title = "Hiring, or building something?" }: { title?: string }) {
  const { copied, copy } = useCopy(CONTACT_EMAIL);
  return (
    <section className="dl-close" aria-labelledby="dl-close-h">
      <div className="dl-wrap dl-close-in">
        <h2 id="dl-close-h" className="dl-close-title">
          {title}
        </h2>
        <p className="dl-close-line">Email is the quickest way to reach me.</p>
        <button
          type="button"
          className="dl-copy"
          data-strike
          onClick={copy}
          data-copied={copied || undefined}
          aria-label={copied ? "Email address copied" : `Copy the email address, ${CONTACT_EMAIL}`}
        >
          <span className="dl-copy-face" data-face="idle">
            {CONTACT_EMAIL}
            <Copy aria-hidden />
          </span>
          <span className="dl-copy-face" data-face="done">
            Copied
            <Check aria-hidden />
          </span>
        </button>
        <span className="dl-sr" role="status">
          {copied ? "Email address copied" : ""}
        </span>
        <ul className="dl-close-links">
          <li>
            <Link to="/contact" viewTransition className="dl-link">
              Use the contact form
            </Link>
          </li>
          <li>
            <a href={GITHUB} target="_blank" rel="noreferrer" className="dl-link">
              GitHub
            </a>
          </li>
          <li>
            <a href={LINKEDIN} target="_blank" rel="noreferrer" className="dl-link">
              LinkedIn
            </a>
          </li>
        </ul>
      </div>
    </section>
  );
}
