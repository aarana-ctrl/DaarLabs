import { useEffect, useRef, useState } from "react";
import { dice, jagged, lettersOf, line, roundBox, type Point } from "./outline";

/** One thing the current reaches: the bolt that gets there, and the edge it then runs round. */
type Leg = {
  bolt: string;
  again: string;
  twigs: string[];
  edge: { d: string; wait: number }[];
  y: number;
};

/**
 * The trident's charge, running on down the page after the trident has gone, to each thing marked
 * data-current in turn. It strikes when that comes into view, runs round its edge and holds. It is
 * part of the page, not a drawing chasing it, so it can't slip however fast the page goes by.
 */
export function Current() {
  const ref = useRef<HTMLDivElement>(null);
  const [legs, setLegs] = useState<Leg[]>([]);
  /** How many have been struck. */
  const [lit, setLit] = useState(0);

  useEffect(() => {
    const box = ref.current?.parentElement;
    if (!box) return;
    let gone = false;
    /** Where each thing is, and how far up the window it has to come to be struck. */
    let stops: { y: number; at: number }[] = [];

    const look = () => {
      const top = box.getBoundingClientRect().top;
      let n = 0;
      for (const s of stops) if (top + s.y < window.innerHeight * s.at) n++;
      // once struck it stays struck
      setLit((was) => Math.max(was, n));
    };
    const measure = () => {
      if (gone) return;
      const o = box.getBoundingClientRect();
      const W = o.width;
      const narrow = W <= 860;
      const next: Leg[] = [];
      let from: Point[] = [[W * 0.494, -50]];
      const els = [...box.querySelectorAll<HTMLElement>("[data-current], .dl-copy")];
      stops = [];
      els.forEach((el, n) => {
        // where it stands in the page, whatever it is doing on the way in
        const [w, h] = [el.offsetWidth, el.offsetHeight];
        let [x, y] = [0, 0];
        for (let e: HTMLElement | null = el; e && e !== box; e = e.offsetParent as HTMLElement) {
          x += e.offsetLeft;
          y += e.offsetTop;
        }
        stops.push({ y: y + Math.min(h * 0.35, 160), at: h > 100 ? 0.78 : 0.9 });
        let edge: Leg["edge"];
        let via: Point[];
        let leave: Point[];
        if (el.dataset.current === "letters") {
          // in at the last letter, through the word backwards, out at the foot of the first
          const letters = lettersOf(el, o);
          const right = Math.max(...letters.map((l) => l.x));
          edge = letters.map((l) => ({ d: l.d, wait: 260 + (right - l.x) * 0.55 }));
          const all = letters.flatMap((l) => l.loop);
          const last = letters.filter((l) => l.x === right).flatMap((l) => l.loop);
          const top = last.reduce((p, q) => (q[1] < p[1] ? q : p), [0, 1e9] as Point);
          const foot = all
            .filter((p) => p[0] < x + w * 0.3)
            .reduce((p, q) => (q[1] > p[1] ? q : p), [0, -1e9] as Point);
          via = narrow ? [[W - 8, top[1] - 46], top] : [top];
          leave = [foot, [Math.max(7, x - 26), foot[1] + 60]];
        } else {
          const r = parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0;
          edge = roundBox(x, y, w, h, r).map((d) => ({ d, wait: 260 }));
          const pill = el.matches(".dl-copy");
          if (pill) {
            // down the margin and in at its end, clear of the words over it
            const side = Math.max(7, x - 26);
            via = [
              [side, y + h / 2 - 26],
              [x, y + h / 2],
            ];
          } else via = [[x + w / 2, y]];
          leave = narrow
            ? [
                [x + w, y + h * 0.7],
                [W - 8, y + h * 0.7 + 60],
              ]
            : [[x + w / 2, y + h]];
        }
        const way = [...from, ...via];
        const draw = (seed: number) => {
          const roll = dice(seed);
          return way.slice(1).flatMap((q, i) => jagged(way[i]!, q, 0.075, roll));
        };
        const main = draw(n * 7 + 3);
        const roll = dice(n + 40);
        const twigs = main
          .filter((_, i) => i > 3 && roll() < 9 / main.length)
          .map((p) => {
            const a = Math.PI * (0.15 + 0.7 * roll()) * (roll() < 0.5 ? 1 : -1) + Math.PI / 2;
            const l = 30 + roll() * 80;
            return line(
              jagged(p, [p[0] + Math.cos(a) * l, p[1] + Math.abs(Math.sin(a)) * l], 0.16, roll),
            );
          });
        next.push({ bolt: line(main), again: line(draw(n * 7 + 5)), twigs, edge, y });
        from = leave;
      });
      setLegs(next);
      look();
    };
    void document.fonts.ready.then(measure);
    const ro = new ResizeObserver(() => void document.fonts.ready.then(measure));
    ro.observe(box);
    window.addEventListener("scroll", look, { passive: true });
    return () => {
      gone = true;
      ro.disconnect();
      window.removeEventListener("scroll", look);
    };
  }, []);

  // what it has reached is lit
  useEffect(() => {
    const els = ref.current?.parentElement?.querySelectorAll("[data-current], .dl-copy") ?? [];
    els.forEach((el, i) => el.toggleAttribute("data-lit", i < lit));
  }, [lit, legs]);

  const on = (i: number) => (i < lit ? "" : undefined);
  return (
    <>
      <div className="hx-current" ref={ref} aria-hidden>
        <svg>
          {legs.map((l, i) => (
            <g key={i} data-on={on(i)}>
              <path className="hx-haze" d={l.bolt} pathLength={1} />
              <path className="hx-bolt" d={l.bolt} pathLength={1} />
              <path className="hx-again" d={l.again} pathLength={1} />
              {l.twigs.map((d, n) => (
                <path key={n} className="hx-twig" d={d} pathLength={1} />
              ))}
              <path className="hx-pulse" d={l.bolt} pathLength={1} />
            </g>
          ))}
        </svg>
      </div>
      <div className="hx-current" data-over="" aria-hidden>
        <svg>
          {legs.map((l, i) => (
            <g key={i} data-on={on(i)}>
              {l.edge.map((e, n) => (
                <path
                  key={n}
                  className="hx-edge"
                  d={e.d}
                  pathLength={1}
                  style={{ transitionDelay: `${Math.round(e.wait)}ms` }}
                />
              ))}
            </g>
          ))}
        </svg>
      </div>
    </>
  );
}
