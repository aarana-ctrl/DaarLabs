import { useEffect, useRef, useState, type ReactNode } from "react";
import { lettersOf, type Letter } from "./outline";

/** A word a current can run round, letter by letter. When it does is up to the page's styles (.dl-charged). */
export function Charged({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLSpanElement>(null);
  const [letters, setLetters] = useState<Letter[]>([]);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    let gone = false;
    const read = () => {
      const text = el.querySelector<HTMLElement>("span");
      if (!gone && text) setLetters(lettersOf(text, el.getBoundingClientRect()));
    };
    const ro = new ResizeObserver(() => void document.fonts.ready.then(read));
    ro.observe(el);
    return () => {
      gone = true;
      ro.disconnect();
    };
  }, []);
  return (
    <span className="dl-charged" ref={ref}>
      <span>{children}</span>
      <svg aria-hidden>
        {letters.map((l, i) => (
          <path key={i} d={l.d} pathLength={1} style={{ transitionDelay: `${l.x * 0.7}ms` }} />
        ))}
      </svg>
    </span>
  );
}
