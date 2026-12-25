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

/** Hand a canvas's graphics memory back at once. A browser allows a page only so many, and Safari ends the oldest. */
const release = (canvas: HTMLCanvasElement) =>
  canvas.getContext("webgl2")?.getExtension("WEBGL_lose_context")?.loseContext();

/** How often a scene the browser has ended is started again before the still picture takes over. */
const TRIES = 3;

/**
 * Mounts a live scene on a canvas once its code and pictures are in. "wait" until then, "on" while
 * it runs, "off" when the device can't run it: the page underneath is complete either way.
 *
 * A canvas is used by one scene only: two on the same one wipe each other's pictures, so a second
 * start (React in development, or a browser that took the graphics away) gets a canvas of its own.
 */
export function useStage<H extends { destroy: () => void | Promise<void> }>(
  mount: (canvas: HTMLCanvasElement, reduced: boolean) => Promise<H>,
) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const handle = useRef<H | null>(null);
  const [gl, setGl] = useState<"wait" | "on" | "off">("wait");
  const mountRef = useRef(mount);
  useEffect(() => {
    let gone = false;
    let tries = 0;
    let late: number | undefined;
    let again: number | undefined;
    let end: (() => void) | null = null;

    const start = () => {
      let canvas = canvasRef.current;
      if (gone || !canvas) return;
      if (canvas.dataset.used !== undefined) {
        const fresh = canvas.cloneNode() as HTMLCanvasElement;
        canvas.replaceWith(fresh);
        canvasRef.current = canvas = fresh;
      }
      canvas.dataset.used = "";
      const own = canvas;
      let over = false;
      const lost = () => {
        end?.();
        if (gone) return;
        setGl("wait");
        if (++tries < TRIES) again = window.setTimeout(start, 250);
        else setGl("off");
      };
      own.addEventListener("webglcontextlost", lost);
      const finish = () => {
        if (over) return;
        over = true;
        own.removeEventListener("webglcontextlost", lost);
        // one still being set up is cleared away when it is done (below): pulling it out halfway breaks it
        if (!handle.current) return;
        const ended = handle.current.destroy();
        handle.current = null;
        void Promise.resolve(ended).finally(() => release(own));
      };
      end = finish;
      const wait = () => {
        // a page opened in the background isn't slow, it just hasn't been drawn yet
        if (document.hidden) late = window.setTimeout(wait, 4000);
        else if (!handle.current && !over) setGl("off");
      };
      window.clearTimeout(late);
      late = window.setTimeout(wait, 12000);
      mountRef
        .current(own, reducedMotion())
        .then(async (h) => {
          if (over) {
            await h.destroy();
            return release(own);
          }
          handle.current = h;
          setGl("on");
        })
        .catch((e: unknown) => {
          release(own);
          if (over) return;
          if (import.meta.env.DEV) console.error(e);
          finish();
          setGl("off");
        });
    };
    // not until React has settled: in development it sets a page up, takes it down and sets it up again
    again = window.setTimeout(start, 0);
    return () => {
      gone = true;
      window.clearTimeout(late);
      window.clearTimeout(again);
      end?.();
    };
  }, []);
  return { canvasRef, gl, handle };
}
