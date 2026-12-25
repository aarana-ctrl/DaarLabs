import { useSeen } from "./hooks";

/** The stroke through it, jagged the same way on the server and in the browser. */
const stroke = (text: string) => {
  let s = [...text].reduce((a, c) => a + c.charCodeAt(0), 7);
  const r = () => (s = (s * 16807) % 2147483647) / 2147483647 - 0.5;
  const n = 22;
  const at = Array.from({ length: n + 1 }, (_, i) => {
    const slope = 62 - (i / n) * 8;
    return `${((i / n) * 104 - 2).toFixed(1)} ${(slope + r() * 24).toFixed(1)}`;
  });
  return `M${at.join("L")}`;
};

/** The fear a product goes after, struck through once by the trident's lightning when it is read. */
export function Fear({ children }: { children: string }) {
  const ref = useSeen<HTMLParagraphElement>(1);
  const d = stroke(children);
  return (
    <p className="dl-fear" ref={ref}>
      <span>
        {children}
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden>
          <path d={d} pathLength={1} />
          <path d={d} pathLength={1} />
        </svg>
      </span>
    </p>
  );
}
