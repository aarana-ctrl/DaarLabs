import {
  Component,
  startTransition,
  useEffect,
  useRef,
  useState,
  type ComponentType,
  type ReactNode,
} from "react";
import type { Project } from "@/lib/projects-data";

/*
 * A product, working, where its picture would be. Each one is the product's own screens with made-up
 * data in them, kept in memory and gone on reload. Its code comes when the reader is on the way to
 * it; until then, and without scripts, a still of the same screen holds the place.
 */

type Demo = {
  load: () => Promise<{ default: ComponentType }>;
  /** What to do in it. */
  about: string;
  /** What is in it isn't made up. */
  real?: boolean;
};
const DEMOS: Record<string, Demo | undefined> = {
  liquid: {
    load: () => import("./Liquid"),
    about: "Move a course to another quarter, or press Auto Plan. The audit keeps count.",
  },
  tabs: {
    load: () => import("./Tabs"),
    about: "Start a session and log the last player. The web and the iPhone share one ledger.",
  },
  taskflow: {
    load: () => import("./TaskFlow"),
    about: "Type a task the way you’d say it, like “CS hw tuesday at 11pm”.",
  },
  ridepool: {
    load: () => import("./RidePool"),
    about: "Ask for a seat on one phone, and accept it on the other.",
  },
  daarforce: {
    load: () => import("./DaarForce"),
    about: "Run the scan. The findings come from a real run on DaarForce’s own test app.",
    real: true,
  },
  "suits-ai": {
    load: () => import("./SuitsAI"),
    about: "Ask the sample question. The part that answers any question is still being built.",
    real: true,
  },
};

class Safe extends Component<{ still: ReactNode; children: ReactNode }, { bad: boolean }> {
  override state = { bad: false };
  static getDerivedStateFromError() {
    return { bad: true };
  }
  override render() {
    return this.state.bad ? this.props.still : this.props.children;
  }
}

export function Live({ p, lead = false }: { p: Project; lead?: boolean }) {
  const demo = DEMOS[p.slug];
  const ref = useRef<HTMLDivElement>(null);
  const [App, setApp] = useState<ComponentType | null>(null);
  // its insides scroll once it is being used, and hand the wheel back when it isn't
  const [used, setUsed] = useState(false);
  useEffect(() => {
    if (!used) return;
    const out = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) setUsed(false);
    };
    window.addEventListener("pointerdown", out);
    return () => window.removeEventListener("pointerdown", out);
  }, [used]);
  useEffect(() => {
    const el = ref.current;
    if (!el || !demo) return;
    let gone = false;
    const io = new IntersectionObserver(
      ([e]) => {
        if (!e?.isIntersecting) return;
        io.disconnect();
        demo
          .load()
          .then((m) => !gone && startTransition(() => setApp(() => m.default)))
          .catch(() => undefined);
      },
      { rootMargin: "900px 0px" },
    );
    io.observe(el);
    return () => {
      gone = true;
      io.disconnect();
    };
  }, [demo]);
  if (!demo) return null;
  const still = (
    <picture>
      <source media="(max-width: 740px)" srcSet={`/live/${p.slug}-s.webp`} />
      <img
        className="lv-still"
        src={`/live/${p.slug}${lead ? "-l" : ""}.webp`}
        alt={`${p.name} on screen`}
        loading={lead ? "eager" : "lazy"}
        decoding="async"
      />
    </picture>
  );
  return (
    <figure className="lv" data-app={p.slug} data-lead={lead ? "" : undefined}>
      <div
        className="lv-stage"
        ref={ref}
        role="group"
        aria-label={`${p.name}, a working copy`}
        data-used={used ? "" : undefined}
        onPointerDown={() => setUsed(true)}
        onFocus={() => setUsed(true)}
      >
        {App ? (
          <Safe still={still}>
            <App />
          </Safe>
        ) : (
          still
        )}
      </div>
      <figcaption className="lv-cap">
        <strong>Try it.</strong> {demo.about}{" "}
        <span>{demo.real ? "Nothing" : "Made-up data, nothing"} is saved.</span>
      </figcaption>
    </figure>
  );
}
