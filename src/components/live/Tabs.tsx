import {
  ChevronLeft,
  ChevronRight,
  Moon,
  Pencil,
  Play,
  Plus,
  Sun,
  TriangleAlert,
} from "lucide-react";
import { useState } from "react";
import { Device } from "./Device";
import { money, useReorder } from "./kit";
import "./tabs.css";

type Player = { id: string; name: string; all: number; admin?: boolean; guest?: boolean };
type Night = Record<string, number | null>;
type Edit = { id: string; on: "web" | "phone" } | null;

/** Every table nets to zero, this one too. */
const PLAYERS: Player[] = [
  { id: "jo", name: "Joslyn G.", all: 30.85 },
  { id: "ad", name: "Aditya S.", all: 23.15 },
  { id: "be", name: "Bella S.", all: 21, admin: true },
  { id: "ma", name: "Mariam Q.", all: -6.2 },
  { id: "he", name: "Hema L.", all: -8.4 },
  { id: "an", name: "Anil K.", all: -25.15 },
  { id: "pa", name: "Paul G.", all: -35.25, guest: true },
];
/** Tonight so far: everyone but Anil has put in what they left with. */
const TONIGHT: Night = { jo: -5, ad: 14.6, be: 6.5, ma: -3.9, he: 2.25, an: null, pa: -8 };
const BUY = 10;
/** Each session's result, oldest first. */
const RUN = [
  2.8, 4.6, -1.1, 5.9, -5.4, -4.8, -2.3, 4.1, 3.4, 9.7, -5.2, 1.2, -6.3, 1, -2.1, -3.2, 3.7, 6.1,
  4.6, 3.4, -3.3, -1.1, 28.85, 5.8,
];
const FROM = Date.UTC(2026, 3, 19);
const dayOf = (i: number) =>
  new Date(FROM + i * 2.65 * 864e5).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });

const tone = (n: number) => (Math.abs(n) < 0.005 ? "even" : n > 0 ? "up" : "down");
const cents = (n: number) => Math.round(n * 100) / 100;

export default function Tabs() {
  const [players, setPlayers] = useState(PLAYERS);
  const [night, setNight] = useState<Night | null>(null);
  const [page, setPage] = useState<"table" | "stats">("table");
  const [edit, setEdit] = useState<Edit>(null);
  const [fund, setFund] = useState(0.35);
  const [asked, setAsked] = useState(false);
  const [dark, setDark] = useState(true);
  const [said, setSaid] = useState("");

  const inPlay = night ? players.filter((p) => night[p.id] !== null) : [];
  const waiting = night ? players.filter((p) => night[p.id] === null) : [];
  const net = night ? cents(inPlay.reduce((s, p) => s + night[p.id]!, 0)) : 0;
  const even = Math.abs(net) < 0.005;

  const begin = () => {
    setNight(TONIGHT);
    setPage("table");
    setSaid("");
    setAsked(false);
  };
  const log = (id: string, n: number) => {
    setNight((s) => s && { ...s, [id]: cents(n) });
    setEdit(null);
    setAsked(false);
  };
  /** Close the night: everyone's result goes on the ledger, and what is left over is dealt with. */
  const settle = (left: "even" | "split" | "fund") => {
    const share = left === "split" ? net / inPlay.length : 0;
    setPlayers((all) =>
      all.map((p) => ({
        ...p,
        all: cents(p.all + (night![p.id] ?? 0) - (night![p.id] === null ? 0 : share)),
      })),
    );
    if (left === "fund") setFund((f) => cents(f + Math.abs(net)));
    setNight(null);
    setAsked(false);
    setSaid("Session 10 settled. Everyone’s total is up to date.");
  };

  const ranked = players.filter((p) => !p.guest).sort((a, b) => b.all - a.all);
  const guests = players.filter((p) => p.guest);
  const board = useReorder<HTMLDivElement>(night ? "" : ranked.map((p) => p.id).join());
  const web = {
    edit: edit?.on === "web" ? edit.id : null,
    open: (id: string) => setEdit({ id, on: "web" }),
  };
  const phone = {
    edit: edit?.on === "phone" ? edit.id : null,
    open: (id: string) => setEdit({ id, on: "phone" }),
  };
  const shut = () => setEdit(null);

  const entry = (p: Player, at: typeof web) =>
    at.edit === p.id ? (
      <Log key={p.id} p={p} now={night![p.id]!} save={(n) => log(p.id, n)} shut={shut} />
    ) : (
      <button type="button" className="tb-row" key={p.id} onClick={() => at.open(p.id)}>
        <Face p={p} />
        <span className="tb-who">
          {p.name}
          {p.guest && <small>Guest</small>}
        </span>
        {night![p.id] === null ? (
          <em className="tb-add">
            <Plus aria-hidden /> Add Entry
          </em>
        ) : (
          <>
            <b data-t={tone(night![p.id]!)}>{money(night![p.id]!)}</b>
            <Pencil aria-hidden />
          </>
        )}
      </button>
    );
  const balance = (
    <div className="tb-card tb-balance">
      <p>
        <span>Table Balance</span>
        <strong data-t={even ? "up" : "down"} role="status">
          {even ? (
            "Balanced"
          ) : (
            <>
              <TriangleAlert aria-hidden /> Off by {money(net, false)}
            </>
          )}
        </strong>
      </p>
      <div className="tb-bar" data-even={even ? "" : undefined}>
        <i style={{ transform: `scaleX(${even ? 1 : Math.max(0.12, 1 - Math.abs(net) / 16)})` }} />
      </div>
    </div>
  );

  return (
    <div className="tb-set">
      <Device kind="laptop" bar={dark ? "dark" : "light"}>
        <div className="tb tb-web" data-dark={dark ? "" : undefined}>
          <aside className="tb-side">
            <p className="tb-logo">Tabs</p>
            <div role="group" aria-label="Pages">
              <button
                type="button"
                aria-pressed={page === "table"}
                onClick={() => setPage("table")}
              >
                My Tables
              </button>
              <button
                type="button"
                aria-pressed={page === "stats"}
                onClick={() => setPage("stats")}
              >
                Analytics
              </button>
            </div>
            <button type="button" className="tb-mode" onClick={() => setDark(!dark)}>
              {dark ? <Sun aria-hidden /> : <Moon aria-hidden />}
              <span>{dark ? "Light" : "Dark"}</span>
            </button>
          </aside>
          <div className="tb-main">
            <header>
              <h4>{page === "stats" ? "Analytics" : night ? "Session 10" : "Poker Club"}</h4>
              {page === "table" && <span>{night ? "Live" : "123456"}</span>}
            </header>
            <div className="tb-body">
              {page === "stats" ? (
                <Stats />
              ) : night ? (
                <>
                  {balance}
                  <h5>Submitted</h5>
                  <div className="tb-card tb-list">{inPlay.map((p) => entry(p, web))}</div>
                  {waiting.length > 0 && (
                    <>
                      <h5>Waiting for</h5>
                      <div className="tb-card tb-list">{waiting.map((p) => entry(p, web))}</div>
                    </>
                  )}
                  {asked && !even ? (
                    <div className="tb-ask">
                      <p>The night is off by {money(net, false)}. Who takes it?</p>
                      <button type="button" className="tb-big" onClick={() => settle("split")}>
                        Split evenly
                      </button>
                      <button type="button" className="tb-line" onClick={() => settle("fund")}>
                        Dispute fund
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      className="tb-big"
                      disabled={waiting.length > 0}
                      onClick={() => (even ? settle("even") : setAsked(true))}
                    >
                      {waiting.length ? `Settle (${waiting.length} missing)` : "Settle Session"}
                    </button>
                  )}
                </>
              ) : (
                <>
                  <button type="button" className="tb-big" onClick={begin}>
                    Start New Session
                  </button>
                  <p className="tb-said" role="status">
                    {said}
                  </p>
                  <div className="tb-card tb-fund">
                    <span>
                      Dispute Fund
                      <b data-t="down">{money(fund, false)}</b>
                    </span>
                    <button type="button" onClick={() => setFund(0)} disabled={!fund}>
                      Clear
                    </button>
                  </div>
                  <h5>Leaderboard</h5>
                  <div className="tb-card tb-list" ref={board}>
                    {ranked.map((p, i) => (
                      <div className="tb-row" key={p.id} data-key={p.id}>
                        <small>#{i + 1}</small>
                        <Face p={p} />
                        <span className="tb-who">
                          {p.name}
                          {p.admin && <em>Admin</em>}
                        </span>
                        <b data-t={tone(p.all)}>{money(p.all)}</b>
                      </div>
                    ))}
                  </div>
                  <h5>Guests</h5>
                  <div className="tb-card tb-list">
                    {guests.map((p) => (
                      <div className="tb-row" key={p.id}>
                        <Face p={p} />
                        <span className="tb-who">{p.name}</span>
                        <b data-t={tone(p.all)}>{money(p.all)}</b>
                      </div>
                    ))}
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      </Device>

      <Device
        kind="phone"
        data-tilt=""
        className="tb-phone"
        bar="light"
        role="group"
        aria-label="The same table on an iPhone"
      >
        <div className="tb">
          <div className="tb-body">
            {night ? (
              <>
                <h4>Session 10</h4>
                {balance}
                <h5>Submitted</h5>
                <div className="tb-each">{inPlay.map((p) => entry(p, phone))}</div>
                {waiting.length > 0 && <h5>Waiting for</h5>}
                <div className="tb-each">{waiting.map((p) => entry(p, phone))}</div>
              </>
            ) : (
              <>
                <span className="tb-round" aria-hidden>
                  <ChevronLeft />
                </span>
                <h4>Poker Club</h4>
                <button type="button" className="tb-go" onClick={begin}>
                  <Play aria-hidden /> Start New Session
                </button>
                <h5>Players</h5>
                <div className="tb-each">
                  {ranked.map((p, i) => (
                    <div className="tb-row" key={p.id}>
                      <small data-n={i + 1}>{i + 1}</small>
                      <span className="tb-who">
                        {p.name}
                        <small>All-time</small>
                      </span>
                      <b data-t={tone(p.all)}>{money(p.all)}</b>
                      <ChevronRight aria-hidden />
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>
        </div>
      </Device>
    </div>
  );
}

function Face({ p }: { p: Player }) {
  return (
    <i className="tb-face" data-g={p.guest ? "" : undefined} aria-hidden>
      {p.name[0]}
    </i>
  );
}

/** What a player sat down with and got up with; the ledger only keeps the difference. */
function Log({
  p,
  now,
  save,
  shut,
}: {
  p: Player;
  now: number | null;
  save: (n: number) => void;
  shut: () => void;
}) {
  const [buy, setBuy] = useState(String(BUY));
  const [end, setEnd] = useState(now === null ? "" : String(cents(BUY + now)));
  const net = Number(end) - Number(buy);
  const good = end !== "" && buy !== "" && Number.isFinite(net) && Number(end) >= 0;
  return (
    <form
      className="tb-log"
      onSubmit={(e) => {
        e.preventDefault();
        if (good) save(net);
      }}
      onKeyDown={(e) => e.key === "Escape" && shut()}
    >
      <p>
        {p.name}
        <b data-t={good ? tone(net) : "even"}>{good ? money(net) : "$0"}</b>
      </p>
      <label>
        Buy-in
        <input inputMode="decimal" value={buy} onChange={(e) => setBuy(e.target.value)} />
      </label>
      <label>
        Final chips
        <input
          autoFocus
          inputMode="decimal"
          value={end}
          placeholder="3.55"
          onChange={(e) => setEnd(e.target.value)}
        />
      </label>
      <button type="submit" disabled={!good}>
        Save
      </button>
    </form>
  );
}

function Stats() {
  const [each, setEach] = useState(false);
  const [at, setAt] = useState<number | null>(null);
  let sum = 0;
  const total = RUN.map((n) => (sum = cents(sum + n)));
  const data = each ? RUN : total;
  const lo = Math.min(-10, ...data);
  const hi = Math.max(...data) * 1.06;
  const X = (i: number) => (i / (data.length - 1)) * 100;
  const Y = (n: number) => 100 - ((n - lo) / (hi - lo)) * 100;
  const line = data
    .map((n, i) => {
      if (!i) return `M0 ${Y(n)}`;
      const m = X(i - 0.5);
      return `C${m} ${Y(data[i - 1]!)} ${m} ${Y(n)} ${X(i)} ${Y(n)}`;
    })
    .join("");
  const won = RUN.filter((n) => n > 0).length;
  const i = at ?? data.length - 1;
  return (
    <>
      <dl className="tb-card tb-sum">
        {[
          ["Net P&L", money(total.at(-1)!), "up"],
          ["Sessions", String(RUN.length), ""],
          ["Win Rate", `${Math.round((won / RUN.length) * 100)}%`, "up"],
          ["Best Session", money(Math.max(...RUN)), "up"],
        ].map(([k, v, t]) => (
          <div key={k}>
            <dt>{k}</dt>
            <dd data-t={t}>{v}</dd>
          </div>
        ))}
      </dl>
      <div className="tb-perf">
        <h5>Performance</h5>
        <div role="group" aria-label="Chart">
          <button type="button" aria-pressed={!each} onClick={() => setEach(false)}>
            Cumulative
          </button>
          <button type="button" aria-pressed={each} onClick={() => setEach(true)}>
            Per Session
          </button>
        </div>
      </div>
      <div className="tb-card tb-chart">
        <p>
          {dayOf(i)} <b data-t={tone(data[i]!)}>{money(data[i]!)}</b>
        </p>
        <div
          tabIndex={0}
          role="slider"
          aria-label="Session"
          aria-valuemin={1}
          aria-valuemax={data.length}
          aria-valuenow={i + 1}
          aria-valuetext={`${dayOf(i)}, ${money(data[i]!)}`}
          onKeyDown={(e) => {
            const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
            if (d) setAt(Math.min(data.length - 1, Math.max(0, i + d)));
          }}
          onPointerMove={(e) => {
            const b = e.currentTarget.getBoundingClientRect();
            const k = (e.clientX - b.left) / b.width;
            setAt(Math.min(data.length - 1, Math.max(0, Math.round(k * (data.length - 1)))));
          }}
          onPointerLeave={() => setAt(null)}
        >
          <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden>
            <path className="tb-zero" d={`M0 ${Y(0)}H100`} />
            {each ? (
              data.map((n, k) => (
                <rect
                  key={k}
                  x={X(k) * 0.97 + 0.4}
                  width="2.4"
                  y={Math.min(Y(0), Y(n))}
                  height={Math.max(0.6, Math.abs(Y(0) - Y(n)))}
                  data-t={tone(n)}
                />
              ))
            ) : (
              <>
                <path className="tb-area" d={`${line}V${Y(0)}H0Z`} />
                <path className="tb-curve" d={line} />
              </>
            )}
          </svg>
          {!each && <i style={{ left: `${X(i)}%`, top: `${Y(data[i]!)}%` }} />}
        </div>
      </div>
    </>
  );
}
