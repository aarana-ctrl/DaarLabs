import type { Project } from "@/lib/projects-data";
import { stateOf } from "./project";

/** What each point of the trident stands for, left to right: how every product here is made. */
export const POINTS = ["Name the fear", "Build the answer", "Put it live"] as const;

/** How many of the three a product has got through. */
export const reached = (p: Project) => (p.liveUrl ? 3 : 2);

const PRONGS = ["M14 13v9c0 7 4.6 11.5 18 13", "M32 10v25", "M50 13v9c0 7-4.6 11.5-18 13"];

/** The studio's mark as a gauge: a point is lit for each step the product has got through. */
export function Points({ p }: { p: Project }) {
  const n = reached(p);
  return (
    <svg className="dl-points" viewBox="10 6 44 52" fill="none" aria-hidden focusable="false">
      <path d="M32 35v19M24 39h16M26.5 45h11" />
      {PRONGS.map((d, i) => (
        <path key={d} d={d} data-lit={i < n ? "" : undefined} />
      ))}
    </svg>
  );
}

/** Where a product stands, in the mark and in words. */
export function State({ p }: { p: Project }) {
  return (
    <>
      <Points p={p} />
      {stateOf(p)}
    </>
  );
}
