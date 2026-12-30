import {
  Bell,
  BookOpen,
  CalendarCheck,
  CalendarClock,
  CalendarPlus,
  Check,
  ChevronLeft,
  Circle,
  CircleCheck,
  CircleAlert,
  Globe,
  GraduationCap,
  Palette,
  Plus,
  X,
} from "lucide-react";
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { reducedMotion } from "@/components/site/hooks";
import { Dock } from "./Dock";
import { blow, COUNT, createCount } from "./dust";
import { useReorder } from "./kit";
import { createMetal, FINISHES, type Metal } from "./metal";
import { BookFill, CheckDisc, Magnifier, PersonFill } from "./signs";
import { parseTask } from "./taskflow-parse";
import "./taskflow.css";

/*
 * The iPhone app's own screens, to its Swift source: the same sizes, colours, words and sample term. The
 * week is a body of liquid metal, one lobe for each task that waits, with the count beside it in dust.
 * It is 9:41 in here, as it is on the phone's clock.
 */

const DAY = 86400000;
const midnight = () => new Date(new Date().setHours(0, 0, 0, 0));
/** The day so many from today, at an hour of it. */
const at = (days: number, h = 23, m = 59) => {
  const d = midnight();
  d.setDate(d.getDate() + days);
  d.setHours(h, m);
  return d;
};
const now = () => at(0, 9, 41);
const daysTo = (d: Date) =>
  Math.round((new Date(d).setHours(0, 0, 0, 0) - midnight().getTime()) / DAY);
const say = (d: Date, o: Intl.DateTimeFormatOptions) => d.toLocaleDateString("en-US", o);
const clock = (d: Date) => d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });

type Priority = "Low" | "Normal" | "High";
type Task = {
  id: string;
  title: string;
  course?: string;
  due: Date | null;
  timed: boolean;
  event?: boolean;
  priority: Priority;
  done: boolean;
  /** Days ago it was finished. */
  ago?: number;
  planned?: string;
};
const task = (
  title: string,
  course: string | undefined,
  due: Date | null,
  more: Partial<Task> = {},
): Task => ({
  id: title,
  title,
  course,
  due,
  timed: true,
  priority: "Normal",
  done: false,
  ...more,
});
const TERM = (): Task[] => [
  task("HW 4 · Regex proofs", "CSE 331", at(-2), { priority: "High" }),
  task("Problem set 7", "PHYS 122", at(0, 17, 0)),
  task("Read chapter 5", "MATH 208", at(0, 23, 0)),
  task("Office hours with Prof. Lee", "CSE 331", at(1, 14, 30), { event: true }),
  task("Lab report draft", "CHEM 142", at(3), { timed: false }),
  task("Midterm review packet", "MATH 208", at(9), { timed: false }),
  task("Email TA about regrade", undefined, null, { timed: false }),
  task("Peer review", "ENGL 131", at(0), { done: true, ago: 0 }),
  task("Discussion post", "ENGL 131", at(-1), { done: true, ago: 1 }),
  task("Quiz 3", "PHYS 122", at(-3), { done: true, ago: 3 }),
];

const COLOURS = ["#5e7ce2", "#4fa38a", "#d9822b", "#c9a227", "#d45d79", "#6f8796", "#8c6a4f"];
const KNOWN: Record<string, string | undefined> = {
  "CSE 331": "#8c6a4f",
  "PHYS 122": "#d9822b",
  "MATH 208": "#5e7ce2",
  "CHEM 142": "#5e7ce2",
  "ENGL 131": "#6f8796",
};
const colour = (course?: string) =>
  course
    ? (KNOWN[course] ??
      COLOURS[[...course].reduce((h, c) => (h * 33 + c.charCodeAt(0)) >>> 0, 5381) % 7]!)
    : "#8e8e93";

const WHEN = ["Overdue", "Today", "Tomorrow", "This week", "Later", "Someday"] as const;
const urgency = (t: Task) => {
  if (!t.due) return 5;
  const n = daysTo(t.due);
  if (n < 0 || t.due < now()) return 0;
  return n === 0 ? 1 : n === 1 ? 2 : n < 7 ? 3 : 4;
};
const bySoonest = (a: Task, b: Task) =>
  (a.due?.getTime() ?? Infinity) - (b.due?.getTime() ?? Infinity) || 0;
const lateBy = (t: Task) => {
  const n = -daysTo(t.due!);
  return n < 1 ? "Late" : `${n} ${n === 1 ? "day" : "days"} late`;
};
/** "In 7 h", "2 days late". */
const relative = (t: Task) => {
  if (!t.due) return "";
  if (urgency(t) === 0) return lateBy(t);
  const n = daysTo(t.due);
  if (!t.timed) return n === 0 ? "Today" : n === 1 ? "Tomorrow" : `In ${n} days`;
  const h = Math.round((t.due.getTime() - now().getTime()) / 3600000);
  return h < 24 ? `In ${Math.max(h, 1)} h` : `In ${Math.max(n, 1)} ${n > 1 ? "days" : "day"}`;
};
/** The day and the hour, the day left out under a heading that says it. */
const stamp = (t: Task, bare = false) => {
  if (!t.due) return "";
  const n = daysTo(t.due);
  const day =
    n === 0
      ? "Today"
      : n === 1
        ? "Tomorrow"
        : n > 1 && n < 7
          ? say(t.due, { weekday: "short" })
          : say(t.due, { month: "short", day: "numeric" });
  if (!t.timed || n < 0) return day;
  return bare && (n === 0 || n === 1) ? clock(t.due) : `${day} ${clock(t.due)}`;
};

/** The headline number and its words. */
const reading = (tasks: Task[]) => {
  const open = tasks.filter((t) => !t.done);
  const n = (u: number) => open.filter((t) => urgency(t) === u).length;
  const [late, today] = [n(0), n(1)];
  const week = late + today + n(2) + n(3);
  if (late)
    return {
      count: late + today,
      head: today ? "Due now" : "Overdue",
      rest: today ? `${late} late and ${today} due today` : `${late} late`,
      late: true,
    };
  if (today)
    return {
      count: today,
      head: "Due today",
      rest: week > today ? `${week - today} more this week` : "Then a clear week",
    };
  if (week) return { count: week, head: "This week", rest: "Nothing due today" };
  return open.length
    ? { count: open.length, head: "Open", rest: "Nothing due soon" }
    : { count: 0, head: "All clear", rest: "Nothing is waiting on you" };
};

const TABS = [
  ["Today", <CheckDisc key="t" size={27} />],
  ["Courses", <BookFill key="c" size={26} />],
  ["Search", <Magnifier key="s" size={25} />],
  ["You", <PersonFill key="y" size={25} />],
] as const;
type Tab = (typeof TABS)[number][0];
type Over = { task: string } | { course: string } | "new" | "metal" | null;

export default function TaskFlow() {
  const [tasks, setTasks] = useState(TERM);
  const [tab, setTab] = useState<Tab>("Today");
  const [over, setOver] = useState<Over>(null);
  /** What the page over this one was opened from. */
  const [under, setUnder] = useState<Over>(null);
  const [finish, setFinish] = useState(0);
  const [beads, setBeads] = useState<string[]>([]);
  const [note, setNote] = useState<{ text: string; undo?: () => void; on: boolean }>({
    text: "",
    on: false,
  });
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  const root = useRef<HTMLDivElement>(null);
  const dust = useRef<HTMLCanvasElement>(null);
  const metal = useRef<Metal | null>(null);
  const accent = FINISHES[finish]!.accent;

  const tell = (text: string, undo?: () => void) => {
    window.clearTimeout(timer.current);
    setNote({ text, undo, on: true });
    timer.current = window.setTimeout(
      () => setNote((n) => ({ ...n, on: false })),
      undo ? 4000 : 2600,
    );
  };
  const change = (id: string, to: Partial<Task>) =>
    setTasks((all) => all.map((t) => (t.id === id ? { ...t, ...to } : t)));
  /** Checks it off, or back on; its words leave as dust from where they stand. */
  const check = (t: Task, words?: Element | null) => {
    if (t.done) return change(t.id, { done: false, ago: undefined });
    if (words && root.current && dust.current && !reducedMotion()) {
      const r = root.current.getBoundingClientRect();
      const b = words.getBoundingClientRect();
      const k = r.width / 402;
      const size = words.matches("h5") ? 26 : 17;
      blow(dust.current, t.title, {
        x: (b.left - r.left) / k,
        y: (b.top - r.top) / k + size * 0.98,
        size,
        weight: size > 20 ? 600 : 400,
        accent,
      });
    }
    change(t.id, { done: true, ago: 0 });
    metal.current?.shed();
    tell(`Done: ${t.title}`, () => change(t.id, { done: false, ago: undefined }));
  };
  const add = (typed: string) => {
    const { title, course, due, time } = parseTask(typed);
    const id = `${title} ${Date.now()}`;
    if (due && time) due.setHours(Number(time.slice(0, 2)), Number(time.slice(3)));
    else due?.setHours(23, 59);
    setTasks((all) => [...all, task(title, course, due, { id, timed: Boolean(time) })]);
    setOver(null);
    // it flies home once the page it lands on can be seen
    window.setTimeout(() => metal.current?.feed(), 340);
    tell("Added 1 task", () => setTasks((all) => all.filter((t) => t.id !== id)));
  };
  const open = (o: Over) => {
    setUnder(over && typeof over === "object" && "course" in over ? over : null);
    setOver(o);
  };
  const back = () => {
    setOver(under);
    setUnder(null);
  };
  const row = { check, open: (t: Task) => open({ task: t.id }) };
  const shown =
    over && typeof over === "object" && "task" in over && tasks.find((t) => t.id === over.task);

  return (
    <div className="tf" ref={root} style={{ "--hot": accent } as CSSProperties}>
      <Today
        tasks={tasks}
        shown={tab === "Today"}
        finish={finish}
        metal={metal}
        beads={setBeads}
        row={row}
        style={() => setOver("metal")}
        plan={(t) => {
          change(t.id, { planned: "Today 2:00 PM" });
          tell("Blocked today, 2:00 to 3:00 PM");
        }}
      />
      {tab === "Courses" && <Courses tasks={tasks} open={(course) => open({ course })} />}
      {tab === "Search" && <Search tasks={tasks} row={row} />}
      {tab === "You" && <You bead={beads[finish]} tell={tell} />}
      <i className="tf-clock" aria-hidden />
      {tab !== "You" && (
        <button
          type="button"
          className="tf-new"
          aria-label="New task"
          onClick={() => setOver("new")}
        >
          <Plus size={24} strokeWidth={2.6} />
        </button>
      )}
      <Dock tabs={TABS} at={tab} go={setTab} />
      {over && typeof over === "object" && "course" in over && (
        <Course name={over.course} tasks={tasks} row={row} back={back} />
      )}
      {shown && (
        <Detail
          t={shown}
          back={back}
          set={(to) => change(shown.id, to)}
          check={() => {
            check(shown);
            back();
          }}
        />
      )}
      {over === "new" && <Capture add={add} close={() => setOver(null)} />}
      {over === "metal" && (
        <Metals at={finish} pick={setFinish} beads={beads} close={() => setOver(null)} />
      )}
      <canvas className="tf-dust" ref={dust} aria-hidden />
      <p className="tf-note" role="status" data-on={note.on && over !== "metal" ? "" : undefined}>
        <CheckDisc size={20} />
        <span>{note.text}</span>
        {note.undo && (
          <button
            type="button"
            tabIndex={note.on && over !== "metal" ? 0 : -1}
            onClick={() => {
              note.undo!();
              setNote({ ...note, on: false });
            }}
          >
            Undo
          </button>
        )}
      </p>
    </div>
  );
}

const Head = ({ over, children }: { over: string; children: ReactNode }) => (
  <header className="tf-head">
    <small>{over}</small>
    <h4>{children}</h4>
  </header>
);
const Tag = ({ course }: { course?: string }) =>
  course ? (
    <span className="tf-tag">
      <i style={{ background: colour(course) }} />
      {course}
    </span>
  ) : null;

type RowDo = { check: (t: Task, words?: Element | null) => void; open: (t: Task) => void };

/** The circle is a clock as well: its ring fills as the deadline comes closer. */
function Ring({ t, words }: { t: Task; words: RowDo["check"] }) {
  const late = !t.done && urgency(t) === 0;
  const left = t.due && !t.done ? (t.due.getTime() - now().getTime()) / 3600000 : Infinity;
  const near = late ? 1 : left < 24 && t.timed ? 1 - left / 24 : 0;
  return (
    <button
      type="button"
      className="tf-ring"
      role="checkbox"
      aria-checked={t.done}
      aria-label={`${t.done ? "Mark not done" : "Mark done"}: ${t.title}`}
      onClick={(e) => words(t, e.currentTarget.parentElement?.querySelector(".tf-words b"))}
    >
      <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden>
        {t.done ? (
          <>
            <circle cx="12" cy="12" r="11" fill="#f2f2f0" />
            <path d="m7.700 12.3 2.9 3 5.7-6.8" stroke="#121214" strokeWidth="2.2" />
          </>
        ) : (
          <>
            <circle cx="12" cy="12" r="10.5" stroke="rgb(255 255 255 / 0.34)" strokeWidth="1.6" />
            {near > 0 && (
              <circle
                cx="12"
                cy="12"
                r="10.5"
                pathLength="1"
                stroke="var(--hot)"
                strokeWidth="1.8"
                strokeDasharray={`${near} 1`}
                transform="rotate(-90 12 12)"
              />
            )}
          </>
        )}
      </svg>
    </button>
  );
}

function Row({ t, check, open, bare }: RowDo & { t: Task; bare?: boolean }) {
  const late = !t.done && urgency(t) === 0;
  return (
    <div className="tf-row" data-key={t.id} data-done={t.done ? "" : undefined}>
      <Ring t={t} words={check} />
      <button type="button" className="tf-words" onClick={() => open(t)}>
        <span>
          <b>{t.title}</b>
          {(t.course || t.event || t.priority === "High") && (
            <small>
              <Tag course={t.course} />
              {t.event && "Event"}
              {t.priority === "High" && !t.done && <em>Important</em>}
            </small>
          )}
        </span>
        {t.due && !t.done && (
          <span className="tf-due" data-late={late ? "" : undefined}>
            <b>{stamp(t, bare)}</b>
            {(late || (t.timed && relative(t))) && <small>{relative(t)}</small>}
          </span>
        )}
      </button>
    </div>
  );
}

function Today({
  tasks,
  shown,
  finish,
  metal,
  beads,
  row,
  style,
  plan,
}: {
  tasks: Task[];
  shown: boolean;
  finish: number;
  metal: { current: Metal | null };
  beads: (all: string[]) => void;
  row: RowDo;
  style: () => void;
  plan: (t: Task) => void;
}) {
  const open = tasks.filter((t) => !t.done).sort(bySoonest);
  const read = reading(tasks);
  const [focus, ...rest] = open;
  // the next one's title waits until the finished one has blown away
  const [began] = useState(focus?.id);
  const list = useReorder<HTMLDivElement>(open.map((t) => t.id).join());
  const body = useRef<HTMLCanvasElement>(null);
  const grains = useRef<HTMLCanvasElement>(null);
  const count = useRef<ReturnType<typeof createCount> | null>(null);
  const state = {
    lobes: Math.min(read.count, 4),
    urgent: Boolean(read.late),
    ring: !open.length,
    finish,
    shown,
  };
  const first = useRef({ state, beads });
  useEffect(() => {
    const still = reducedMotion();
    metal.current = createMetal(body.current!, first.current.state, still, first.current.beads);
    count.current = createCount(grains.current!, still);
    const c = count.current;
    // drawn as finely as it is shown, when that changes
    const seen = new ResizeObserver(() => c.again());
    seen.observe(grains.current!);
    return () => {
      seen.disconnect();
      metal.current?.dispose();
      metal.current = null;
      c.dispose();
    };
  }, [metal]);
  const { lobes, urgent, ring } = state;
  useEffect(() => {
    metal.current?.set({ lobes, urgent, ring, finish, shown });
  }, [metal, lobes, urgent, ring, finish, shown]);
  const { grain } = FINISHES[finish]!;
  useEffect(() => {
    count.current?.show(read.count ? String(read.count) : "done", grain);
  }, [read.count, grain]);
  /** A finger on the metal pulls a lobe out of it, and the dust parts round it. */
  const feel = (e: React.PointerEvent | null) => {
    if (!e) {
      metal.current?.touch(null);
      count.current?.touch(null);
      return;
    }
    const m = body.current!.getBoundingClientRect();
    metal.current?.touch({
      x: (e.clientX - m.left) / m.width,
      y: (e.clientY - m.top) / m.height,
    });
    const g = grains.current!.getBoundingClientRect();
    count.current?.touch({
      x: ((e.clientX - g.left) / g.width) * COUNT.w,
      y: ((e.clientY - g.top) / g.height) * COUNT.h,
    });
  };
  return (
    <div className="tf-page" ref={list} data-off={shown ? undefined : ""} inert={!shown}>
      <Head over={say(new Date(), { weekday: "long", month: "long", day: "numeric" })}>Today</Head>
      <button type="button" className="tf-glass tf-look" aria-label="Metal" onClick={style}>
        <Palette size={20} strokeWidth={1.9} />
      </button>
      <div
        className="tf-hero"
        role="img"
        aria-label={`${read.count}. ${read.head}. ${read.rest}`}
        onPointerMove={(e) => (e.pointerType === "mouse" || e.buttons) && feel(e)}
        onPointerDown={feel}
        onPointerUp={(e) => e.pointerType !== "mouse" && feel(null)}
        onPointerCancel={() => feel(null)}
        onPointerLeave={() => feel(null)}
      >
        <canvas className="tf-metal" ref={body} />
        <canvas className="tf-count" ref={grains} />
        <p key={read.head + read.rest}>
          <b>
            {read.late && <i />}
            {read.head}
          </b>
          <small>{read.rest}</small>
        </p>
      </div>
      {focus && (
        <section className="tf-next" key={focus.id} data-in={focus.id === began ? undefined : ""}>
          <button type="button" onClick={() => row.open(focus)} aria-label={`Open ${focus.title}`}>
            <p>
              <small>Up next</small>
              <em data-late={read.late ? "" : undefined}>{relative(focus)}</em>
            </p>
            <h5>{focus.title}</h5>
            <small>
              <Tag course={focus.course} />
              {focus.due &&
                (focus.timed
                  ? `${say(focus.due, { weekday: "short" })} ${clock(focus.due)}`
                  : say(focus.due, { weekday: "long", month: "short", day: "numeric" }))}
            </small>
          </button>
          <div>
            <button
              type="button"
              className="tf-white"
              onClick={(e) =>
                row.check(focus, e.currentTarget.closest("section")!.querySelector("h5"))
              }
            >
              <Check size={18} strokeWidth={2.6} aria-hidden />
              Mark done
            </button>
            {!focus.event && (
              <button
                type="button"
                className="tf-glass tf-plan"
                onClick={() => !focus.planned && plan(focus)}
              >
                {focus.planned ? (
                  <CalendarCheck size={17} strokeWidth={2} aria-hidden />
                ) : (
                  <CalendarPlus size={17} strokeWidth={2} aria-hidden />
                )}
                {focus.planned ?? "Plan time"}
              </button>
            )}
          </div>
        </section>
      )}
      <ol className="tf-week" aria-label="The next seven days">
        {Array.from({ length: 7 }, (_, i) => {
          const d = at(i);
          const due = open.filter((t) => t.due && daysTo(t.due) === i).slice(0, 3);
          return (
            <li
              key={i}
              data-now={i ? undefined : ""}
              aria-label={`${say(d, { weekday: "long", day: "numeric" })}, ${due.length} due`}
            >
              <small>{say(d, { weekday: "narrow" })}</small>
              <b>{d.getDate()}</b>
              <span>
                {due.map((t) => (
                  <i key={t.id} style={{ background: colour(t.course) }} />
                ))}
              </span>
            </li>
          );
        })}
      </ol>
      {WHEN.map((name, u) => {
        const some = rest.filter((t) => urgency(t) === u);
        return some.length ? (
          <section className="tf-list" key={name} data-key={name}>
            <h5>
              {name} <span>{some.length}</span>
            </h5>
            {some.map((t) => (
              <Row key={t.id} t={t} {...row} bare />
            ))}
          </section>
        ) : null;
      })}
    </div>
  );
}

const coursesOf = (tasks: Task[]) =>
  [...new Set(tasks.map((t) => t.course).filter((c): c is string => Boolean(c)))]
    .map((name) => {
      const own = tasks.filter((t) => t.course === name);
      const open = own.filter((t) => !t.done).sort(bySoonest);
      return {
        name,
        open,
        done: own.length - open.length,
        total: own.length,
        late: open.some((t) => urgency(t) === 0),
      };
    })
    .sort(
      (a, b) =>
        Number(b.late) - Number(a.late) ||
        (a.open[0]?.due?.getTime() ?? Infinity) - (b.open[0]?.due?.getTime() ?? Infinity) ||
        a.name.localeCompare(b.name),
    );

function Courses({ tasks, open }: { tasks: Task[]; open: (course: string) => void }) {
  const all = coursesOf(tasks);
  const waiting = tasks.filter((t) => !t.done);
  const week = Array.from({ length: 7 }, (_, i) => tasks.filter((t) => t.ago === 6 - i).length);
  const top = Math.max(...week, 1);
  const late = waiting.filter((t) => urgency(t) === 0).length;
  return (
    <div className="tf-page">
      <Head over={`${all.reduce((n, c) => n + c.open.length, 0)} open in ${all.length} courses`}>
        Courses
      </Head>
      <dl className="tf-figures">
        <div>
          <dd>{waiting.filter((t) => urgency(t) < 4).length}</dd>
          <dt>Due this week</dt>
        </div>
        <div data-late={late ? "" : undefined}>
          <dd>{late}</dd>
          <dt>Late</dt>
        </div>
        <div>
          <dd>{week.reduce((a, b) => a + b)}</dd>
          <dt>Done this week</dt>
          <span aria-hidden>
            {week.map((n, i) => (
              <i key={i} style={{ height: Math.max(3, (18 * n) / top) }} />
            ))}
          </span>
        </div>
      </dl>
      <div className="tf-cards">
        {all.map((c, i) => {
          const wide = i === 0 || (i === all.length - 1 && i % 2 === 1);
          const next = c.open[0];
          return (
            <button
              key={c.name}
              type="button"
              className="tf-card"
              data-wide={wide ? "" : undefined}
              onClick={() => open(c.name)}
              style={{ "--c": colour(c.name) } as CSSProperties}
            >
              <header>
                <b>
                  <i />
                  {c.name}
                </b>
                <span>
                  {c.open.length}
                  <small>open</small>
                </span>
              </header>
              <p>
                {next?.title ?? "Nothing open"}
                {next?.due && (
                  <em data-late={urgency(next) === 0 ? "" : undefined}>{relative(next)}</em>
                )}
              </p>
              {wide && (
                <div className="tf-marks">
                  {Array.from({ length: 14 }, (_, d) => {
                    const n = c.open.filter((t) => t.due && daysTo(t.due) === d).length;
                    return <i key={d} data-n={n || undefined} />;
                  })}
                  <small>Today</small>
                  <small>{say(at(13), { month: "short", day: "numeric" })}</small>
                </div>
              )}
              <footer>
                <i style={{ "--done": c.done / c.total } as CSSProperties} />
                <small>
                  {c.done} of {c.total} done
                </small>
              </footer>
            </button>
          );
        })}
      </div>
    </div>
  );
}

const SCOPES = ["All", "Late", "Today", "This week", "Done"] as const;
type Scope = (typeof SCOPES)[number];
const within = (s: Scope, t: Task) =>
  s === "All" ||
  (s === "Done"
    ? t.done
    : !t.done &&
      (s === "Late" ? urgency(t) === 0 : s === "Today" ? urgency(t) === 1 : urgency(t) < 4));

function Search({ tasks, row }: { tasks: Task[]; row: RowDo }) {
  const [q, setQ] = useState("");
  const [scope, setScope] = useState<Scope>("All");
  const found = tasks
    .filter(
      (t) => within(scope, t) && `${t.title} ${t.course}`.toLowerCase().includes(q.toLowerCase()),
    )
    .sort((a, b) => Number(a.done) - Number(b.done) || bySoonest(a, b));
  const plain = !q && scope === "All";
  const groups: [string, Task[]][] = plain
    ? [
        ["Coming up", found.filter((t) => !t.done && t.due).slice(0, 4)],
        ["Recently done", found.filter((t) => t.done)],
      ]
    : [[`${found.length} ${found.length === 1 ? "task" : "tasks"}`, found]];
  return (
    <div className="tf-page">
      <Head over={`${tasks.length} tasks`}>Search</Head>
      <label className="tf-find">
        <Magnifier size={18} />
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Tasks and courses"
          aria-label="Tasks and courses"
        />
      </label>
      <div className="tf-chips">
        {SCOPES.map((s) => {
          const n = s === "All" || s === "Done" ? 0 : tasks.filter((t) => within(s, t)).length;
          return (
            <button
              key={s}
              type="button"
              aria-pressed={s === scope}
              data-late={s === "Late" && n ? "" : undefined}
              onClick={() => setScope(s)}
            >
              {s}
              {n > 0 && <span>{n}</span>}
            </button>
          );
        })}
      </div>
      {groups.map(([name, some]) => (
        <section className="tf-list tf-found" key={name}>
          <h5>{name}</h5>
          {some.map((t) => (
            <Row key={t.id} t={t} {...row} />
          ))}
        </section>
      ))}
    </div>
  );
}

const LINKS: [ReactNode, string, string][] = [
  [<GraduationCap key="1" size={20} />, "Canvas", "Assignments and due dates"],
  [<CircleCheck key="2" size={20} />, "Gradescope", "Homework from every course"],
  [<Globe key="3" size={20} />, "Course calendars", "Dates from course websites"],
  [<CalendarClock key="4" size={20} />, "Calendar", "Find free time and block it"],
  [<Bell key="5" size={20} />, "Notifications", "Before things are due"],
];

function You({ bead, tell }: { bead?: string; tell: (s: string) => void }) {
  const [on, setOn] = useState<string[]>([]);
  return (
    <div className="tf-page">
      <Head over="Sign in to sync with the web">
        <span className="tf-dim">Your name</span>
      </Head>
      {bead && <img className="tf-bead" src={bead} alt="" />}
      <button
        type="button"
        className="tf-white tf-google"
        onClick={() => tell("There is no signing in here: this is a working copy")}
      >
        Sign in with Google
      </button>
      <section className="tf-links">
        <h5>Connections</h5>
        <div>
          {LINKS.map(([sign, name, what]) => (
            <p key={name}>
              <i aria-hidden>{sign}</i>
              <span>
                <b>{name}</b>
                <small>{what}</small>
              </span>
              <button
                type="button"
                aria-pressed={on.includes(name)}
                aria-label={`${name}: ${on.includes(name) ? "connected" : "connect"}`}
                onClick={() =>
                  setOn((all) =>
                    all.includes(name) ? all.filter((x) => x !== name) : [...all, name],
                  )
                }
              >
                {on.includes(name) ? (
                  <Check size={18} strokeWidth={2.6} />
                ) : name === "Notifications" ? (
                  "Allow"
                ) : (
                  "Connect"
                )}
              </button>
            </p>
          ))}
        </div>
      </section>
    </div>
  );
}

const Back = ({ back }: { back: () => void }) => (
  <button type="button" className="tf-glass tf-back" aria-label="Back" onClick={back}>
    <ChevronLeft size={26} strokeWidth={2.2} />
  </button>
);

function Course({
  name,
  tasks,
  row,
  back,
}: {
  name: string;
  tasks: Task[];
  row: RowDo;
  back: () => void;
}) {
  const own = tasks.filter((t) => t.course === name).sort(bySoonest);
  return (
    <div className="tf-over">
      <div className="tf-page">
        <Back back={back} />
        <Head over={`${own.filter((t) => !t.done).length} open`}>{name}</Head>
        {[false, true].map((done) => {
          const some = own.filter((t) => t.done === done);
          return some.length ? (
            <section className="tf-list tf-found" key={String(done)}>
              <h5>{done ? "Done" : "Open"}</h5>
              {some.map((t) => (
                <Row key={t.id} t={t} {...row} />
              ))}
            </section>
          ) : null;
        })}
      </div>
    </div>
  );
}

function Detail({
  t,
  back,
  set,
  check,
}: {
  t: Task;
  back: () => void;
  set: (to: Partial<Task>) => void;
  check: () => void;
}) {
  const [remind, setRemind] = useState(true);
  const pick = <T extends string>(all: readonly T[], on: T, go: (v: T) => void, name: string) => (
    <span className="tf-pick" role="group" aria-label={name}>
      {all.map((v) => (
        <button key={v} type="button" aria-pressed={v === on} onClick={() => go(v)}>
          {v}
        </button>
      ))}
    </span>
  );
  return (
    <div className="tf-over">
      <div className="tf-page">
        <div className="tf-tools">
          <Back back={back} />
          <button
            type="button"
            className="tf-glass"
            aria-label={t.done ? "Mark not done" : "Finish this task"}
            onClick={check}
          >
            {t.done ? <Circle size={24} /> : <CircleCheck size={24} />}
          </button>
        </div>
        <div className="tf-what">
          <small>
            {WHEN[urgency(t)]}
            <Tag course={t.course} />
          </small>
          <h5>{t.title}</h5>
        </div>
        <div className="tf-facts">
          <p>
            <CalendarClock size={19} strokeWidth={1.8} aria-hidden />
            Due
            <span className="tf-when">
              {t.due ? (
                <>
                  <b>{say(t.due, { month: "short", day: "numeric", year: "numeric" })}</b>
                  {t.timed && <b>{clock(t.due)}</b>}
                </>
              ) : (
                "No date"
              )}
            </span>
          </p>
          <p>
            <BookOpen size={19} strokeWidth={1.8} aria-hidden />
            Course
            <span>{t.course ?? "None"}</span>
          </p>
          <p>
            <CalendarCheck size={19} strokeWidth={1.8} aria-hidden />
            Kind
            {pick(
              ["Task", "Event"],
              t.event ? "Event" : "Task",
              (v) => set({ event: v === "Event" }),
              "Kind",
            )}
          </p>
          <p>
            <CircleAlert size={19} strokeWidth={1.8} aria-hidden />
            Priority
            {pick(
              ["Low", "Normal", "High"],
              t.priority,
              (priority) => set({ priority }),
              "Priority",
            )}
          </p>
          <p>
            <Bell size={19} strokeWidth={1.8} aria-hidden />
            Remind me
            <button
              type="button"
              className="tf-toggle"
              role="switch"
              aria-checked={remind}
              aria-label="Remind me"
              onClick={() => setRemind(!remind)}
            />
          </p>
        </div>
      </div>
    </div>
  );
}

/** A page that opens out of the button it came from, for a task written the way it would be said. */
function Capture({ add, close }: { add: (s: string) => void; close: () => void }) {
  const [text, setText] = useState("");
  const field = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    // on glass this would bring the keyboard up over the page before it has been read
    if (window.matchMedia("(pointer: fine)").matches) field.current?.focus({ preventScroll: true });
  }, []);
  const read = text.trim() ? parseTask(text) : null;
  const send = () => read && add(text);
  return (
    <div className="tf-capture">
      <button type="button" className="tf-glass" aria-label="Close" onClick={close}>
        <X size={22} strokeWidth={2.2} />
      </button>
      <textarea
        ref={field}
        rows={3}
        value={text}
        placeholder="Lab report due Friday at 5"
        aria-label="New task"
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => {
          if (e.key !== "Enter") return;
          e.preventDefault();
          send();
        }}
      />
      {/* what it has understood so far */}
      <p data-on={read && (read.course || read.due) ? "" : undefined}>
        <Tag course={read?.course} />
        {read?.due && (
          <span>
            {say(read.due, { weekday: "long" })}
            {read.time && ` at ${clock(new Date(`2000-01-01T${read.time}`))}`}
          </span>
        )}
      </p>
      <button type="button" className="tf-white tf-add" disabled={!read} onClick={send}>
        <Plus size={18} strokeWidth={2.6} aria-hidden />
        Add
      </button>
    </div>
  );
}

function Metals({
  at: on,
  pick,
  beads,
  close,
}: {
  at: number;
  pick: (n: number) => void;
  beads: string[];
  close: () => void;
}) {
  return (
    <div className="tf-metals">
      <button type="button" className="tf-out" aria-label="Close" onClick={close} />
      <div>
        <i aria-hidden />
        <header>
          <h5>Metal</h5>
          <button type="button" onClick={close}>
            Done
          </button>
        </header>
        <span role="group" aria-label="Finish">
          {FINISHES.map((f, i) => (
            <button
              key={f.name}
              type="button"
              aria-label={f.name}
              aria-pressed={i === on}
              onClick={() => pick(i)}
            >
              {beads[i] ? <img src={beads[i]} alt="" /> : <i style={{ background: f.grain }} />}
            </button>
          ))}
        </span>
        <b>{FINISHES[on]!.name}</b>
        <small>{FINISHES[on]!.says}</small>
      </div>
    </div>
  );
}
