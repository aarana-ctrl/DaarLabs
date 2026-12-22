import type { SVGProps } from "react";

/**
 * The DaarLabs mark, drawn as in public/favicon.svg: the centre shaft, two prongs sweeping in,
 * and the two collars under the head. Strokes use `currentColor`.
 */
export const TRIDENT_PATHS = [
  { id: "shaft", d: "M32 10v44" },
  { id: "prong-l", d: "M14 13v9c0 7 4.6 11.5 18 13" },
  { id: "prong-r", d: "M50 13v9c0 7-4.6 11.5-18 13" },
  { id: "collar-1", d: "M24 39h16" },
  { id: "collar-2", d: "M26.5 45h11" },
] as const;

export function Trident({ strokeWidth = 5.6, ...rest }: SVGProps<SVGSVGElement> & { strokeWidth?: number }) {
  return (
    <svg viewBox="10 6 44 52" fill="none" aria-hidden focusable="false" {...rest}>
      <g stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round">
        {TRIDENT_PATHS.map((p) => (
          <path key={p.id} d={p.d} data-part={p.id} />
        ))}
      </g>
    </svg>
  );
}
