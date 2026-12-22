import { useEffect, useState } from "react";

/** The id a heading is reached by. */
export const idOf = (title: string) =>
  title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

/** A long page's headings, with the one being read lit. Styles: map.css. */
export function ReadingMap({ label, titles }: { label: string; titles: string[] }) {
  const [on, setOn] = useState(0);
  const key = titles.join("|");
  useEffect(() => {
    const els = key.split("|").map((t) => document.getElementById(idOf(t)));
    const read = () => {
      const line = window.innerHeight * 0.38;
      let now = 0;
      els.forEach((el, i) => {
        if (el && el.getBoundingClientRect().top < line) now = i;
      });
      setOn(now);
    };
    read();
    window.addEventListener("scroll", read, { passive: true });
    return () => window.removeEventListener("scroll", read);
  }, [key]);
  return (
    <nav className="rm" aria-label={label}>
      <ul>
        {titles.map((t, i) => (
          <li key={t}>
            <a href={`#${idOf(t)}`} data-on={i === on ? "" : undefined}>
              {t}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}
