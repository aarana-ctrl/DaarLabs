import type { ImgHTMLAttributes } from "react";
import { pictures } from "@/lib/pictures";

const at = (src: string, w: number) => src.replace(/\.\w+$/, `-${w}.webp`);

/** A picture's lightest copy that is still at least this wide, or its widest. */
export const pictureAt = (src: string, w: number) => {
  const widths = pictures[src]?.[2];
  return widths ? at(src, widths.find((x) => x >= w) ?? widths[widths.length - 1]!) : src;
};

/** A photo or screenshot from public/, at the size the screen needs. `sizes` says how wide it is drawn. */
export function Pic({
  src,
  sizes = "100vw",
  eager = false,
  ...rest
}: { src: string; alt: string; eager?: boolean } & ImgHTMLAttributes<HTMLImageElement>) {
  const known = pictures[src];
  return (
    <img
      {...(known && {
        srcSet: known[2].map((w) => `${at(src, w)} ${w}w`).join(", "),
        sizes,
        width: known[0],
        height: known[1],
      })}
      src={src}
      loading={eager ? "eager" : "lazy"}
      fetchPriority={eager ? "high" : undefined}
      decoding="async"
      {...rest}
    />
  );
}
