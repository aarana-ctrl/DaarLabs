import { useEffect, useRef, useState } from "react";
import { reducedMotion } from "@/components/site/hooks";

/**
 * Starts fetching a scene's code the moment its page's own code runs, instead of after the page has
 * been put together. Ask for it by calling what this returns; a failed fetch is tried again.
 */
export function early<T>(load: () => Promise<T>) {
  let first: Promise<T> | null = typeof window === "undefined" ? null : load();
  first?.catch(() => (first = null));
  return () => first ?? load();
}

/** Done once the page's arrival has landed (Poster.tsx), so a scene can take over from where it rests. */
export const landed = () =>
  Promise.all(
    [...document.querySelectorAll(".dl-poster > *, .hx-name .hx-word")]
      .flatMap((x) => x.getAnimations())
      .map((a) => a.finished.catch(() => undefined)),
  );

/**
 * Mounts a live scene on a canvas once its code and pictures are in. "wait" until then, "on" while
 * it runs, "off" when the device can't run it: the page underneath is complete either way.
 */
export function useStage<H extends { destroy: () => void }>(
  mount: (canvas: HTMLCanvasElement, reduced: boolean) => Promise<H>,
  /** For a scene further down: set it up in a quiet moment, or when the page is on its way to it. */
  far = false,
) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const handle = useRef<H | null>(null);
  const [gl, setGl] = useState<"wait" | "on" | "off">("wait");
  const mountRef = useRef(mount);
  useEffect(() => {
    let gone = false;
    let late: number | undefined;
    const canvas = canvasRef.current;
    const start = (canvas: HTMLCanvasElement) => {
      late = window.setTimeout(() => {
        if (!handle.current && !gone) setGl("off");
      }, 12000);
      mountRef
        .current(canvas, reducedMotion())
        .then((h) => {
          if (gone) return h.destroy();
          handle.current = h;
          setGl("on");
        })
        .catch((e: unknown) => {
          if (import.meta.env.DEV) console.error(e);
          if (!gone) setGl("off");
        });
    };
    let quiet: number | undefined;
    const now = () => {
      io.disconnect();
      window.clearTimeout(quiet);
      if (!gone) start(canvas!);
    };
    const io = new IntersectionObserver(
      ([e]) => {
        if (e?.isIntersecting) now();
      },
      { rootMargin: "60% 0px" },
    );
    if (canvas && far) {
      io.observe(canvas);
      quiet = window.setTimeout(now, 1600);
    } else if (canvas) start(canvas);
    return () => {
      gone = true;
      io.disconnect();
      window.clearTimeout(quiet);
      window.clearTimeout(late);
      handle.current?.destroy();
      handle.current = null;
    };
  }, [far]);
  return { canvasRef, gl, handle };
}
