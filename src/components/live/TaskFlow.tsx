import {
  Bell,
  Calendar,
  Check,
  Clock,
  Link2,
  ListChecks,
  Moon,
  Plus,
  RefreshCw,
  Sun,
  Trash2,
  X,
  type LucideIcon,
} from "lucide-react";
import { useMemo, useRef, useState } from "react";
import { DAYS, parseTask } from "./taskflow-parse";
import "./taskflow.css";

type Source = "Canvas" | "Gradescope" | "Course" | "Manual";
type Task = {
  id: number;
  title: string;
  due: Date | null;
  time?: string;
  from: Source;
  done?: boolean;
};
type View = "Today" | "Upcoming" | "All Tasks" | "Calendar" | "Completed" | "Integrations";

const today = () => new Date(new Date().setHours(0, 0, 0, 0));
const plus = (n: number) => {
  const d = today();
  d.setDate(d.getDate() + n);
  return d;
};
const away = (d: Date) => Math.round((d.getTime() - today().getTime()) / 864e5);

const START = (): Task[] => [
  { id: 1, title: "Lab Report Draft", due: plus(-2), time: "17:00", from: "Course" },
  { id: 2, title: "Skills problems 3 [MATH 208 C]", due: plus(-1), from: "Canvas" },
  { id: 3, title: "CSE 360 Milestone 2", due: plus(0), time: "23:59", from: "Gradescope" },
  { id: 4, title: "Conceptual problems 3 [MATH 208 C]", due: plus(0), from: "Canvas" },
  { id: 5, title: "Homework 6 (Programming) [STAT 311 B]", due: plus(1), from: "Canvas" },
  {
    id: 6,
    title: "Takeaways from Module 01 [EDUC 375 A]",
    due: plus(2),
    time: "15:00",
    from: "Canvas",
  },
  { id: 7, title: "Mineral Identification [ESS 101 B]", due: plus(4), from: "Canvas" },
  { id: 8, title: "Problem set 7", due: plus(9), time: "23:59", from: "Gradescope" },
  { id: 9, title: "Read chapter 4", due: plus(-3), from: "Manual", done: true },
];
/** What the feeds hold that hasn't been pulled in yet; the last is already on the list. */
const FEED = (): Omit<Task, "id">[] => [
  { title: "Midterm review quiz [MATH 208 C]", due: plus(3), time: "12:00", from: "Canvas" },
  { title: "Worksheet 8", due: plus(5), from: "Course" },
  { title: "Problem set 7", due: plus(9), time: "23:59", from: "Canvas" },
];

const VIEWS: [View, LucideIcon][] = [
  ["Today", Calendar],
  ["Upcoming", Clock],
  ["All Tasks", ListChecks],
  ["Calendar", Calendar],
  ["Completed", Check],
  ["Integrations", Link2],
];

const clock = (t: string) => {
  const [h, m] = t.split(":").map(Number) as [number, number];
  return `${h % 12 || 12}:${String(m).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`;
};
const when = (d: Date | null, time?: string) => {
  if (!d) return "No date";
  const n = away(d);
  const day =
    n === 0
      ? "Today"
      : n === 1
        ? "Tomorrow"
        : n > 1 && n < 7
          ? DAYS[d.getDay()]!
          : d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
  return time ? `${day} · ${clock(time)}` : day;
};
const groupOf = (t: Task) => {
  const n = t.due ? away(t.due) : 99;
  return n < 0 ? "Overdue" : n === 0 ? "Today" : n < 7 ? "This week" : "Later";
};

export default function TaskFlow() {
  const [tasks, setTasks] = useState(START);
  const [view, setView] = useState<View>("All Tasks");
  const [day, setDay] = useState<number | null>(null);
  const [text, setText] = useState("");
  const [dark, setDark] = useState(false);
  const [sync, setSync] = useState<"idle" | "busy" | "done">("idle");
  const [fresh, setFresh] = useState<number[]>([]);
  /** The one whose details are open. */
  const [picked, setPicked] = useState<number | null>(null);
  const next = useRef(20);
  const heard = useMemo(() => (text.trim() ? parseTask(text) : null), [text]);

  const open = tasks.filter((t) => !t.done);
  const byDue = (a: Task, b: Task) =>
    (a.due?.getTime() ?? 9e15) - (b.due?.getTime() ?? 9e15) ||
    (a.time ?? "99").localeCompare(b.time ?? "99");
  const shown = (
    view === "Completed"
      ? tasks.filter((t) => t.done)
      : day !== null
        ? open.filter((t) => t.due && away(t.due) === day)
        : view === "Today"
          ? open.filter((t) => t.due && away(t.due) <= 0)
          : view === "Upcoming"
            ? open.filter((t) => t.due && away(t.due) > 0)
            : open
  ).sort(byDue);
  const groups = ["Overdue", "Today", "This week", "Later"]
    .map((g) => ({ g, list: shown.filter((t) => groupOf(t) === g) }))
    .filter((x) => x.list.length);
  const late = open.filter((t) => t.due && away(t.due) <= 0).length;
  const sunday = -today().getDay();

  const put = (list: Omit<Task, "id">[]) => {
    const ids = list.map(() => next.current++);
    setTasks((all) => [...all, ...list.map((t, i) => ({ ...t, id: ids[i]! }))]);
    setFresh(ids);
  };
  const add = () => {
    if (!heard) return;
    put([{ title: heard.title, due: heard.due, time: heard.time, from: "Manual" }]);
    setText("");
    setDay(null);
    if (view === "Completed" || view === "Integrations") setView("All Tasks");
    else if (heard.due && view === "Today" && away(heard.due) > 0) setView("All Tasks");
  };
  const pull = () => {
    if (sync !== "idle") return;
    setSync("busy");
    window.setTimeout(() => {
      // the same title on the same day is one assignment, whichever feed it came from
      put(FEED().filter((f) => !tasks.some((t) => t.title === f.title && +t.due! === +f.due!)));
      setSync("done");
    }, 900);
  };

  const tick = (id: number) =>
    setTasks((all) => all.map((x) => (x.id === id ? { ...x, done: !x.done } : x)));
  const chosen = tasks.find((t) => t.id === picked);

  const row = (t: Task) => (
    <li
      key={t.id}
      className="tf-task"
      data-g={t.done ? "Done" : groupOf(t)}
      data-new={fresh.includes(t.id) ? "" : undefined}
      data-open={picked === t.id ? "" : undefined}
    >
      <button
        type="button"
        className="tf-tick"
        role="checkbox"
        aria-checked={Boolean(t.done)}
        aria-label={t.title}
        onClick={() => tick(t.id)}
      >
        <Check aria-hidden strokeWidth={3.5} />
      </button>
      {/* all of the row opens it */}
      <button
        type="button"
        className="tf-title"
        aria-expanded={picked === t.id}
        onClick={() => setPicked(picked === t.id ? null : t.id)}
      >
        {t.title}
      </button>
      <span className="tf-due">
        <Calendar aria-hidden />
        {when(t.due, t.time)}
        <Bell aria-hidden />
      </span>
      <span className="tf-from" data-from={t.from}>
        {t.from}
      </span>
    </li>
  );

  return (
    <div className="tf" data-dark={dark ? "" : undefined}>
      <aside className="tf-side">
        <p className="tf-logo">
          <span aria-hidden>
            <i />
            <i />
            <i />
          </span>
          TaskFlow
        </p>
        <div className="tf-nav" role="group" aria-label="Views">
          {VIEWS.map(([v, Icon]) => (
            <button
              key={v}
              type="button"
              aria-pressed={view === v}
              onClick={() => {
                setView(v);
                setDay(null);
                setPicked(null);
              }}
            >
              <Icon aria-hidden />
              <span>{v}</span>
              {v === "Today" && late > 0 && <b>{late}</b>}
            </button>
          ))}
        </div>
        <button
          type="button"
          className="tf-dark"
          onClick={() => setDark(!dark)}
          aria-pressed={dark}
        >
          {dark ? <Sun aria-hidden /> : <Moon aria-hidden />}
          <span>{dark ? "Light mode" : "Dark mode"}</span>
        </button>
      </aside>
      <div className="tf-main">
        <header className="tf-head">
          <h4>{view === "Calendar" || view === "Integrations" ? view : "Good evening, Aaditya"}</h4>
          {view !== "Calendar" && view !== "Integrations" && (
            <div className="tf-week" role="group" aria-label="Show one day">
              {DAYS.map((d, i) => {
                const n = sunday + i;
                return (
                  <button
                    key={d}
                    type="button"
                    data-now={n === 0 ? "" : undefined}
                    aria-pressed={day === n}
                    aria-label={plus(n).toDateString()}
                    onClick={() => {
                      setDay(day === n ? null : n);
                      if (view === "Completed") setView("All Tasks");
                    }}
                  >
                    <span>{d.slice(0, 2)}</span>
                    <b>{plus(n).getDate()}</b>
                    {open.some((t) => t.due && away(t.due) === n) && <i />}
                  </button>
                );
              })}
            </div>
          )}
        </header>
        {view === "Integrations" ? (
          <div className="tf-body">
            <div className="tf-feeds">
              <button
                type="button"
                className="tf-sync"
                data-busy={sync === "busy" ? "" : undefined}
                onClick={pull}
              >
                <RefreshCw aria-hidden />
                {sync === "busy" ? "Syncing" : sync === "done" ? "Up to date" : "Sync Now"}
              </button>
              <p role="status">
                {sync === "done"
                  ? "Two new assignments. Problem set 7 was in two feeds, so it was kept once."
                  : "Assignments come in from each feed every six hours."}
              </p>
            </div>
            {(
              [
                ["C", "Canvas", "Covers Canvas and most Gradescope assignments"],
                ["G", "Gradescope", "For schools with a calendar feed of their own"],
                ["↗", "Course websites", "CSE 311, and as many more as you like"],
              ] as const
            ).map(([k, name, say]) => (
              <div className="tf-feed" key={name} data-k={name}>
                <i aria-hidden>{k}</i>
                <span>
                  <b>{name}</b>
                  {say}
                </span>
                <em>Connected</em>
              </div>
            ))}
          </div>
        ) : view === "Calendar" ? (
          <Month
            tasks={tasks}
            pick={(n) => {
              setView("All Tasks");
              setDay(n);
            }}
          />
        ) : (
          <div className="tf-body">
            <form
              className="tf-add"
              onSubmit={(e) => {
                e.preventDefault();
                add();
              }}
            >
              <Plus aria-hidden />
              <input
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder="Add a task... “CS hw tuesday at 11pm”"
                aria-label="Add a task"
                enterKeyHint="done"
              />
              {heard && (
                <>
                  <span className="tf-heard">{when(heard.due, heard.time)}</span>
                  <button type="submit">Add</button>
                </>
              )}
            </form>
            {view === "Completed" ? (
              <ul>{shown.map(row)}</ul>
            ) : (
              groups.map(({ g, list }) => (
                <section key={g}>
                  <h5 data-g={g}>
                    {g} <b>{list.length}</b>
                  </h5>
                  <ul>{list.map(row)}</ul>
                </section>
              ))
            )}
            {!shown.length && <p className="tf-none">Nothing here. Enjoy it.</p>}
          </div>
        )}
      </div>
      {chosen && (
        <aside className="tf-detail" aria-label="Task details">
          <header>
            <h5>Task Details</h5>
            <button
              type="button"
              aria-label="Delete"
              onClick={() => {
                setTasks((all) => all.filter((t) => t.id !== chosen.id));
                setPicked(null);
              }}
            >
              <Trash2 aria-hidden />
            </button>
            <button type="button" aria-label="Close" onClick={() => setPicked(null)}>
              <X aria-hidden />
            </button>
          </header>
          <h4>{chosen.title}</h4>
          <dl>
            <dt>Due</dt>
            <dd>{when(chosen.due, chosen.time)}</dd>
            <dt>Came from</dt>
            <dd>
              {chosen.from === "Manual"
                ? "Added manually"
                : chosen.from === "Course"
                  ? "Course website"
                  : chosen.from}
            </dd>
          </dl>
          <button type="button" className="tf-finish" onClick={() => tick(chosen.id)}>
            <Check aria-hidden strokeWidth={3} />
            {chosen.done ? "Not done after all" : "Mark as done"}
          </button>
        </aside>
      )}
    </div>
  );
}

function Month({ tasks, pick }: { tasks: Task[]; pick: (n: number) => void }) {
  const first = today();
  first.setDate(1);
  const start = away(first) - first.getDay();
  return (
    <div className="tf-body">
      <div className="tf-month">
        {DAYS.map((d) => (
          <span key={d}>{d.slice(0, 3)}</span>
        ))}
        {Array.from({ length: 35 }, (_, i) => {
          const n = start + i;
          const d = plus(n);
          const due = tasks.filter((t) => t.due && away(t.due) === n);
          return (
            <button
              key={n}
              type="button"
              data-out={d.getMonth() !== first.getMonth() ? "" : undefined}
              data-now={n === 0 ? "" : undefined}
              aria-label={`${d.toDateString()}, ${due.length} due`}
              onClick={() => pick(n)}
            >
              {d.getDate()}
              <span>
                {due.map((t) => (
                  <i key={t.id} data-from={t.done ? "Done" : t.from} />
                ))}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
