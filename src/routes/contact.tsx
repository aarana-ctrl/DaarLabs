import { createFileRoute } from "@tanstack/react-router";
import { useRef, useState, type FormEvent } from "react";
import { Poster } from "@/components/site/Poster";
import { early, landed, useStage } from "@/components/site/useStage";
import { GITHUB, LINKEDIN, SiteFooter, SiteNav } from "@/components/site/Chrome";
import { Ground } from "@/components/site/Ground";
import { siteHead } from "@/components/site/head";
import { useScripted } from "@/components/site/hooks";
import type { HomeHandle, Pose } from "@/components/three/home-scene";
import { CONTACT_EMAIL, LIMITS, validateContact, type ContactResult } from "@/lib/contact-shared";
import { sendMessage } from "@/lib/send-message";
import pagesCss from "@/styles/pages.css?url";

export const Route = createFileRoute("/contact")({
  head: () =>
    siteHead({
      title: "Contact — DaarLabs",
      description: "Get in touch with DaarLabs.",
      path: "/contact",
      css: [pagesCss],
    }),
  component: Contact,
});

const scene = early(() => import("@/components/three/home-scene"));

type Status = "idle" | "sending" | "sent" | "error";
type Field = "name" | "email" | "message";
const FIELDS: Field[] = ["name", "email", "message"];

/** The first field that needs fixing, and what is wrong with it. Same rules as the server's. */
const firstProblem = (v: Record<Field, string>): { field: Field; text: string } | null => {
  const fine = { name: "a", email: "a@a.aa", message: "a" };
  for (const field of FIELDS) {
    const text = validateContact({ ...fine, [field]: v[field] });
    if (text) return { field, text };
  }
  return null;
};

/** The same message as an email, so nothing written is lost when the form can't send it. */
const mailOf = (v: Record<Field, string>) =>
  `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(`Message from ${v.name.trim()}`)}&body=${encodeURIComponent(v.message.trim())}`;

function Contact() {
  const rootRef = useScripted<HTMLDivElement>();
  const stageRef = useRef<HTMLDivElement>(null);
  const [status, setStatus] = useState<Status>("idle");
  const [error, setError] = useState<{ field?: Field; text: string; mail?: string } | null>(null);

  const { canvasRef, gl, handle } = useStage<HomeHandle>(async (canvas, reduced) => {
    const { mountHome } = await scene();
    const stage = stageRef.current!;
    return mountHome({
      canvas,
      reduced,
      stage,
      words: [],
      settled: landed(),
      // the stage grows with the form, so heights are measured in screens and turned into its shares
      pose: (narrow): Pose => {
        const k = window.innerHeight / stage.offsetHeight;
        const x = narrow ? 0.56 : 0.77;
        // on a short screen it stands lower, to keep the ring off the menu
        const y = (narrow ? 0.27 : Math.max(0.53, 0.43 + 84 / window.innerHeight)) * k;
        return {
          x,
          y,
          size: 1,
          lean: -0.1,
          turn: -0.1,
          ring: { x, y: y - 0.03 * k, r: narrow ? 0.2 : 0.4 * k, arc: 1, lean: -0.2 },
        };
      },
      unit: (w, _h, narrow) => {
        const h = window.innerHeight;
        return narrow ? Math.min(w * 0.5, h * 0.22) : Math.min(h * 0.57, w * 0.34);
      },
    });
  });

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const fd = new FormData(form);
    const text = (k: string) => String(fd.get(k) ?? "");
    const values = { name: text("name"), email: text("email"), message: text("message") };
    const bad = firstProblem(values);
    if (bad) {
      setStatus("error");
      setError(bad);
      form.querySelector<HTMLElement>(`[name="${bad.field}"]`)?.focus();
      return;
    }
    setStatus("sending");
    setError(null);
    try {
      const result: ContactResult = await sendMessage({
        data: { ...values, company: text("company") },
      });
      if (result.ok) {
        setStatus("sent");
        form.reset();
        handle.current?.charge();
      } else {
        setStatus("error");
        setError({ text: result.error, mail: mailOf(values) });
      }
    } catch {
      setStatus("error");
      setError({ text: "That didn’t send. Please try again.", mail: mailOf(values) });
    }
  }

  const busy = status === "sending";
  /** Everything a field's control needs to be named, checked and described. */
  const field = (name: Field) => {
    const wrong = error?.field === name;
    return {
      id: `co-${name}`,
      name,
      required: true,
      maxLength: LIMITS[name],
      disabled: busy,
      "aria-invalid": wrong || undefined,
      "aria-describedby": wrong ? `co-${name}-err` : undefined,
      onInput: () => wrong && setError(null),
    };
  };
  const problem = (name: Field) =>
    error?.field === name && (
      <p className="co-err" id={`co-${name}-err`} role="alert">
        {error.text}
      </p>
    );

  return (
    <div className="dl co" data-gl={gl} ref={rootRef}>
      <SiteNav />
      <main id="main" tabIndex={-1}>
        <div className="co-stage" ref={stageRef} data-gl={gl}>
          <canvas className="co-canvas" ref={canvasRef} aria-hidden />
          <Poster gl={gl} />
          <div className="dl-wrap co-in">
            <h1 className="co-h">Write to me</h1>
            <p className="co-line">A role, a project, or just a hello.</p>
            <form className="co-form" method="post" onSubmit={onSubmit} noValidate>
              <div className="co-field">
                <label htmlFor="co-name">Your name</label>
                <input type="text" autoComplete="name" {...field("name")} />
                {problem("name")}
              </div>
              <div className="co-field">
                <label htmlFor="co-email">Your email</label>
                <input type="email" autoComplete="email" {...field("email")} />
                {problem("email")}
              </div>
              <div className="co-field co-wide">
                <label htmlFor="co-message">Message</label>
                <textarea rows={4} {...field("message")} />
                {problem("message")}
              </div>
              {/* honeypot: hidden from people, catches bots */}
              <div className="co-trap" aria-hidden>
                <input name="company" type="text" tabIndex={-1} autoComplete="off" />
              </div>
              <div className="co-send co-wide">
                <button type="submit" className="dl-btn dl-btn-primary" disabled={busy} data-strike>
                  {busy ? "Sending" : "Send it"}
                </button>
                <p role="status">{status === "sent" ? "Got it. I’ll be in touch." : ""}</p>
                {error && !error.field && (
                  <p className="co-err" role="alert">
                    {error.text}{" "}
                    {error.mail && (
                      <a className="co-mail" href={error.mail}>
                        Send it from your email
                      </a>
                    )}
                  </p>
                )}
              </div>
            </form>
            <ul className="co-else">
              <li>
                <a className="dl-link" href={`mailto:${CONTACT_EMAIL}`}>
                  {CONTACT_EMAIL}
                </a>
              </li>
              <li>
                <a className="dl-link" href={GITHUB} target="_blank" rel="noreferrer noopener">
                  GitHub
                </a>
              </li>
              <li>
                <a className="dl-link" href={LINKEDIN} target="_blank" rel="noreferrer noopener">
                  LinkedIn
                </a>
              </li>
            </ul>
          </div>
        </div>
      </main>
      <Ground>
        <SiteFooter />
      </Ground>
    </div>
  );
}
