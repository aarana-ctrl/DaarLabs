/*
 * Each product shows its own main job once, by being used: a fingertip goes to the real buttons and
 * presses them, so what is seen is the working copy at work, not a film of it.
 */

type Step =
  | { tap: RegExp; last?: boolean; hold?: number }
  /** Typed into a field, a letter at a time: the one with this label, or the first on show. */
  | { type: string; label?: RegExp; hold?: number };

export const SHOWS: Record<string, Step[] | undefined> = {
  ridepool: [
    { tap: /Garba/ },
    { tap: /^Request a Ride/, hold: 900 },
    { tap: /^Sarah is driving/ },
    { tap: /Inbox/, last: true },
    { tap: /^Accept/, hold: 1100 },
    { tap: /^Rana needs/, hold: 900 },
  ],
  tabs: [
    { tap: /^Start New Session/, hold: 900 },
    { tap: /Anil/ },
    { type: "3.55", label: /^Final chips/ },
    { tap: /^Save/, hold: 1000 },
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
  const reach = async (el: HTMLElement, across = 0.5) => {
    const s = stage.getBoundingClientRect();
    const b = el.getBoundingClientRect();
    const x = Math.min(s.width - 20, Math.max(20, b.left - s.left + b.width * across));
    const y = Math.min(s.height - 20, Math.max(20, b.top - s.top + b.height / 2));
    // it comes in from close by what it is about to press
    if (!tip.dataset.near) {
      tip.style.transition = "none";
      tip.style.transform = `translate(${x + 70}px, ${y + 90}px)`;
      void tip.offsetWidth;
      tip.style.transition = "";
      tip.dataset.near = "yes";
    }
    tip.style.transform = `translate(${x}px, ${y}px)`;
    await wait(720);
    tip.firstElementChild?.animate(
      [{ transform: "scale(1)" }, { transform: "scale(0.7)" }, { transform: "scale(1)" }],
      { duration: 300, easing: "ease-out" },
    );
    tip.lastElementChild?.animate(
      [
        { transform: "scale(0.6)", opacity: 0.9 },
        { transform: "scale(2.4)", opacity: 0 },
      ],
      { duration: 620, easing: "cubic-bezier(0.23, 1, 0.32, 1)" },
    );
    await wait(130);
  };
  delete tip.dataset.near;
  try {
    for (const step of steps) {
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
        await reach(field, 0.3);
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
        await reach(el);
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
