import { X } from "lucide-react";
import { useRef, useState } from "react";
import type { Shot } from "@/lib/projects-data";

/** A screenshot that opens full size. The browser's own dialog holds focus, closes on Escape and gives focus back. */
export function ZoomShot({ shot, eager = false }: { shot: Shot; eager?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  const close = () => ref.current?.close();
  return (
    <figure>
      <button
        type="button"
        className="cs-frame"
        aria-label={`Open full size: ${shot.caption}`}
        onClick={() => {
          setOpen(true);
          ref.current?.showModal();
        }}
      >
        <img
          src={shot.image}
          alt={shot.caption}
          loading={eager ? "eager" : "lazy"}
          decoding="async"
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
            <img src={shot.image} alt={shot.caption} />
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
