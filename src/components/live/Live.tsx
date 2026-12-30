import {
  Component,
  startTransition,
  useEffect,
  useRef,
  useState,
  type ComponentType,
  type ReactNode,
} from "react";
import { reducedMotion } from "@/components/site/hooks";
import type { Project } from "@/lib/projects-data";
import { show, SHOWS } from "./demo";
import { Device, type DeviceKind } from "./Device";
import { Switch } from "./Switch";
// with the code that needs it, so that the two can never be of different ages
import "@/styles/live.css";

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
  /** What it runs on. The ones that show two at once place their own. */
  on?: DeviceKind;
  /** The phone's status bar over it, on a small screen. */
  bar?: "light" | "dark" | "over";
};
const DEMOS: Record<string, Demo | undefined> = {
  liquid: {
    load: () => import("./Liquid"),
    about: "Press Auto Plan, or move a course to another quarter.",
    on: "tablet",
    bar: "dark",
  },
  tabs: {
    load: () => import("./Tabs"),
    about: "Start a session, log the last player on their phone, then settle it.",
  },
  taskflow: {
    load: () => import("./TaskFlow"),
    about: "Press + and write a task the way you’d say it.",
    on: "phone",
    bar: "over",
  },
  ridepool: {
    load: () => import("./RidePool"),
    about: "Ask for a seat on one phone, accept it on the other.",
  },
  daarforce: {
    load: () => import("./DaarForce"),
    about: "Run the scan. The findings are from a real one.",
    real: true,
    on: "desktop",
    bar: "dark",
  },
  "suits-ai": {
    load: () => import("./SuitsAI"),
    about: "Ask the sample question. Answering any question is still being built.",
    real: true,
    on: "laptop",
    bar: "dark",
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

/** `quiet` is for where one product follows another: its button, and what it is about only said. */
export function Live({
  p,
  lead = false,
  quiet = false,
}: {
  p: Project;
  lead?: boolean;
  quiet?: boolean;
}) {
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
      (all) => {
        // they can come several at once: only the last is how it stands now
        if (!all.at(-1)?.isIntersecting) return;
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
  // it shows its main job once when it is first properly in view; a touch anywhere in it ends that
  const tipRef = useRef<HTMLSpanElement>(null);
  const run = useRef<AbortController | null>(null);
  const seen = useRef(false);
  const [playing, setPlaying] = useState(false);
  /** Starts it from fresh each time it is played again. */
  const [take, setTake] = useState(0);
  const play = () => {
    const steps = SHOWS[p.slug];
    if (!steps || run.current) return;
    if (seen.current) setTake((n) => n + 1);
    seen.current = true;
    const mine = new AbortController();
    run.current = mine;
    setPlaying(true);
    window.setTimeout(() => {
      if (mine.signal.aborted || !ref.current || !tipRef.current) return;
      void show(ref.current, tipRef.current, steps, mine.signal).then(() => {
        // another may have been started since
        if (run.current !== mine) return;
        run.current = null;
        setPlaying(false);
      });
    }, 500);
  };
  const stop = () => {
    run.current?.abort();
    run.current = null;
    setPlaying(false);
  };
  const playRef = useRef(play);
  const stopRef = useRef(stop);
  useEffect(() => {
    playRef.current = play;
    stopRef.current = stop;
  });
  useEffect(() => {
    const el = ref.current;
    if (!el || !App) return;
    const io = new IntersectionObserver(
      (all) => {
        const e = all.at(-1);
        if (!e?.isIntersecting) stopRef.current();
        else if (e.intersectionRatio > 0.6 && !seen.current && !reducedMotion()) playRef.current();
      },
      { threshold: [0, 0.62] },
    );
    io.observe(el);
    return () => {
      io.disconnect();
      run.current?.abort();
    };
  }, [App]);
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
        onPointerDown={(e) => {
          // the show has a finger of its own (demo.ts)
          if (!e.nativeEvent.isTrusted) return;
          seen.current = true;
          stop();
          setUsed(true);
        }}
        onKeyDown={() => {
          seen.current = true;
          stop();
        }}
        onFocus={() => {
          // an app moves the focus itself as it is shown; only the reader's own counts
          if (run.current) return;
          seen.current = true;
          setUsed(true);
        }}
      >
        {App ? (
          <Safe still={still}>
            {demo.on ? (
              <Device kind={demo.on} bar={demo.bar}>
                <App key={take} />
              </Device>
            ) : (
              <App key={take} />
            )}
          </Safe>
        ) : (
          still
        )}
        <span className="lv-tip" ref={tipRef} data-on={playing ? "" : undefined} aria-hidden>
          <svg viewBox="0 0 22 26">
            <path
              d="M3 2v18.6l4.7-4.3 3 6.9 3.6-1.6-3-6.7 6.5-.6Z"
              fill="#0b0b0d"
              stroke="#fff"
              strokeWidth="1.7"
              strokeLinejoin="round"
            />
          </svg>
          <b />
          <i />
        </span>
      </div>
      <figcaption className="lv-under">
        {quiet && <span className="dl-sr">{demo.about}</span>}
        {(!quiet || !demo.real) && (
          <p className="lv-note" data-ink>
            {quiet ? "Sample data" : demo.real ? demo.about : `${demo.about} Sample data.`}
          </p>
        )}
        {/* its room is kept until there is something to watch */}
        <div className="lv-turn" inert={!App} data-off={App ? undefined : ""}>
          <Switch
            on={playing}
            set={(watch) => {
              if (watch) return play();
              seen.current = true;
              stop();
              setUsed(true);
            }}
          />
        </div>
      </figcaption>
    </figure>
  );
}
