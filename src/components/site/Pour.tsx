import { useEffect, useRef, useState } from "react";
import type { PourHandle } from "@/components/three/pour-scene";
import type { Themes } from "@/lib/projects-data";
import { reducedMotion } from "./hooks";
import { Pic, pictureAt } from "./Pic";

/**
 * The same screen of a product in two of its themes. The buttons switch it for everyone; where the
 * device can, the switch is a liquid that also follows the pointer and shows the other theme
 * wherever it goes. Without it the second picture opens over the first.
 */
export function Pour({ themes: { caption, looks } }: { themes: Themes }) {
  const [on, setOn] = useState<0 | 1>(0);
  const [gl, setGl] = useState(false);
  const frameRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const handle = useRef<PourHandle | null>(null);
  const onRef = useRef<0 | 1>(0);

  useEffect(() => {
    const frame = frameRef.current;
    const canvas = canvasRef.current;
    if (!frame || !canvas || reducedMotion()) return;
    let gone = false;
    // its code and pictures come when the reader is close to it
    const io = new IntersectionObserver(
      ([e]) => {
        if (!e?.isIntersecting) return;
        io.disconnect();
        import("@/components/three/pour-scene")
          .then(({ mountPour }) =>
            mountPour({
              canvas,
              images: [pictureAt(looks[0].image, 1600), pictureAt(looks[1].image, 1600)],
              first: onRef.current,
            }),
          )
          .then((h) => {
            if (gone) return h.destroy();
            handle.current = h;
            setGl(true);
          })
          .catch(() => undefined);
      },
      { rootMargin: "300px" },
    );
    io.observe(frame);
    return () => {
      gone = true;
      io.disconnect();
      handle.current?.destroy();
      handle.current = null;
      setGl(false);
    };
  }, [looks]);

  const show = (which: 0 | 1, x?: number, y?: number) => {
    const b = frameRef.current!.getBoundingClientRect();
    onRef.current = which;
    setOn(which);
    handle.current?.pour(which, x ?? b.width * 0.5, y ?? b.height);
  };

  return (
    <figure className="cs-pour" data-gl={gl ? "" : undefined}>
      <div
        className="cs-pour-frame"
        ref={frameRef}
        onClick={(e) => {
          const b = e.currentTarget.getBoundingClientRect();
          show(on ? 0 : 1, e.clientX - b.left, e.clientY - b.top);
        }}
      >
        {looks.map((l, i) => (
          <Pic
            key={l.image}
            src={l.image}
            alt={i === on ? `${caption}, ${l.name} theme` : ""}
            eager={i === 0}
            sizes="(max-width: 1440px) 94vw, 1360px"
            data-on={i === on ? "" : undefined}
          />
        ))}
        <canvas ref={canvasRef} aria-hidden />
      </div>
      <figcaption className="cs-pour-foot">
        <span className="cs-cap">{caption}</span>
        <span className="dl-choice" role="group" aria-label="Theme">
          {looks.map((l, i) => (
            <button
              key={l.name}
              type="button"
              aria-pressed={i === on}
              onClick={() => i !== on && show(i as 0 | 1)}
            >
              {l.name}
            </button>
          ))}
        </span>
      </figcaption>
    </figure>
  );
}
