import { useEffect, useRef, useState } from "react";

export const reducedMotion = () =>
  typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Marks a page's root once scripts run, so the page reads complete without them. */
export function useScripted<T extends HTMLElement>() {
  const ref = useRef<T | null>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.dataset.js = "";
    return () => {
      delete el.dataset.js;
    };
  }, []);
  return ref;
}

/** Copy a string, with a short-lived "copied" state; falls back to mailto when the clipboard is refused. */
export function useCopy(text: string, ms = 1800) {
  const [copied, setCopied] = useState(false);
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => setCopied(false), ms);
    } catch {
      window.location.href = `mailto:${text}`;
    }
  };
  return { copied, copy };
}

/** Marks an element the first time a good part of it is on screen, for things that arrive once. */
export function useSeen<T extends HTMLElement>(share = 0.3) {
  const ref = useRef<T | null>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(
      (all) => {
        if (!all.at(-1)?.isIntersecting) return;
        el.dataset.seen = "";
        io.disconnect();
      },
      { threshold: share },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [share]);
  return ref;
}
