import { ArrowUpRight, Moon, Plus, Sun } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import "./suits.css";

const ASK = "I’m an F-1 student in my 2nd year. Can I day-trade stocks?";
const AREAS = [
  "Immigration & Visas",
  "Taxes",
  "Traffic & Parking",
  "Housing & Tenancy",
  "Small Claims & Civil",
  "Employment",
];
type Said = { who: "you" | "wait" | "sample" | "sorry"; text?: string };

/** The page as it stands: its one sample answer is written in, and it says so for anything else. */
export default function SuitsAI() {
  const [said, setSaid] = useState<Said[]>([]);
  const [text, setText] = useState(ASK);
  const [light, setLight] = useState(false);
  const thread = useRef<HTMLDivElement>(null);
  const box = useRef<HTMLTextAreaElement>(null);
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  useEffect(() => {
    const el = thread.current!;
    if (!said.length) return;
    const last = el.lastElementChild as HTMLElement;
    el.scrollTo({ top: last.offsetTop - 70, behavior: "smooth" });
  }, [said]);
  const busy = said.at(-1)?.who === "wait";
  const send = (q: string) => {
    if (!q.trim() || busy) return;
    setSaid((s) => [...s, { who: "you", text: q.trim() }, { who: "wait" }]);
    setText("");
    timer.current = window.setTimeout(
      () => setSaid((s) => [...s.slice(0, -1), { who: /day.?trad/i.test(q) ? "sample" : "sorry" }]),
      900,
    );
  };
  /** Starts a question in that area; the sample one is about a visa. */
  const about = (a: string) => {
    if (busy) return;
    setText(a.startsWith("Immigration") ? ASK : `${a}: `);
    const el = box.current!;
    el.focus({ preventScroll: true });
    requestAnimationFrame(() => el.setSelectionRange(el.value.length, el.value.length));
  };
  const reset = () => {
    window.clearTimeout(timer.current);
    setSaid([]);
    setText(ASK);
  };
  return (
    <div className="su" data-light={light ? "" : undefined}>
      <aside>
        <svg viewBox="0 0 40 40" aria-hidden>
          <path d="M20 2 L35 11 V29 L20 38 L5 29 V11 Z" />
          <text x="20" y="26" textAnchor="middle">
            S
          </text>
        </svg>
        <button type="button" onClick={reset}>
          New question <Plus aria-hidden />
        </button>
        <h5>Practice areas</h5>
        <ul>
          {AREAS.map((a) => (
            <li key={a}>
              <button type="button" onClick={() => about(a)}>
                {a}
              </button>
            </li>
          ))}
        </ul>
      </aside>
      <div className="su-main">
        <header>
          <h4>Suits AI</h4>
          <p>Info and news, not advice</p>
          <button
            type="button"
            onClick={() => setLight(!light)}
            aria-label={light ? "Dark mode" : "Light mode"}
          >
            {light ? <Moon aria-hidden /> : <Sun aria-hidden />}
          </button>
        </header>
        <div className="su-thread" ref={thread} aria-live="polite">
          <div className="su-hi">
            <p>Good day. I’m Suits AI.</p>
            <p>Tell me your situation and I’ll explain what the law says, with sources.</p>
          </div>
          {said.map((s, i) =>
            s.who === "you" ? (
              <p className="su-you" key={i}>
                {s.text}
              </p>
            ) : (
              <div className="su-ai" key={i}>
                {s.who === "wait" && <p className="su-dim">Reading current sources…</p>}
                {s.who === "sorry" && (
                  <p>
                    This copy holds one sample answer. The part that reads the law for any question
                    is still being built.{" "}
                    <button type="button" onClick={() => send(ASK)}>
                      Ask the sample question
                    </button>
                  </p>
                )}
                {s.who === "sample" && (
                  <>
                    <ul>
                      <li>Sample answer</li>
                      <li>Confidence: moderate</li>
                      <li>Accurate as of Jul 2026</li>
                    </ul>
                    <p>
                      <b>Short answer:</b> Passive personal investing, buying and selling stocks in
                      your own account, is generally treated as passive income and is typically
                      permissible for F-1 students. Risk arises when trading looks like work or a
                      business: a full-time occupation, or a volume that resembles self-employment.
                    </p>
                    <p>
                      <b>Why the line matters:</b> F-1 status restricts employment, not owning
                      assets. Tax treatment is separate and depends on your residency status.
                    </p>
                    <a
                      href="https://www.ecfr.gov/current/title-8/section-214.2"
                      target="_blank"
                      rel="noreferrer noopener"
                    >
                      8 CFR § 214.2(f), F-1 status and employment <ArrowUpRight aria-hidden />
                    </a>
                    <a
                      href="https://www.uscis.gov/policy-manual/volume-2"
                      target="_blank"
                      rel="noreferrer noopener"
                    >
                      USCIS Policy Manual, Vol. 2 <ArrowUpRight aria-hidden />
                    </a>
                    <p className="su-dim">
                      General information, not legal advice. Confirm your situation with an
                      immigration attorney before you begin.
                    </p>
                  </>
                )}
              </div>
            ),
          )}
        </div>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            send(text);
          }}
        >
          <textarea
            ref={box}
            rows={2}
            value={text}
            placeholder="Describe your situation"
            aria-label="Your question"
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key !== "Enter" || e.shiftKey) return;
              e.preventDefault();
              send(text);
            }}
          />
          <button type="submit" disabled={!text.trim() || busy}>
            Ask <ArrowUpRight aria-hidden />
          </button>
        </form>
      </div>
    </div>
  );
}
