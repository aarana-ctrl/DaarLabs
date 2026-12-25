import type { ReactNode } from "react";

/*
 * The thing a product runs on. Each is a render of a model built to the real one's measurements
 * (scripts/devices/), taken with the lens moved aside rather than turned, so its metal shows and its
 * screen stays a true rectangle: what runs in it is sharp, and answers where it is touched.
 * On a small screen everything runs in the phone. Styles: live.css.
 */

export type DeviceKind = "phone" | "phone-blue" | "tablet" | "laptop" | "ultrabook" | "desktop";

export function Device({
  kind,
  children,
  bar,
  className = "",
  ...rest
}: {
  kind: DeviceKind;
  children: ReactNode;
  /** The ink of the phone's own status bar and its ground, where the product doesn't draw them. */
  bar?: "light" | "dark";
  className?: string;
  role?: string;
  "aria-label"?: string;
}) {
  const small = kind.startsWith("phone");
  return (
    <div className={`dv ${className}`} data-kind={kind} data-bar={bar} {...rest}>
      <img className="dv-body" src={`/devices/${kind}.webp`} alt="" decoding="async" />
      {!small && (
        <img
          className="dv-body"
          data-small=""
          src="/devices/phone.webp"
          alt=""
          loading="lazy"
          decoding="async"
        />
      )}
      <div className="dv-screen">
        <PhoneBar />
        <div className="dv-app">{children}</div>
        <i className="dv-home" aria-hidden />
      </div>
    </div>
  );
}

/** The time, the island, and the signal, wifi and battery, as an iPhone has them. */
function PhoneBar() {
  return (
    <div className="dv-bar" aria-hidden>
      <b>9:41</b>
      <i className="dv-island" />
      <svg viewBox="0 0 68 14" fill="currentColor">
        <rect x="0" y="8.5" width="3" height="4.5" rx="1" />
        <rect x="4.7" y="6" width="3" height="7" rx="1" />
        <rect x="9.4" y="3.2" width="3" height="9.8" rx="1" />
        <rect x="14.1" y=".6" width="3" height="12.4" rx="1" />
        <path d="M29.5 3.1c2.3 0 4.4.9 6 2.4l1.2-1.3A10.5 10.5 0 0 0 29.5 1.3c-2.8 0-5.3 1.1-7.2 2.9l1.2 1.3a8.7 8.7 0 0 1 6-2.4Zm0 4c1.2 0 2.3.5 3.1 1.2l1.3-1.3a6.5 6.5 0 0 0-8.8 0l1.3 1.3c.8-.7 1.9-1.2 3.1-1.2Zm0 3.3-1.9 1.1 1.9 1.7 1.9-1.7c-.5-.7-1.2-1.1-1.9-1.1Z" />
        <rect
          x="42.5"
          y="1.1"
          width="21.5"
          height="11.4"
          rx="3.6"
          fill="none"
          stroke="currentColor"
          strokeOpacity=".4"
        />
        <rect x="44.1" y="2.7" width="18.3" height="8.2" rx="2.2" />
        <path d="M65.3 5v3.6c.8-.3 1.4-1 1.4-1.8s-.6-1.5-1.4-1.8Z" fillOpacity=".45" />
      </svg>
    </div>
  );
}
