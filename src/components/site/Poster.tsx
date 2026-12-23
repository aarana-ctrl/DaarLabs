/**
 * The trident and the half ring as a plain picture, standing exactly where the live scene will draw
 * them. It is there with the first paint; the scene takes over on top of it without a jump, and
 * where a scene can't run it simply stays. Each page says where in its own styles (site.css).
 */
export function Poster({ gl, ring = true }: { gl: "wait" | "on" | "off"; ring?: boolean }) {
  return (
    <div className="dl-poster" data-gl={gl} aria-hidden>
      {ring && <i className="dl-halo" />}
      <img
        src="/trident/art-560.webp"
        // nothing sharper is coming from a scene, so the picture fetches it itself
        srcSet={
          gl === "off" ? "/trident/art-1120.webp 1120w, /trident/art-2240.webp 2240w" : undefined
        }
        sizes={gl === "off" ? "50vw" : undefined}
        width={560}
        height={1122}
        alt=""
        crossOrigin="anonymous"
      />
      {/* what the scene opens with, asked for with the page but after the picture */}
      {gl === "wait" &&
        ["form", "charge"].map((n) => (
          <img
            key={n}
            src={`/trident/${n}.webp`}
            alt=""
            hidden
            crossOrigin="anonymous"
            fetchPriority="low"
          />
        ))}
    </div>
  );
}
