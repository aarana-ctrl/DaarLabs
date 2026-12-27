/**
 * Opens the page as one move. Everything that arrives (site.css, data-enter) holds at its first frame
 * until the trident's picture is in, then goes together: metal, light, rain, name. On a very slow
 * line the words don't wait past two and a half seconds; the trident then comes when it can.
 * It runs as the page is read, so it is only ever for a first visit, not for a step within the site.
 */
const ENTER = `(function(d){var h=d.documentElement,i=d.currentScript.parentNode.querySelector("img"),s=function(v){h.dataset.enter=v},t=setTimeout(function(){s("late")},2500),g=function(){clearTimeout(t);s("go");setTimeout(function(){delete h.dataset.enter},2600)};s("wait");i.decode().then(g,g)})(document)`;

/**
 * The storm as a plain picture: the trident, the half ring and the rain, standing exactly where the
 * live scene will draw them. It plays the arrival; the scene takes over once that has landed, with
 * the first strike. Where a scene can't run it simply stays. Each page says where in its own styles
 * (site.css).
 */
export function Poster({ gl, ring = true }: { gl: "wait" | "on" | "off"; ring?: boolean }) {
  return (
    <div className="dl-poster" data-gl={gl} aria-hidden>
      {ring && (
        <>
          <i className="dl-halo" />
          <i className="dl-rain" />
        </>
      )}
      <span className="dl-tri">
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
          // everything else that arrives is waiting for it
          fetchPriority="high"
        />
      </span>
      <script dangerouslySetInnerHTML={{ __html: ENTER }} />
    </div>
  );
}
