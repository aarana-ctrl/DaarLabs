import { Link } from "@tanstack/react-router";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { Live } from "@/components/live/Live";
import { projects, type Project } from "@/lib/projects-data";
import { reducedMotion } from "./hooks";
import { State } from "./Points";
import { vtName } from "./project";
import { SHEETS, tear } from "./tear";

type Hole = { p: Project; key: number; y: number };

/**
 * Every product in a list, and beside it a hole in the paper with the storm behind it and one of them
 * running there. Pointing at another cracks the paper along its row and tears it open on that one.
 * Nothing in the list moves or is covered. Styles: built.css.
 */
export function Built() {
  const holeRef = useRef<HTMLDivElement>(null);
  const [holes, setHoles] = useState<Hole[]>([{ p: projects[0]!, key: 0, y: 50 }]);
  const now = holes[holes.length - 1]!;
  const due = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(due.current), []);

  const open = (p: Project, row: HTMLElement, wait: number) => {
    window.clearTimeout(due.current);
    due.current = window.setTimeout(() => {
      const box = holeRef.current?.getBoundingClientRect();
      // on a small screen there is only the list
      if (!box?.height) return;
      const r = row.getBoundingClientRect();
      const y = Math.min(94, Math.max(6, ((r.bottom - box.top) / box.height) * 100));
      setHoles((was) =>
        was[was.length - 1]!.p === p
          ? was
          : [...was.slice(-1), { p, key: was[was.length - 1]!.key + 1, y }],
      );
    }, wait);
  };
  const settle = useCallback(
    (key: number) => setHoles((was) => was.filter((h) => h.key >= key)),
    [],
  );

  return (
    <div className="bt">
      <ul className="bt-rows">
        {projects.map((p) => (
          <li key={p.slug}>
            <Link
              to="/projects/$slug"
              params={{ slug: p.slug }}
              viewTransition
              className="bt-row"
              data-on={now.p === p ? "" : undefined}
              // passing over a row on the way to another isn't asking for it
              onPointerEnter={(e) => e.pointerType === "mouse" && open(p, e.currentTarget, 90)}
              onPointerLeave={() => window.clearTimeout(due.current)}
              onFocus={(e) =>
                e.currentTarget.matches(":focus-visible") && open(p, e.currentTarget, 0)
              }
            >
              <span className="bt-name" style={{ viewTransitionName: vtName(p) }}>
                {p.name}
              </span>
              <span className="bt-state">
                <State p={p} />
              </span>
              <span className="bt-line">{p.line}</span>
            </Link>
          </li>
        ))}
      </ul>
      <div className="bt-hole" ref={holeRef}>
        {holes.map((h) => (
          <Torn key={h.key} hole={h} done={settle} />
        ))}
      </div>
    </div>
  );
}

function Torn({ hole, done }: { hole: Hole; done: (key: number) => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const { key, y, p } = hole;
  useLayoutEffect(() => {
    const el = ref.current;
    // the first is open when the page arrives
    if (!el || !key) return;
    if (reducedMotion()) return done(key);
    const steps = [0, 0.12, 0.3, 0.5, 0.75, 1];
    const runs = SHEETS.map(({ seed, inset }, i) =>
      el.children[i]!.animate(
        steps.map((t) => ({ clipPath: tear(seed, inset, t, y) })),
        { duration: 520, delay: i * 45, easing: "cubic-bezier(0.3, 0, 0.2, 1)", fill: "backwards" },
      ),
    );
    runs[runs.length - 1]!.finished.then(
      () => done(key),
      () => undefined,
    );
    return () => runs.forEach((a) => a.cancel());
  }, [key, y, done]);
  return (
    <div className="bt-torn" ref={ref}>
      {SHEETS.map(({ seed, inset }, i) => (
        <div key={seed} style={{ clipPath: tear(seed, inset) }}>
          {i === SHEETS.length - 1 && (
            <>
              <i className="dl-rain" aria-hidden />
              <Live p={p} />
            </>
          )}
        </div>
      ))}
    </div>
  );
}
