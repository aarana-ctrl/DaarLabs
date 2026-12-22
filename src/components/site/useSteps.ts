import { useCallback, useEffect, useRef, useState } from "react";

/**
 * A tall track with a screen that stays put: scrolling picks which of `n` steps is on. The page keeps
 * its ordinary scroll, so keys, wheel, touch and the scrollbar all work it.
 */
export function useSteps<T extends HTMLElement>(n: number) {
  const trackRef = useRef<T>(null);
  const [step, setStep] = useState(0);
  useEffect(() => {
    const read = () => {
      const el = trackRef.current;
      if (!el) return;
      const b = el.getBoundingClientRect();
      const run = b.height - window.innerHeight;
      const k = run > 0 ? -b.top / run : 0;
      setStep(Math.max(0, Math.min(n - 1, Math.round(k * (n - 1)))));
    };
    read();
    window.addEventListener("scroll", read, { passive: true });
    window.addEventListener("resize", read);
    return () => {
      window.removeEventListener("scroll", read);
      window.removeEventListener("resize", read);
    };
  }, [n]);
  /** Scroll to a step: used when focus moves into one that isn't showing. */
  const go = useCallback(
    (i: number, behavior: ScrollBehavior = "auto") => {
      const el = trackRef.current;
      if (!el) return;
      const run = el.offsetHeight - window.innerHeight;
      if (run <= 0) return;
      const top = el.getBoundingClientRect().top + window.scrollY + (run * i) / (n - 1);
      window.scrollTo({ top, behavior });
    },
    [n],
  );
  return { trackRef, step, go };
}
