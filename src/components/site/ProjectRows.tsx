import { Link } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { Trident } from "@/components/Trident";
import { projects, type Project } from "@/lib/projects-data";
import { Charged } from "./Charged";
import { Pic } from "./Pic";
import { reducedMotion } from "./hooks";
import { stateOf, vtName } from "./project";

/** Products as wide rows, with the picture of the one under the pointer. Styles: rows.css. */
export function ProjectRows({ list = projects }: { list?: Project[] }) {
  const peekRef = useRef<HTMLDivElement>(null);
  const [on, setOn] = useState<string | null>(null);
  const [last, setLast] = useState(projects[0]!.slug);

  // the picture trails the pointer a little, as if it had weight
  useEffect(() => {
    const el = peekRef.current;
    if (!el) return;
    let raf = 0;
    let x = window.innerWidth / 2;
    let y = window.innerHeight / 2;
    let tx = x;
    let ty = y;
    let then = 0;
    const k = reducedMotion() ? 1e4 : 9;
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - then) / 1000 || 0.016);
      then = now;
      const vx = tx - x;
      x += vx * (1 - Math.exp(-k * dt));
      y += (ty - y) * (1 - Math.exp(-k * dt));
      const tilt = reducedMotion() ? 0 : Math.max(-6, Math.min(6, vx * 0.03));
      el.style.transform = `translate3d(${x}px, ${y}px, 0) translate(-50%, -50%) rotate(${tilt}deg)`;
      raf = Math.abs(tx - x) + Math.abs(ty - y) > 0.3 ? requestAnimationFrame(tick) : 0;
    };
    const move = (e: PointerEvent) => {
      const row = (e.target as Element | null)?.closest?.(".ar-row")?.getBoundingClientRect();
      const half = el.offsetHeight / 2;
      tx = Math.min(
        window.innerWidth - el.offsetWidth * 0.55,
        Math.max(el.offsetWidth * 0.55, e.clientX),
      );
      // under the row it belongs to, or over it near the bottom, so it never covers its own words
      if (row) {
        ty =
          row.bottom + half * 2 < window.innerHeight ? row.bottom + half - 10 : row.top - half + 10;
      }
      if (!raf) {
        then = performance.now();
        raf = requestAnimationFrame(tick);
      }
    };
    window.addEventListener("pointermove", move, { passive: true });
    return () => {
      window.removeEventListener("pointermove", move);
      cancelAnimationFrame(raf);
    };
  }, []);

  return (
    <>
      <ul className="ar-rows">
        {list.map((p) => (
          <li key={p.slug}>
            <Link
              to="/projects/$slug"
              params={{ slug: p.slug }}
              viewTransition
              className="ar-row"
              onPointerEnter={() => {
                setOn(p.slug);
                setLast(p.slug);
              }}
              onPointerLeave={() => setOn(null)}
            >
              <span className="ar-row-name" style={{ viewTransitionName: vtName(p) }}>
                <Charged>{p.name}</Charged>
              </span>
              <span className="ar-row-line">{p.line}</span>
              <span className="ar-row-state" data-live={p.liveUrl ? "" : undefined}>
                {stateOf(p)}
              </span>
            </Link>
          </li>
        ))}
      </ul>
      <div className="ar-peek" ref={peekRef} data-show={on ? "" : undefined} aria-hidden>
        {projects.map((p) => (
          <Peek key={p.slug} p={p} on={p.slug === last} />
        ))}
      </div>
    </>
  );
}

/** A product's picture, as a layer that is uncovered when it becomes the one shown. */
function Peek({ p, on }: { p: Project; on: boolean }) {
  const flag = on ? "" : undefined;
  if (p.cover) {
    return (
      <div className="ar-pic" data-on={flag}>
        <Pic className="ar-pic-shot" src={p.cover} alt="" sizes="440px" />
      </div>
    );
  }
  if (p.coverPhones) {
    return (
      <div className="ar-pic ar-pic-phones" data-on={flag}>
        {p.coverPhones.map((src) => (
          <Pic key={src} src={src} alt="" sizes="160px" />
        ))}
      </div>
    );
  }
  return (
    <div className="ar-pic ar-pic-type" data-on={flag}>
      <Trident strokeWidth={4} />
      <p>{p.name}</p>
      <p>{p.note}. No screens to show yet.</p>
    </div>
  );
}
