import type { ReactNode } from "react";

/*
 * The thing a product runs on, drawn in styles (live.css) to the real one's measurements: sharp at any
 * size, nothing to fetch, and what runs in it stays the point. What runs in it is laid out at that
 * thing's own size (an iPhone is 402 points wide) and then drawn smaller as a whole, so type, gaps and
 * controls stand to each other as they do on the real one. Where there is little room everything runs
 * in the phone.
 */

export type DeviceKind = "phone" | "tablet" | "laptop" | "ultrabook" | "desktop";

export function Device({
  kind,
  children,
  bar,
  className = "",
  ...rest
}: {
  kind: DeviceKind;
  children: ReactNode;
  /** The ink of the phone's own status bar and its ground, where the product doesn't draw them. */
  bar?: "light" | "dark";
  className?: string;
  "data-tilt"?: string;
  role?: string;
  "aria-label"?: string;
}) {
  return (
    <div className={`dv ${className}`} data-kind={kind} data-bar={bar} {...rest}>
      <i className="dv-stand" aria-hidden />
      <i className="dv-frame" aria-hidden />
      {(kind === "laptop" || kind === "ultrabook") && <Deck kind={kind} />}
      <div className="dv-screen">
        <div className="dv-in">
          <PhoneBar />
          <div className="dv-app">{children}</div>
          <i className="dv-home" aria-hidden />
        </div>
      </div>
    </div>
  );
}

/*
 * The laptop's keyboard side as it is seen from just above it: it starts at the hinge as wide as the
 * lid and comes forward to the front edge. Lengths are hundredths of its front edge.
 */
const DEEP = 70.8;
const FAR = 814;
const HIGH = 58;
/** A point on the deck, so far across and so far back, as it is seen. */
const seen = (x: number, back: number) => {
  const k = FAR / (FAR + back);
  return [50 + (x - 50) * k, HIGH * (k - FAR / (FAR + DEEP))] as const;
};
const n = (v: number) => Math.round(v * 1000) / 1000;
/** A flat piece of it: from x to x + w, from the front of it to the back. */
const slab = (x: number, w: number, front: number, back: number) => {
  const p = [seen(x, back), seen(x + w, back), seen(x + w, front), seen(x, front)];
  return `M${p.map(([a, b]) => `${n(a)} ${n(b)}`).join("L")}Z`;
};
/** Six rows of keys between two sides; the numbers are how wide each key is to the next. */
const keys = (left: number, right: number, back: number, front: number) => {
  const rows = [
    Array<number>(14).fill(1),
    [...Array<number>(13).fill(1), 1.5],
    [1.5, ...Array<number>(13).fill(1)],
    [1.8, ...Array<number>(11).fill(1), 1.8],
    [2.35, ...Array<number>(10).fill(1), 2.35],
    [1, 1, 1, 1.25, 5.2, 1.25, 1, 1, 1, 1],
  ];
  const tall = (back - front) / rows.length;
  return rows
    .flatMap((row, r) => {
      const one = (right - left) / row.reduce((a, b) => a + b, 0);
      let x = left;
      return row.map((k) => {
        const w = k * one;
        const key = slab(x + 0.32, w - 0.64, back - (r + 1) * tall + 1.5, back - r * tall - 1.5);
        x += w;
        return key;
      });
    })
    .join("");
};
const DECKS = {
  laptop: { well: slab(6.6, 86.8, 31, 65), keys: keys(7, 93, 64.4, 31.6), pad: [29, 42] },
  ultrabook: { well: slab(3, 94, 31, 66), keys: keys(3.4, 96.6, 65.4, 31.6), pad: [31, 38] },
} as const;

function Deck({ kind }: { kind: keyof typeof DECKS }) {
  const d = DECKS[kind];
  const tall = HIGH * (1 - FAR / (FAR + DEEP));
  return (
    <svg className="dv-deck" viewBox={`0 0 100 ${n(tall)}`} preserveAspectRatio="none" aria-hidden>
      <path className="dv-metal" d={slab(0, 100, 0, DEEP)} />
      <path className="dv-well" d={d.well} />
      <path className="dv-keys" d={d.keys} />
      <path className="dv-pad" d={slab(d.pad[0], d.pad[1], 3.5, 28)} />
    </svg>
  );
}

/** The time, the island, and the signal, wifi and battery, as an iPhone has them. */
function PhoneBar() {
  return (
    <div className="dv-bar" aria-hidden>
      <b>9:41</b>
      <i className="dv-island" />
      <svg viewBox="0 0 68 14" fill="currentColor">
        <rect x="0" y="8.5" width="3" height="4.5" rx="1" />
        <rect x="4.7" y="6" width="3" height="7" rx="1" />
        <rect x="9.4" y="3.2" width="3" height="9.8" rx="1" />
        <rect x="14.1" y=".6" width="3" height="12.4" rx="1" />
        <path d="M29.5 3.1c2.3 0 4.4.9 6 2.4l1.2-1.3A10.5 10.5 0 0 0 29.5 1.3c-2.8 0-5.3 1.1-7.2 2.9l1.2 1.3a8.7 8.7 0 0 1 6-2.4Zm0 4c1.2 0 2.3.5 3.1 1.2l1.3-1.3a6.5 6.5 0 0 0-8.8 0l1.3 1.3c.8-.7 1.9-1.2 3.1-1.2Zm0 3.3-1.9 1.1 1.9 1.7 1.9-1.7c-.5-.7-1.2-1.1-1.9-1.1Z" />
        <rect
          x="42.5"
          y="1.1"
          width="21.5"
          height="11.4"
          rx="3.6"
          fill="none"
          stroke="currentColor"
          strokeOpacity=".4"
        />
        <rect x="44.1" y="2.7" width="18.3" height="8.2" rx="2.2" />
        <path d="M65.3 5v3.6c.8-.3 1.4-1 1.4-1.8s-.6-1.5-1.4-1.8Z" fillOpacity=".45" />
      </svg>
    </div>
  );
}
