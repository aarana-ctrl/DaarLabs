import {
  ChevronLeft,
  ChevronRight,
  ClipboardPen,
  Clock,
  Trophy,
  TriangleAlert,
  X,
} from "lucide-react";
import { useEffect, useState } from "react";
import { Device } from "./Device";
import { money } from "./kit";
import { CheckDisc, WarnFill } from "./signs";
import { cents, tone, type Night, type Player } from "./Tabs";
import "./tabsphone.css";

/** The iPhone app as one player has it, to its Swift source: the table, the session, and logging. */
export function TabsPhone({
  me,
  players,
  night,
  net,
  log,
}: {
  me: Player;
  players: Player[];
  night: Night | null;
  net: number;
  log: (n: number) => void;
}) {
  const [inside, setInside] = useState(false);
  const [sheet, setSheet] = useState(false);
  const live = night !== null;
  // when the session is settled there is nothing left to look at or log
  useEffect(() => {
    if (live) return;
    setInside(false);
    setSheet(false);
  }, [live]);
  const logged = night ? players.filter((p) => night[p.id] !== null) : [];
  const waiting = night ? players.filter((p) => night[p.id] === null) : [];
  const full = live && !waiting.length;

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
        <div className="ti-page" key={String(inside)} inert={sheet}>
          {inside && night ? (
            <>
              <div className="ti-nav">
                <button type="button" onClick={() => setInside(false)}>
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
                <i aria-hidden>
                  <Trophy size={21} strokeWidth={2.4} />
                </i>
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
                      onClick={() => setInside(true)}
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
                    <button type="button" className="ti-line" onClick={() => setSheet(true)}>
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
                  <div className="ti-row ti-rank" key={p.id}>
                    <small data-n={i + 1}>{i + 1}</small>
                    <i>{p.name[0]}</i>
                    <span>
                      <b>{p.name}</b>
                      <small>All-time</small>
                    </span>
                    {p.admin && <em className="ti-admin">Admin</em>}
                    <strong data-t={tone(p.all)}>{money(p.all)}</strong>
                    <ChevronRight size={15} strokeWidth={2.6} aria-hidden />
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
        {sheet && night && (
          <Entry who={me.name} had={night[me.id]!} log={log} shut={() => setSheet(false)} />
        )}
      </div>
    </Device>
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
        className="ti-sheet"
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
