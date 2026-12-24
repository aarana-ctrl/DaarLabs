import { Lock, TriangleAlert } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import "./daarforce.css";

type Finding = {
  level: "critical" | "high" | "medium" | "info";
  sure: number;
  title: string;
  at: string;
  why: string;
  fix?: [string, string, string];
};
/* What DaarForce's own engine reported for its deliberately broken test app (code scan, no live site). */
const SCORE = 47;
const FOUND: Finding[] = [
  {
    level: "critical",
    sure: 60,
    title: "Password or secret hardcoded in code",
    at: "api/users.js:4",
    why: "Anyone who can see this file can take the key and use it as you. Secrets belong in environment variables, never in the code itself.",
    fix: [
      "Read the key from the environment",
      '- const apiKey = "FAKE_te…1234";\n+ const apiKey = process.env.API_KEY;',
      "Scan again: the finding is gone, and the old key no longer works.",
    ],
  },
  {
    level: "critical",
    sure: 60,
    title: "Password or secret hardcoded in code",
    at: "components/Profile.jsx:3",
    why: "This one is worse: a component ships to the browser, so every visitor can read it.",
    fix: [
      "Take it out of the component",
      '- const password = "SuperSe…d123";',
      "Search the built site’s code for the old value.",
    ],
  },
  {
    level: "critical",
    sure: 50,
    title: "Database query built by gluing strings together (SQL injection risk)",
    at: "api/users.js:9",
    why: "Attackers can rewrite the query to read, change, or delete your entire database.",
    fix: [
      "Pass the email as a parameter",
      '- db.query("… WHERE email = \'" + email + "\'")\n+ db.query("… WHERE email = $1", [email])',
      "Send ' OR '1'='1 as the email: it should find nobody.",
    ],
  },
  {
    level: "high",
    sure: 55,
    title: "Raw HTML inserted into the page (cross-site scripting risk)",
    at: "components/Profile.jsx:8",
    why: "If any of that content comes from a user, an attacker can smuggle in scripts that run in your visitors’ browsers.",
    fix: [
      "Render it as text",
      "- <div dangerouslySetInnerHTML={{ __html: bio }} />\n+ <div>{bio}</div>",
      "Save <b>hi</b> as a bio: the tags should show as typed.",
    ],
  },
  {
    level: "medium",
    sure: 50,
    title: "Your API accepts requests from any website",
    at: "api/users.js:11",
    why: "With cookies in play, this can let malicious sites act as your users. Allow only the domains you control.",
    fix: [
      "Name the one site that may call it",
      '- "Access-Control-Allow-Origin", "*"\n+ "Access-Control-Allow-Origin", process.env.SITE_URL',
      "Call it from another site: the browser should refuse.",
    ],
  },
  {
    level: "medium",
    sure: 30,
    title: "API route with no visible login check",
    at: "api/users.js:6",
    why: "Flagged for review. If it returns user data, confirm that only permitted users can reach it.",
    fix: [
      "Check who is asking first",
      "+ if (!(await getUser(req))) return res.status(401).end();",
      "Open the address signed out: it should answer 401.",
    ],
  },
];
const VISUAL: Finding[] = [
  {
    level: "info",
    sure: 80,
    title: "Placeholder ‘lorem ipsum’ text still on the site",
    at: "components/Profile.jsx:9",
    why: "Filler text is still in your app and visible to visitors.",
  },
  {
    level: "info",
    sure: 50,
    title: "Placeholder or broken style left in the UI",
    at: "components/Profile.jsx:9",
    why: "A ‘to-do’ style is still in your interface, likely a leftover from development.",
  },
];
const STEPS = [
  "Reading the code",
  "Looking for leaked secrets",
  "Checking queries and routes",
  "Scoring",
];

export default function DaarForce() {
  const [step, setStep] = useState<number | null>(null);
  const [done, setDone] = useState(false);
  const [paid, setPaid] = useState(false);
  const [tab, setTab] = useState<"security" | "visual">("security");
  const [open, setOpen] = useState(0);
  const [score, setScore] = useState(100);
  const result = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (step === null) return;
    const t = window.setTimeout(() => {
      if (step < STEPS.length - 1) return setStep(step + 1);
      setStep(null);
      setDone(true);
    }, 520);
    return () => window.clearTimeout(t);
  }, [step]);
  useEffect(() => {
    if (!done) return;
    result.current?.focus({ preventScroll: true });
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return setScore(SCORE);
    let raf = 0;
    const from = performance.now();
    const tick = (now: number) => {
      const k = Math.min(1, (now - from) / 900);
      setScore(Math.round(100 - (100 - SCORE) * (1 - (1 - k) ** 3)));
      if (k < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [done]);

  const again = () => {
    setDone(false);
    setScore(100);
    setOpen(0);
    setTab("security");
  };
  const list = tab === "security" ? FOUND : VISUAL;
  const check = (
    <label className="df-check">
      <input type="checkbox" checked={paid} onChange={(e) => setPaid(e.target.checked)} />
      Subscribed, unlock fixes
    </label>
  );

  return (
    <div className="df">
      <header>
        <p>
          Daar<span>Force</span>
        </p>
        <em>Developer preview</em>
      </header>
      {done ? (
        <div className="df-out" ref={result} tabIndex={-1}>
          <div className="df-score">
            <b>
              {score}
              <small>/ 100</small>
            </b>
            <div>
              <h4>Security score</h4>
              <p>
                Three critical findings. Move the two secrets out of the code first, then fix the
                query.
              </p>
              {check}
              <button type="button" className="df-again" onClick={again}>
                Scan again
              </button>
            </div>
          </div>
          <div className="df-list">
            <div className="df-tabs" role="group" aria-label="Findings">
              <button
                type="button"
                aria-pressed={tab === "security"}
                onClick={() => setTab("security")}
              >
                Security ({FOUND.length})
              </button>
              <button
                type="button"
                aria-pressed={tab === "visual"}
                onClick={() => setTab("visual")}
              >
                Visual ({VISUAL.length})
              </button>
            </div>
            {list.map((f, i) => (
              <article key={f.at + f.title} data-level={f.level}>
                <button
                  type="button"
                  aria-expanded={open === i}
                  onClick={() => setOpen(open === i ? -1 : i)}
                >
                  <i>{f.level}</i>
                  <span>{f.title}</span>
                  <code>{f.at}</code>
                </button>
                {open === i && (
                  <div>
                    <p>
                      {f.why} <small>{f.sure}% confidence.</small>
                    </p>
                    {f.fix &&
                      (paid ? (
                        <>
                          <h5>{f.fix[0]}</h5>
                          <pre>
                            {f.fix[1].split("\n").map((l) => (
                              <span key={l} data-s={l[0]}>
                                {l}
                              </span>
                            ))}
                          </pre>
                          <p>To check it: {f.fix[2]}</p>
                        </>
                      ) : (
                        <button type="button" className="df-lock" onClick={() => setPaid(true)}>
                          <Lock aria-hidden /> Unlock the fix
                        </button>
                      ))}
                  </div>
                )}
              </article>
            ))}
          </div>
        </div>
      ) : (
        <div className="df-start">
          <div>
            <h4>
              Find the holes <span>before</span> hackers do.
            </h4>
            <p>
              DaarForce reads your code and probes your live site the way an attacker would, then
              hands you every vulnerability in plain language, with the fix.
            </p>
            <p className="df-note">
              <TriangleAlert aria-hidden /> A prototype for developers. Not a complete security
              audit yet.
            </p>
          </div>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (step === null) setStep(0);
            }}
          >
            <label>
              GitHub repository
              <input value="daarforce/samples/vulnerable-app" readOnly />
            </label>
            {check}
            <button type="submit" disabled={step !== null}>
              {step === null ? "Run free scan" : "Scanning"}
            </button>
            <p role="status">
              {step === null ? "The scan and its findings are free." : STEPS[step]}
            </p>
            <div className="df-run" data-on={step === null ? undefined : ""}>
              <i
                style={{ transform: `scaleX(${step === null ? 0 : (step + 1) / STEPS.length})` }}
              />
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
