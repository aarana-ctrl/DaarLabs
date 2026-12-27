import { useRef, type CSSProperties } from "react";

/** Whether it is being shown or is the reader's to use. It slides: press a side, or drag it across. */
export function Switch({
  on,
  set,
}: {
  /** It is being shown. */
  on: boolean;
  set: (on: boolean) => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const drag = useRef<{ x: number; from: number; at: number; far: boolean } | null>(null);
  const at = on ? 0 : 1;
  const drop = (kept: boolean) => {
    const d = drag.current;
    drag.current = null;
    if (!d?.far) return;
    const el = ref.current!;
    el.removeAttribute("data-held");
    const to = kept ? Math.round(d.at) : at;
    el.style.setProperty("--at", String(to));
    if (to !== at) set(to === 0);
  };
  return (
    <div
      className="lv-switch"
      ref={ref}
      role="group"
      aria-label="Watch it work, or use it yourself"
      style={{ "--at": at } as CSSProperties}
      onPointerDown={(e) => {
        if (e.isPrimary && !e.button) drag.current = { x: e.clientX, from: at, at, far: false };
      }}
      onPointerMove={(e) => {
        const d = drag.current;
        if (!d || !e.isPrimary) return;
        const by = e.clientX - d.x;
        if (!d.far) {
          if (Math.abs(by) < 5) return;
          d.far = true;
          e.currentTarget.setPointerCapture(e.pointerId);
          e.currentTarget.setAttribute("data-held", "");
        }
        d.at = Math.min(1, Math.max(0, d.from + by / (e.currentTarget.clientWidth / 2)));
        e.currentTarget.style.setProperty("--at", String(d.at));
      }}
      onPointerUp={() => drop(true)}
      onPointerCancel={() => drop(false)}
    >
      <button type="button" aria-pressed={on} onClick={() => set(true)}>
        Watch
      </button>
      <button type="button" aria-pressed={!on} onClick={() => set(false)}>
        Take over
      </button>
      {/* the same two words on the thumb, in its ink: only the part it covers is seen */}
      <span className="lv-thumb" aria-hidden>
        <b>Watch</b>
        <b>Take over</b>
      </span>
    </div>
  );
}
