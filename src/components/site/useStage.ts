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
) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const handle = useRef<H | null>(null);
  const [gl, setGl] = useState<"wait" | "on" | "off">("wait");
  const mountRef = useRef(mount);
  useEffect(() => {
    let gone = false;
    const late = window.setTimeout(() => {
      if (!handle.current && !gone) setGl("off");
    }, 12000);
    const canvas = canvasRef.current;
    if (canvas)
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
    return () => {
      gone = true;
      window.clearTimeout(late);
      handle.current?.destroy();
      handle.current = null;
    };
  }, []);
  return { canvasRef, gl, handle };
}
