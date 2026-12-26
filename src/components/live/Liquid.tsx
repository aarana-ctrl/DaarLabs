import { GraduationCap, House, Palette, RotateCcw, Search, Sparkles } from "lucide-react";
import { useRef, useState, type CSSProperties, type PointerEvent as Press } from "react";
import { useToast } from "./kit";
import "./liquid.css";

type Area = "adv" | "arts" | "div" | "write" | "sci";
type Course = {
  id: string;
  title: string;
  cr: number;
  fills?: Area[];
  needs?: string[];
  done?: boolean;
};
type View = "plan" | "needs" | "programs" | "look";

const QUARTERS = ["Spring 2026", "Summer 2026", "Autumn 2026", "Winter 2027", "Spring 2027"];
const COURSES: Course[] = [
  { id: "MATH 208", title: "Matrix Algebra", cr: 4, done: true },
  { id: "CSE 311", title: "Foundations of Computing I", cr: 4, done: true },
  { id: "ESS 101", title: "Geology and Society", cr: 5, done: true },
  { id: "EDUC 375", title: "Digital Media Literacy", cr: 5, fills: ["arts"], done: true },
  { id: "STAT 311", title: "Statistical Methods", cr: 5, done: true },
  { id: "CSE 312", title: "Foundations of Computing II", cr: 4, needs: ["CSE 311"] },
  { id: "CSE 332", title: "Data Structures", cr: 4, needs: ["CSE 311"] },
  {
    id: "CSE 446",
    title: "Machine Learning",
    cr: 4,
    fills: ["adv"],
    needs: ["CSE 312", "CSE 332"],
  },
  { id: "CHID 120", title: "Yoga: Past and Present", cr: 5, fills: ["arts", "div"] },
  { id: "CSE 421", title: "Algorithms", cr: 4, fills: ["adv"], needs: ["CSE 312", "CSE 332"] },
  { id: "CSE 333", title: "Systems Programming", cr: 4, fills: ["adv"], needs: ["CSE 332"] },
  { id: "ENGL 282", title: "Composing for the Web", cr: 5, fills: ["write", "arts"] },
];
const PLAN: Record<string, number> = {
  "MATH 208": 0,
  "CSE 311": 0,
  "ESS 101": 0,
  "EDUC 375": 1,
  "STAT 311": 1,
  "CSE 312": 2,
  "CSE 332": 2,
  "CHID 120": 3,
  "CSE 446": 4,
};
/** What Auto Plan adds, best first: the ones that fill the most of what is still open. */
const PICKS: [string, number][] = [
  ["ENGL 282", 2],
  ["CSE 421", 3],
  ["CSE 333", 3],
];
const EARNED = 105;
const NEED: { key: Area; name: string; of: number; had: number; unit: string }[] = [
  { key: "write", name: "Writing", of: 10, had: 5, unit: "cr" },
  { key: "div", name: "Diversity", of: 5, had: 0, unit: "cr" },
  { key: "arts", name: "Arts & Humanities", of: 20, had: 5, unit: "cr" },
  { key: "sci", name: "Natural Sciences", of: 20, had: 20, unit: "cr" },
  { key: "adv", name: "Advanced CSE", of: 7, had: 0, unit: "courses" },
];
const MINORS: [string, string][] = [
  ["Data Science", "2 advanced courses, 5 social science credits"],
  ["Mathematics", "2 required courses"],
  ["Statistics", "5 natural science credits"],
  ["Philosophy", "10 arts and humanities credits"],
];
const THEMES = [
  { id: "goa", name: "Goa Coast", a: "#ff8a6b", b: "#f0b04f" },
  { id: "tea", name: "Tea Gardens", a: "#4fc487", b: "#a583e0" },
  { id: "tahoe", name: "Tahoe", a: "#8f82f0", b: "#6db1f5" },
];
const byId = new Map(COURSES.map((c) => [c.id, c]));

export default function Liquid() {
  const [plan, setPlan] = useState(PLAN);
  const [held, setHeld] = useState<string | null>(null);
  const [over, setOver] = useState<number | null>(null);
  const [view, setView] = useState<View>("plan");
  const [theme, setTheme] = useState(0);
  const [blur, setBlur] = useState(16);
  const [dim, setDim] = useState(14);
  const [minors, setMinors] = useState<string[]>([]);
  const [said, say] = useToast(3600);
  const root = useRef<HTMLDivElement>(null);
  const ghost = useRef<HTMLDivElement>(null);
  const drag = useRef<{ id: string; x: number; y: number; on: boolean } | null>(null);
  const skip = useRef(false);

  /** The course it needs that isn't finished by then, if any. */
  const wants = (id: string, p = plan) =>
    byId.get(id)!.needs?.find((n) => p[n] === undefined || p[n]! >= p[id]!);
  const place = (id: string, q: number) => {
    setHeld(null);
    setOver(null);
    if (plan[id] === q) return;
    const after = { ...plan, [id]: q };
    setPlan(after);
    const own = wants(id, after);
    const broken = Object.keys(after).find(
      (c) => byId.get(c)!.needs?.includes(id) && wants(c, after),
    );
    say(
      own
        ? `${id} needs ${own} first`
        : broken
          ? `${broken} needs ${id} first`
          : `${id} moved to ${QUARTERS[q]}`,
    );
  };
  const auto = () => {
    const add = PICKS.filter(([id]) => plan[id] === undefined);
    setView("plan");
    if (!add.length) return say("Every open requirement has a course");
    setPlan({ ...plan, ...Object.fromEntries(add) });
    say(`Added ${add.map(([id]) => id).join(", ")}: they fill the most of what’s left`);
  };

  const down = (e: Press<HTMLButtonElement>, id: string) => {
    if (e.pointerType !== "mouse" || e.button) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { id, x: e.clientX, y: e.clientY, on: false };
  };
  const move = (e: Press<HTMLButtonElement>) => {
    const d = drag.current;
    if (!d || (!d.on && Math.hypot(e.clientX - d.x, e.clientY - d.y) < 5)) return;
    if (!d.on) {
      d.on = true;
      setHeld(d.id);
    }
    const b = root.current!.getBoundingClientRect();
    const k = b.width / root.current!.offsetWidth;
    ghost.current!.style.transform = `translate(${(e.clientX - b.left) / k}px, ${(e.clientY - b.top) / k}px) translate(-50%, -50%) rotate(-2deg)`;
    const col = document.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLElement>("[data-q]");
    setOver(col && root.current!.contains(col) ? Number(col.dataset.q) : null);
  };
  const up = () => {
    const d = drag.current;
    drag.current = null;
    if (!d?.on) return;
    // the click that follows a drag isn't a press
    skip.current = true;
    window.setTimeout(() => (skip.current = false), 0);
    if (over !== null && over > 0) place(d.id, over);
    else {
      setHeld(null);
      setOver(null);
    }
  };

  const planned = Object.keys(plan).filter((id) => !byId.get(id)!.done);
  const cr = planned.reduce((s, id) => s + byId.get(id)!.cr, 0);
  const share = (n: number) => `${Math.min(100, (n / 180) * 100)}%`;
  const t = THEMES[theme]!;
  const dragging = held && drag.current?.on;

  return (
    <div
      className="lq"
      ref={root}
      style={
        {
          "--q-a": t.a,
          "--q-b": t.b,
          "--q-blur": `${blur}px`,
          "--q-dim": dim / 100,
        } as CSSProperties
      }
      onKeyDown={(e) => e.key === "Escape" && setHeld(null)}
    >
      {THEMES.map((x, i) => (
        <img
          key={x.id}
          className="lq-wall"
          src={`/live/wall-${x.id}.webp`}
          alt=""
          data-on={i === theme ? "" : undefined}
          draggable={false}
        />
      ))}
      <div className="lq-in">
        <div className="lq-nav lq-glass" role="group" aria-label="Views">
          {(
            [
              ["plan", House, "Plan"],
              ["needs", Search, "Requirements"],
              ["programs", GraduationCap, "Minors"],
              ["look", Palette, "Appearance"],
            ] as const
          ).map(([v, Icon, name]) => (
            <button key={v} type="button" aria-pressed={view === v} onClick={() => setView(v)}>
              <Icon aria-hidden />
              <span>{name}</span>
            </button>
          ))}
        </div>
        <header className="lq-hi">
          <h4>Good evening, Steve</h4>
          <p role="status">{said ?? `${cr} credits planned, ${EARNED} earned`}</p>
        </header>

        <div className="lq-main lq-glass" data-view={view}>
          {view === "plan" && (
            <div className="lq-board" data-held={held ? "" : undefined}>
              {QUARTERS.map((q, i) => {
                const list = COURSES.filter((c) => plan[c.id] === i);
                return (
                  <div
                    key={q}
                    className="lq-q"
                    data-q={i}
                    data-over={over === i && i > 0 ? "" : undefined}
                  >
                    <p>
                      <b>{q}</b>
                      {list.reduce((s, c) => s + c.cr, 0)} cr
                    </p>
                    {list.map((c) => {
                      const miss = wants(c.id);
                      return (
                        <button
                          key={c.id}
                          type="button"
                          className="lq-c"
                          data-done={c.done ? "" : undefined}
                          data-miss={miss ? "" : undefined}
                          data-held={held === c.id ? "" : undefined}
                          aria-pressed={c.done ? undefined : held === c.id}
                          onPointerDown={(e) => !c.done && down(e, c.id)}
                          onPointerMove={move}
                          onPointerUp={up}
                          onPointerCancel={up}
                          onClick={() => {
                            if (skip.current) return;
                            if (c.done) say(`${c.id}, ${c.title}: ${c.cr} credits earned`);
                            else setHeld(held === c.id ? null : c.id);
                          }}
                        >
                          <b>
                            {c.id}
                            <i>{c.cr}cr</i>
                          </b>
                          <span>{c.title}</span>
                          <em>{c.done ? "Completed" : miss ? `Needs ${miss}` : "Planned"}</em>
                        </button>
                      );
                    })}
                    {held && !dragging && i > 0 && plan[held] !== i && (
                      <button type="button" className="lq-here" onClick={() => place(held, i)}>
                        Move here
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}
          {view === "needs" && (
            <div className="lq-needs">
              {NEED.map((n) => {
                const from = planned.filter((id) => byId.get(id)!.fills?.includes(n.key));
                const add = from.reduce((s, id) => s + (n.unit === "cr" ? byId.get(id)!.cr : 1), 0);
                const got = Math.min(n.of, n.had + add);
                return (
                  <div key={n.key}>
                    <p>
                      <b>{n.name}</b>
                      <i data-met={got >= n.of ? "" : undefined}>
                        {got >= n.of ? "Met" : `${got}/${n.of} ${n.unit}`}
                      </i>
                    </p>
                    <div className="lq-bar">
                      <i style={{ width: `${(got / n.of) * 100}%` }} />
                      <i style={{ width: `${(n.had / n.of) * 100}%` }} />
                    </div>
                    <span>
                      {from.length
                        ? `Planned: ${from.join(", ")}`
                        : got >= n.of
                          ? "Already earned"
                          : "Nothing planned yet"}
                    </span>
                  </div>
                );
              })}
              {minors.map((m) => (
                <div key={m}>
                  <p>
                    <b>{m}</b>
                    <i>Minor</i>
                  </p>
                  <span>{MINORS.find(([n]) => n === m)![1]}</span>
                </div>
              ))}
            </div>
          )}
          {view === "programs" && (
            <div className="lq-minors">
              <h5>Add a minor to see what it asks for</h5>
              {MINORS.map(([m, need]) => (
                <label key={m}>
                  <input
                    type="checkbox"
                    checked={minors.includes(m)}
                    onChange={() =>
                      setMinors((s) => (s.includes(m) ? s.filter((x) => x !== m) : [...s, m]))
                    }
                  />
                  <span>
                    <b>{m} Minor</b>
                    {need}
                  </span>
                </label>
              ))}
              <button type="button" className="lq-loud" onClick={() => setView("needs")}>
                See requirements
              </button>
            </div>
          )}
          {view === "look" && (
            <div className="lq-look">
              <h5>Theme</h5>
              <div role="group" aria-label="Theme">
                {THEMES.map((x, i) => (
                  <button
                    key={x.id}
                    type="button"
                    aria-pressed={i === theme}
                    onClick={() => setTheme(i)}
                  >
                    <i style={{ backgroundImage: `url(/live/wall-${x.id}.webp)` }} />
                    {x.name}
                  </button>
                ))}
              </div>
              <h5>Glass &amp; background</h5>
              <label>
                Liquid-glass blur <b>{blur}px</b>
                <input
                  type="range"
                  min="0"
                  max="40"
                  value={blur}
                  onChange={(e) => setBlur(+e.target.value)}
                />
              </label>
              <label>
                Background dim <b>{dim}%</b>
                <input
                  type="range"
                  min="0"
                  max="60"
                  value={dim}
                  onChange={(e) => setDim(+e.target.value)}
                />
              </label>
            </div>
          )}
        </div>

        <div className="lq-audit lq-glass">
          <p>Degree audit</p>
          <h5>
            {/* all of the card opens what is still needed */}
            <button type="button" onClick={() => setView(view === "needs" ? "plan" : "needs")}>
              Computer Science (B.S.)
            </button>
          </h5>
          <div className="lq-bar">
            <i style={{ width: share(EARNED + cr) }} />
            <i style={{ width: share(EARNED) }} />
          </div>
          <p className="lq-sum">
            <b>{EARNED + cr} / 180 cr</b>
            {planned.some((id) => wants(id)) ? (
              <em data-bad>Check the order</em>
            ) : (
              <em>On track</em>
            )}
          </p>
        </div>

        <div className="lq-tools lq-glass" role="group" aria-label="Plan">
          <button type="button" className="lq-loud" onClick={auto}>
            <Sparkles aria-hidden /> Auto Plan
          </button>
          <button
            type="button"
            onClick={() => {
              setPlan(PLAN);
              setMinors([]);
              setHeld(null);
            }}
          >
            <RotateCcw aria-hidden /> Reset
          </button>
        </div>
      </div>
      <div className="lq-ghost" ref={ghost} data-on={dragging ? "" : undefined} aria-hidden>
        {held && (
          <>
            <b>{held}</b>
            <span>{byId.get(held)!.title}</span>
          </>
        )}
      </div>
    </div>
  );
}
