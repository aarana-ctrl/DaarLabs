import type { ReactNode } from "react";

/**
 * The hot ground, and all that stands on it. The storm is torn back over its top edge; from there it
 * runs to the foot of the page, or, where more of the page comes after it, to where the storm begins
 * again. Everything inside takes its ink from here.
 */
export function Ground({ children, ends = false }: { children: ReactNode; ends?: boolean }) {
  return (
    <div className="dl-hot">
      <div className="dl-shore" aria-hidden />
      {children}
      {ends && <div className="dl-shore" data-end aria-hidden />}
    </div>
  );
}
