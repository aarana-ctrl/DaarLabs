import type { ReactNode } from "react";
import "./dock.css";

/** The tab bar an iPhone gives an app: one capsule of glass, a light behind the one you are on. */
export function Dock<T extends string>({
  tabs,
  at,
  go,
  count,
}: {
  tabs: readonly (readonly [T, ReactNode])[];
  at: T;
  go: (t: T) => void;
  /** How many are waiting behind a tab. */
  count?: Partial<Record<T, number>>;
}) {
  const i = tabs.findIndex(([t]) => t === at);
  return (
    <div className="dk" role="group" aria-label="Screens">
      <i
        className="dk-on"
        style={{
          width: `calc((100% - 8px) / ${tabs.length})`,
          transform: `translateX(${i * 100}%)`,
        }}
        aria-hidden
      />
      {tabs.map(([t, sign]) => (
        <button key={t} type="button" aria-label={t} aria-pressed={t === at} onClick={() => go(t)}>
          {sign}
          <span>{t}</span>
          {Boolean(count?.[t]) && <b key={count![t]}>{count![t]}</b>}
        </button>
      ))}
    </div>
  );
}
