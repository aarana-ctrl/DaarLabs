import {
  ChartColumn,
  ChartLine,
  ChevronLeft,
  ChevronRight,
  ClipboardPen,
  Clock,
  Trophy,
  TriangleAlert,
  X,
} from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { Device } from "./Device";
import { money } from "./kit";
import { CheckDisc, WarnFill } from "./signs";
import { cents, dayOf, tone, type Night, type Player } from "./Tabs";
import "./tabsphone.css";

/** The iPhone app as one player has it, to its Swift source: the table, the session, and logging. */
export function TabsPhone({
  me,
  players,
  past,
  night,
  net,
  log,
}: {
  me: Player;
  players: Player[];
  /** What each took from every session so far. */
  past: Record<string, number[]>;
  night: Night | null;
  net: number;
  log: (n: number) => void;
}) {
  /** The session, or the player whose page is open; the table under them. */
  const [at, setAt] = useState<string | null>(null);
  const [sheet, setSheet] = useState<"log" | "board" | null>(null);
  const live = night !== null;
  // when the session is settled there is nothing left to look at or log
  useEffect(() => {
    if (live) return;
    setAt((x) => (x === "session" ? null : x));
    setSheet((x) => (x === "log" ? null : x));
  }, [live]);
  const logged = night ? players.filter((p) => night[p.id] !== null) : [];
  const waiting = night ? players.filter((p) => night[p.id] === null) : [];
  const full = live && !waiting.length;
  const who = players.find((p) => p.id === at);

  return (
    <Device
      kind="phone"
      data-tilt=""
      className="tb-phone"
      bar="light"
      role="group"
      aria-label="The same table on Anil’s iPhone"
    >
      <div className="ti">
        <div className="ti-page" key={at} inert={sheet !== null}>
          {who ? (
            <PlayerPage p={who} past={past[who.id]!} back={() => setAt(null)} />
          ) : at === "session" && night ? (
            <>
              <div className="ti-nav">
                <button type="button" onClick={() => setAt(null)}>
                  <ChevronLeft size={22} strokeWidth={2.5} aria-hidden /> Back
                </button>
                <b>Session 10</b>
              </div>
              <div className="ti-in">
                <div className="ti-card ti-ses">
                  <span>
                    <b>Session 10 — Active</b>
                    <small>Started today</small>
                  </span>
                  <span>
                    <strong>
                      {logged.length}/{players.length}
                    </strong>
                    <small>entries in</small>
                  </span>
                </div>
                <div className="ti-card ti-bal">
                  <p>
                    <b>Table Balance</b>
                    {full && Math.abs(net) < 0.005 ? (
                      <em data-t="up">
                        <CheckDisc size={17} /> Balanced
                      </em>
                    ) : (
                      <em data-t="down">
                        <WarnFill size={17} /> Off by {money(net, false)}
                      </em>
                    )}
                  </p>
                  <Split of={logged.map((p) => night[p.id]!)} />
                </div>
                <h5>Submitted</h5>
                {logged.map((p) => (
                  <div className="ti-row" key={p.id}>
                    <i data-t={tone(night[p.id]!)}>{p.name[0]}</i>
                    <span>
                      <b>{p.name}</b>
                      <small>Buy-in $10 · Out {money(cents(10 + night[p.id]!), false)}</small>
                    </span>
                    <strong data-t={tone(night[p.id]!)}>{money(night[p.id]!)}</strong>
                  </div>
                ))}
                {waiting.length > 0 && <h5>Waiting for</h5>}
                {waiting.map((p) => (
                  <div className="ti-row" key={p.id}>
                    <i>{p.name[0]}</i>
                    <span>{p.name}</span>
                    <em className="ti-wait">Pending</em>
                  </div>
                ))}
              </div>
            </>
          ) : (
            <>
              <div className="ti-nav">
                <button
                  type="button"
                  className="ti-cup"
                  aria-label="Leaderboard"
                  onClick={() => setSheet("board")}
                >
                  <Trophy size={21} strokeWidth={2.4} aria-hidden />
                </button>
              </div>
              <div className="ti-in">
                <h4>Poker Club</h4>
                <div className="ti-card ti-ref">
                  <span>
                    <small>Reference Code</small>
                    <strong>123456</strong>
                  </span>
                  <span>
                    <small>Players</small>
                    <strong>{players.length}</strong>
                  </span>
                </div>
                {live ? (
                  <>
                    <button
                      type="button"
                      className="ti-card ti-live"
                      onClick={() => setAt("session")}
                    >
                      <i aria-hidden />
                      <span>
                        <b>Session 10 — Live</b>
                        <small data-t={full ? "up" : undefined} role="status">
                          {logged.length}/{players.length} entries · Started today
                        </small>
                      </span>
                      <em>View</em>
                    </button>
                    <button type="button" className="ti-line" onClick={() => setSheet("log")}>
                      <ClipboardPen size={19} aria-hidden /> Log My Entry
                    </button>
                  </>
                ) : (
                  <p className="ti-idle">
                    <Clock size={19} aria-hidden /> Waiting for admin to start a session
                  </p>
                )}
                <h5>Players</h5>
                {players.map((p, i) => (
                  <button
                    type="button"
                    className="ti-row ti-rank"
                    key={p.id}
                    onClick={() => setAt(p.id)}
                  >
                    <small data-n={i + 1}>{i + 1}</small>
                    <i>{p.name[0]}</i>
                    <span>
                      <b>{p.name}</b>
                      <small>All-time</small>
                    </span>
                    {p.admin && <em className="ti-admin">Admin</em>}
                    <strong data-t={tone(p.all)}>{money(p.all)}</strong>
                    <ChevronRight size={15} strokeWidth={2.6} aria-hidden />
                  </button>
                ))}
              </div>
            </>
          )}
        </div>
        {sheet === "log" && night && (
          <Entry who={me.name} had={night[me.id]!} log={log} shut={() => setSheet(null)} />
        )}
        {sheet === "board" && <Board players={players} shut={() => setSheet(null)} />}
      </div>
    </Device>
  );
}

/** One player's record at this table: PlayerDetailView.swift. */
function PlayerPage({ p, past, back }: { p: Player; past: number[]; back: () => void }) {
  const [bars, setBars] = useState(false);
  let sum = 0;
  const line = past.map((n) => (sum = cents(sum + n)));
  const data = bars ? past : line;
  const top = Math.max(0, ...data);
  const low = Math.min(0, ...data);
  const Y = (n: number) => 100 - ((n - low) / (top - low || 1)) * 100;
  const X = (i: number) => (i / (data.length - 1)) * 100;
  const curve = data
    .map((n, i) => {
      if (!i) return `M0 ${Y(n)}`;
      const m = X(i - 0.5);
      return `C${m} ${Y(data[i - 1]!)} ${m} ${Y(n)} ${X(i)} ${Y(n)}`;
    })
    .join("");
  return (
    <>
      <div className="ti-nav">
        <button type="button" onClick={back}>
          <ChevronLeft size={22} strokeWidth={2.5} aria-hidden /> Back
        </button>
        <b>{p.name}</b>
      </div>
      <div className="ti-in">
        <div className="ti-card ti-hero">
          <i aria-hidden>{p.name[0]}</i>
          <h4>{p.name}</h4>
          <dl>
            {(
              [
                ["Total", money(p.all), tone(p.all)],
                ["Sessions", String(past.length), ""],
                ["Best", money(Math.max(...past)), "up"],
              ] as const
            ).map(([k, v, t]) => (
              <div key={k}>
                <dd data-t={t}>{v}</dd>
                <dt>{k}</dt>
              </div>
            ))}
          </dl>
        </div>
        <div className="ti-card ti-perf">
          <p>
            <b>Performance</b>
            <span role="group" aria-label="Chart">
              <button type="button" aria-pressed={!bars} onClick={() => setBars(false)}>
                <ChartLine size={16} aria-hidden />
                <span className="dl-sr">Total so far</span>
              </button>
              <button type="button" aria-pressed={bars} onClick={() => setBars(true)}>
                <ChartColumn size={16} aria-hidden />
                <span className="dl-sr">Each session</span>
              </button>
            </span>
          </p>
          <div>
            <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden>
              {bars ? (
                past.map((n, i) => (
                  <rect
                    key={i}
                    x={(i / past.length) * 100 + 2}
                    width={100 / past.length - 4}
                    y={Math.min(Y(0), Y(n))}
                    height={Math.max(0.6, Math.abs(Y(0) - Y(n)))}
                    data-t={tone(n)}
                  />
                ))
              ) : (
                <>
                  <path className="ti-area" d={`${curve}V${Y(0)}H0Z`} />
                  <path className="ti-curve" d={curve} />
                </>
              )}
              <path className="ti-zero" d={`M0 ${Y(0)}H100`} />
            </svg>
            {[top, low].map((n) => (
              <small key={n} style={{ top: `${Y(n)}%` }}>
                {money(n)}
              </small>
            ))}
          </div>
        </div>
        <h5>Session history</h5>
        {past
          .map((n, i) => (
            <div className="ti-row" key={i}>
              <i className="ti-no">S{i + 1}</i>
              <span>
                <b>{dayOf(i + 14)}</b>
                <small>Buy-in: $10 · Out: {money(cents(10 + n), false)}</small>
              </span>
              <strong data-t={tone(n)}>{money(n)}</strong>
            </div>
          ))
          .reverse()}
      </div>
    </>
  );
}

/** What comes up over the table from the foot of the screen. */
function Sheet({
  name,
  sub,
  shut,
  children,
}: {
  name: string;
  sub: string;
  shut: () => void;
  children: ReactNode;
}) {
  return (
    <>
      <div className="ti-dim" onClick={shut} />
      <div
        className="ti-sheet"
        role="group"
        aria-label={name}
        onKeyDown={(e) => e.key === "Escape" && shut()}
      >
        <header>
          <span>
            <h4>{name}</h4>
            <small>{sub}</small>
          </span>
          <button type="button" aria-label="Close" onClick={shut}>
            <X size={17} strokeWidth={2.6} aria-hidden />
          </button>
        </header>
        {children}
      </div>
    </>
  );
}

/** Who is up and who is down: LeaderboardView.swift. */
function Board({ players, shut }: { players: Player[]; shut: () => void }) {
  return (
    <Sheet name="Leaderboard" sub="Poker Club" shut={shut}>
      <ol className="ti-podium">
        {[1, 0, 2].map((i) => {
          const p = players[i]!;
          return (
            <li key={p.id} data-n={i + 1}>
              <i aria-hidden>{p.name[0]}</i>
              <b>{p.name.split(" ")[0]}</b>
              <strong data-t={tone(p.all)}>{money(p.all)}</strong>
              <span>{i + 1}</span>
            </li>
          );
        })}
      </ol>
      <div className="ti-all">
        {players.map((p, i) => (
          <div className="ti-row" key={p.id}>
            <small>{i + 1}</small>
            <i>{p.name[0]}</i>
            <span>
              <b>{p.name}</b>
            </span>
            <strong data-t={tone(p.all)}>{money(p.all)}</strong>
          </div>
        ))}
      </div>
    </Sheet>
  );
}

/** How much of what changed hands was won, against what was lost. */
function Split({ of }: { of: number[] }) {
  const won = of.filter((n) => n > 0).reduce((a, b) => a + b, 0);
  const all = of.reduce((a, b) => a + Math.abs(b), 0);
  return (
    <div className="ti-split" aria-hidden>
      <i style={{ transform: `scaleX(${all ? won / all : 0.5})` }} />
    </div>
  );
}

/** What this player sat down with and got up with. */
function Entry({
  who,
  had,
  log,
  shut,
}: {
  who: string;
  had: number | null;
  log: (n: number) => void;
  shut: () => void;
}) {
  const [mode, setMode] = useState<"both" | "net">("both");
  const [buy, setBuy] = useState("");
  const [end, setEnd] = useState("");
  const [only, setOnly] = useState("");
  const [sent, setSent] = useState<number | null>(null);
  /** The entry there was when this was opened. */
  const [before] = useState(had);
  const text = mode === "both" ? [buy, end] : [only];
  const net = mode === "both" ? Number(end) - Number(buy) : Number(only.replace("–", "-"));
  const good = text.every((t) => t.trim() !== "") && Number.isFinite(net);
  return (
    <>
      <div className="ti-dim" onClick={shut} />
      <form
        className="ti-sheet ti-entry"
        aria-label="Log Entry"
        onKeyDown={(e) => e.key === "Escape" && shut()}
        onSubmit={(e) => {
          e.preventDefault();
          if (!good) return;
          log(cents(net));
          setSent(cents(net));
        }}
      >
        <header>
          <span>
            <h4>Log Entry</h4>
            <small>{who} · Poker Club</small>
          </span>
          <button type="button" aria-label="Close" onClick={shut}>
            <X size={17} strokeWidth={2.6} aria-hidden />
          </button>
        </header>
        {sent !== null ? (
          <div className="ti-sent" role="status">
            <CheckDisc size={72} />
            <h4>Entry Logged!</h4>
            <small>Your result for this session:</small>
            <strong data-t={tone(sent)}>{money(sent)}</strong>
            <button type="button" className="ti-big" onClick={shut}>
              Done
            </button>
          </div>
        ) : (
          <>
            {before !== null && (
              <p className="ti-warn">
                <TriangleAlert size={18} aria-hidden />
                <span>
                  <b>Entry already submitted</b>
                  Previous result: {money(before)}. Submitting again will override it.
                </span>
              </p>
            )}
            <div className="ti-mode" role="group" aria-label="How to log it">
              <button type="button" aria-pressed={mode === "both"} onClick={() => setMode("both")}>
                Buy-in / Final
              </button>
              <button type="button" aria-pressed={mode === "net"} onClick={() => setMode("net")}>
                Net Amount
              </button>
            </div>
            {mode === "both" ? (
              <>
                <Field name="Total Buy-in" value={buy} set={setBuy} />
                <Field name="Final Amount (chips out)" value={end} set={setEnd} />
              </>
            ) : (
              <Field name="Net amount (use - for a loss)" value={only} set={setOnly} />
            )}
            {good && (
              <p className="ti-net" data-t={tone(net)}>
                <span>Net result:</span>
                <strong data-t={tone(net)}>{money(net)}</strong>
              </p>
            )}
            <button type="submit" className="ti-big" disabled={!good}>
              {before !== null ? "Override Entry" : "Submit Entry"}
            </button>
          </>
        )}
      </form>
    </>
  );
}

function Field({ name, value, set }: { name: string; value: string; set: (v: string) => void }) {
  return (
    <label className="ti-field" data-has={value ? "" : undefined}>
      <span>{name}</span>
      <b aria-hidden>$</b>
      <input
        inputMode="decimal"
        value={value}
        placeholder="0"
        onChange={(e) => set(e.target.value)}
      />
    </label>
  );
}
