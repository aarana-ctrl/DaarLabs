import { useEffect, useRef, useState } from "react";

/** "+$14.60", "−$5.10", "$0". The sign only where it says something. */
export const money = (n: number, signed = true) => {
  const v = Math.abs(n).toFixed(2).replace(/\.00$/, "");
  if (Math.abs(n) < 0.005) return "$0";
  return `${signed ? (n > 0 ? "+" : "−") : ""}$${v}`;
};

/** Slides children to where they now belong when their order changes. */
export function useReorder<T extends HTMLElement>(key: string) {
  const ref = useRef<T>(null);
  const was = useRef(new Map<string, number>());
  useEffect(() => {
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const now = new Map<string, number>();
    ref.current?.querySelectorAll<HTMLElement>("[data-key]").forEach((el) => {
      const id = el.dataset.key!;
      now.set(id, el.offsetTop);
      const from = was.current.get(id);
      if (still || from === undefined || from === el.offsetTop) return;
      el.animate([{ transform: `translateY(${from - el.offsetTop}px)` }, { transform: "none" }], {
        duration: 420,
        easing: "cubic-bezier(0.23, 1, 0.32, 1)",
      });
    });
    was.current = now;
  }, [key]);
  return ref;
}

/** A line said for a moment, then taken back. */
export function useToast(ms = 2600) {
  const [said, setSaid] = useState<string | null>(null);
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  const say = (s: string) => {
    window.clearTimeout(timer.current);
    setSaid(s);
    timer.current = window.setTimeout(() => setSaid(null), ms);
  };
  return [said, say] as const;
}
