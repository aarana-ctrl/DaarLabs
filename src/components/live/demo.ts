/*
 * Each product shows its own main job once, by being used: a pointer (a fingertip on a phone or a
 * tablet) goes to the real buttons and presses them, so what is seen is the working copy at work, not
 * a film of it. It only presses what is under its tip.
 */

/** Some products stand differently where there is little room; a step can be for one of the two. */
type Step = { on?: "wide" | "small"; hold?: number } & (
  | { tap: RegExp; last?: boolean }
  /** Typed into a field, a letter at a time: the one with this label, or the first on show. */
  | { type: string; label?: RegExp }
);

export const SHOWS: Record<string, Step[] | undefined> = {
  ridepool: [
    { tap: /^ISA Garba/, hold: 700 },
    { tap: /^Request a Ride/, hold: 1100 },
    { tap: /^Sarah is driving/ },
    { tap: /Inbox$/, last: true, hold: 700 },
    { tap: /^Accept$/, hold: 1000 },
    { tap: /^Rana needs/ },
    { tap: /Inbox$/, hold: 1200 },
  ],
  tabs: [
    { tap: /^Start New Session/, hold: 900 },
    { on: "wide", tap: /^Log My Entry/, hold: 700 },
    { on: "wide", type: "10", label: /^Total Buy-in/, hold: 200 },
    { on: "wide", type: "3.55", label: /^Final Amount/ },
    { on: "wide", tap: /^Submit Entry/, hold: 1300 },
    { on: "small", tap: /Anil/ },
    { on: "small", type: "3.55", label: /^Final chips/ },
    { on: "small", tap: /^Save/, hold: 1000 },
    { tap: /^Settle Session/, hold: 1200 },
  ],
  taskflow: [
    { type: "CS hw tuesday at 11pm", hold: 900 },
    { tap: /^Add$/, hold: 1300 },
    { tap: /^Lab Report Draft/, hold: 900 },
    { tap: /^Calendar/, hold: 1200 },
  ],
  liquid: [
    { tap: /^Auto Plan/, hold: 1700 },
    { tap: /^Appearance/, hold: 600 },
    { tap: /Tahoe/, hold: 1300 },
  ],
  daarforce: [
    { tap: /^Run free scan/, hold: 4000 },
    { tap: /^Visual/, hold: 1200 },
  ],
  "suits-ai": [{ tap: /^Ask/, hold: 2600 }],
};

const shown = (e: HTMLElement) => e.getClientRects().length > 0;
const nameOf = (e: HTMLElement) => (e.getAttribute("aria-label") ?? e.textContent ?? "").trim();

/** Runs the show; ends early, leaving everything as it stands, when the signal is given. */
export async function show(stage: HTMLElement, tip: HTMLElement, steps: Step[], stop: AbortSignal) {
  const wait = (ms: number) =>
    new Promise<void>((done, end) => {
      if (stop.aborted) return end(new Error("stopped"));
      const over = () => {
        window.clearTimeout(t);
        end(new Error("stopped"));
      };
      const t = window.setTimeout(() => {
        stop.removeEventListener("abort", over);
        done();
      }, ms);
      stop.addEventListener("abort", over, { once: true });
    });
  const frame = () => new Promise<void>((done) => requestAnimationFrame(() => done()));
  /** The part of it that can be seen: what everything around it leaves uncut. */
  const showing = (el: HTMLElement) => {
    const b = el.getBoundingClientRect();
    let [l, t, r, d] = [b.left, b.top, b.right, b.bottom];
    for (let up = el.parentElement; up && up !== stage; up = up.parentElement) {
      if (getComputedStyle(up).overflow === "visible") continue;
      const c = up.getBoundingClientRect();
      [l, t, r, d] = [
        Math.max(l, c.left),
        Math.max(t, c.top),
        Math.min(r, c.right),
        Math.min(d, c.bottom),
      ];
    }
    return { l, t, w: r - l, h: d - t };
  };
  /** Whether a press there would be a press on it. What is out of the window, or under the page's own
      bar, can't be asked about and isn't seen either. */
  const hits = (el: HTMLElement, x: number, y: number) => {
    const top = document.elementFromPoint(x, y);
    return !top || !stage.contains(top) || el.contains(top) || !!top.closest("label")?.contains(el);
  };
  /** Where to press it, in the window; nothing where all of it is hidden or covered. */
  const spot = (el: HTMLElement, across: number) => {
    const v = showing(el);
    if (v.w < 4 || v.h < 4) return null;
    for (const [i, j] of [
      [across, 0.5],
      [0.5, 0.5],
      [0.25, 0.5],
      [0.75, 0.5],
      [0.5, 0.25],
      [0.5, 0.75],
    ] as const) {
      const x = v.l + v.w * i;
      const y = v.t + v.h * j;
      if (hits(el, x, y)) return { x, y };
    }
    return null;
  };
  /** Brings it into what its own page shows, if it isn't all there. */
  const bring = (el: HTMLElement) => {
    for (let up = el.parentElement; up && up !== stage; up = up.parentElement) {
      const c = up.getBoundingClientRect();
      const b = el.getBoundingClientRect();
      const k = c.height / up.offsetHeight || 1;
      const { overflowX, overflowY } = getComputedStyle(up);
      if (
        overflowY !== "visible" &&
        overflowY !== "clip" &&
        up.scrollHeight > up.clientHeight + 1
      ) {
        if (b.top < c.top + 12 * k || b.bottom > c.bottom - 12 * k)
          up.scrollBy({
            top: (b.top + b.height / 2 - c.top - c.height / 2) / k,
            behavior: "smooth",
          });
      }
      // sideways only what is made to be scrolled sideways
      if (/auto|scroll/.test(overflowX) && up.scrollWidth > up.clientWidth + 1) {
        if (b.left < c.left || b.right > c.right)
          up.scrollBy({
            left: (b.left + b.width / 2 - c.left - c.width / 2) / k,
            behavior: "smooth",
          });
      }
    }
  };
  /** Until it stands still: a page sliding in, a list scrolling. */
  const still = async (el: HTMLElement) => {
    let was = "";
    for (let same = 0, tries = 0; same < 5 && tries < 90; tries++) {
      const b = el.getBoundingClientRect();
      const now = `${b.left.toFixed(1)} ${(b.top - stage.getBoundingClientRect().top).toFixed(1)}`;
      same = now === was ? same + 1 : 0;
      was = now;
      await frame();
      if (stop.aborted) throw new Error("stopped");
    }
  };
  /** Goes to it and presses; says whether it got there. */
  const reach = async (el: HTMLElement, across = 0.5) => {
    bring(el);
    await still(el);
    let at = spot(el, across);
    if (!at) return false;
    const kind = el.closest<HTMLElement>(".dv")?.dataset.kind;
    const touch = kind === "phone" || kind === "tablet" || stage.clientWidth <= 700;
    tip.toggleAttribute("data-touch", touch);
    const go = (p: { x: number; y: number }) => {
      const s = stage.getBoundingClientRect();
      tip.style.transform = `translate(${p.x - s.left}px, ${p.y - s.top}px)`;
      return { x: p.x - s.left, y: p.y - s.top };
    };
    // it comes in from close by what it is about to press
    if (!tip.dataset.near) {
      tip.style.transition = "none";
      go(touch ? { x: at.x + 34, y: at.y + 48 } : { x: at.x + 70, y: at.y + 90 });
      void tip.offsetWidth;
      tip.style.transition = "";
      tip.dataset.near = "yes";
    }
    // and goes after it if it has moved in the meantime
    for (let k = 0; k < 4; k++) {
      const to = go(at);
      await wait(700);
      if (!el.isConnected) return false;
      const now = spot(el, across);
      if (!now) return false;
      const s = stage.getBoundingClientRect();
      if (Math.hypot(now.x - s.left - to.x, now.y - s.top - to.y) < 2) break;
      at = now;
    }
    tip.dispatchEvent(new CustomEvent("press", { bubbles: true, detail: el }));
    tip.children[touch ? 1 : 0]?.animate(
      [{ transform: "scale(1)" }, { transform: "scale(0.7)" }, { transform: "scale(1)" }],
      { duration: 260, easing: "ease-out" },
    );
    tip.lastElementChild?.animate(
      [
        { transform: "scale(0.6)", opacity: 0.9 },
        { transform: "scale(2)", opacity: 0 },
      ],
      { duration: 300, easing: "cubic-bezier(0.23, 1, 0.32, 1)" },
    );
    // the button gives, as it does under a real press
    if (el.matches("button"))
      el.animate([{ scale: 1 }, { scale: 0.97 }, { scale: 1 }], {
        duration: 260,
        easing: "ease-out",
      });
    // all of it is over before the screen changes, or it would seem to press what comes up next; and
    // a finger is lifted off the glass, where a pointer stays
    await wait(250);
    if (touch) delete tip.dataset.near;
    await wait(70);
    return true;
  };
  delete tip.dataset.near;
  try {
    const room = stage.clientWidth > 860 ? "wide" : "small";
    for (const step of steps) {
      if (step.on && step.on !== room) continue;
      if ("type" in step) {
        const fields = [...stage.querySelectorAll<HTMLInputElement>("input")].filter(
          (e) => shown(e) && e.type !== "checkbox",
        );
        const field = step.label
          ? fields.find((e) =>
              step.label!.test(e.labels?.[0]?.textContent?.trim() ?? e.ariaLabel ?? ""),
            )
          : fields[0];
        if (!field) continue;
        if (!(await reach(field, 0.3))) continue;
        // written the way React listens for, without taking the reader's focus
        const write = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!;
        for (let i = 1; i <= step.type.length; i++) {
          write.call(field, step.type.slice(0, i));
          field.dispatchEvent(new Event("input", { bubbles: true }));
          await wait(58);
        }
      } else {
        const all = [
          ...stage.querySelectorAll<HTMLElement>("button, [role=checkbox], input[type=checkbox]"),
        ].filter((e) => shown(e) && step.tap.test(nameOf(e)));
        const el = step.last ? all.at(-1) : all[0];
        if (!el) continue; // one that only a phone's layout has
        if (!(await reach(el))) continue;
        const before = document.activeElement;
        el.click();
        await wait(60);
        // the reader's focus isn't the show's to take
        const now = document.activeElement;
        if (now !== before && now instanceof HTMLElement && stage.contains(now)) now.blur();
      }
      await wait(step.hold ?? 500);
    }
  } catch {
    // stopped: someone has taken over, or gone past
  }
}
