import { useEffect, useRef } from "react";
import type { LensHandle } from "@/components/three/lens-scene";
import { reducedMotion } from "./hooks";
import { pictureAt } from "./Pic";

/**
 * A drop of water under the pointer that magnifies a screenshot, for reading its small print without
 * opening it. Only for a real pointer; a press still opens the whole picture, which is how everyone
 * else gets to it. There is one live drop at a time.
 */
export function useLens(src: string) {
  const ref = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const frame = ref.current;
    if (
      !frame ||
      reducedMotion() ||
      !window.matchMedia("(hover: hover) and (pointer: fine)").matches
    )
      return;
    let lens: LensHandle | null = null;
    let canvas: HTMLCanvasElement | null = null;
    let turn = 0;
    let off = 0;
    const end = () => {
      turn++;
      lens?.destroy();
      lens = null;
      canvas?.remove();
      canvas = null;
    };
    const enter = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      window.clearTimeout(off);
      if (canvas) return;
      const mine = ++turn;
      const c = document.createElement("canvas");
      c.className = "cs-lens";
      c.setAttribute("aria-hidden", "true");
      canvas = c;
      frame.append(c);
      import("@/components/three/lens-scene")
        .then(({ mountLens }) => mountLens({ canvas: c, src: pictureAt(src, 4000) }))
        .then((h) => {
          if (mine !== turn) return h.destroy();
          lens = h;
          c.dataset.on = "";
        })
        .catch(() => mine === turn && end());
    };
    // long enough for the drop to draw itself in
    const leave = () => {
      window.clearTimeout(off);
      off = window.setTimeout(end, 700);
    };
    frame.addEventListener("pointerenter", enter);
    frame.addEventListener("pointerleave", leave);
    return () => {
      window.clearTimeout(off);
      frame.removeEventListener("pointerenter", enter);
      frame.removeEventListener("pointerleave", leave);
      end();
    };
  }, [src]);
  return ref;
}
