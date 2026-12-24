import type { ReactNode } from "react";

/**
 * The hot ground a page comes down onto, and all that stands on it. The storm is torn back over its
 * top edge; from there it runs to the foot of the page. Everything inside takes its ink from here.
 * Under a part that is already hot, it is one more sheet of the same paper instead.
 */
export function Ground({
  children,
  over = "storm",
}: {
  children: ReactNode;
  over?: "storm" | "heat";
}) {
  return (
    <div className="dl-hot">
      <div className="dl-shore" data-over={over} aria-hidden />
      {children}
    </div>
  );
}
