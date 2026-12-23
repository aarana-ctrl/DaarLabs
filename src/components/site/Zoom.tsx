import { X } from "lucide-react";
import { useRef, useState } from "react";
import { Pic } from "./Pic";
import { useLens } from "./useLens";
import type { Shot } from "@/lib/projects-data";

/** A screenshot that opens full size, and can be read through a drop of water (useLens). The browser's own dialog holds focus, closes on Escape and gives focus back. */
export function ZoomShot({ shot, eager = false }: { shot: Shot; eager?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  const frame = useLens(shot.image);
  const close = () => ref.current?.close();
  return (
    <figure>
      <button
        ref={frame}
        type="button"
        className="cs-frame"
        aria-label={`Open full size: ${shot.caption}`}
        onClick={() => {
          setOpen(true);
          ref.current?.showModal();
        }}
      >
        <Pic
          src={shot.image}
          alt={shot.caption}
          eager={eager}
          sizes={
            shot.device === "mobile"
              ? "(max-width: 860px) 66vw, 28vw"
              : "(max-width: 1440px) 94vw, 1360px"
          }
        />
      </button>
      <figcaption className="cs-cap">{shot.caption}</figcaption>
      <dialog
        ref={ref}
        className="cs-zoom"
        aria-label={shot.caption}
        onClose={() => setOpen(false)}
      >
        {open && (
          <div className="cs-zoom-in" onClick={close}>
            <Pic src={shot.image} alt={shot.caption} eager />
            <div className="cs-zoom-bar">
              <p>{shot.caption}</p>
              <button type="button" className="dl-btn" onClick={close}>
                Close
                <X aria-hidden />
              </button>
            </div>
          </div>
        )}
      </dialog>
    </figure>
  );
}
