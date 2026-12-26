import {
  AlignLeft,
  Bell,
  Calendar,
  CarFront,
  Check,
  ChevronLeft,
  ChevronRight,
  CircleUserRound,
  Clock,
  Contrast,
  Globe,
  House,
  Laptop,
  Music2,
  Palette,
  Plus,
  Search,
  Sparkles,
  Tag,
  Trophy,
  User,
  Utensils,
  type LucideIcon,
} from "lucide-react";
import { useEffect, useState, type CSSProperties, type ReactNode } from "react";
import { Device } from "./Device";
import { useToast } from "./kit";
import { BellFill, CarFill, CheckDisc, HouseFill, PersonFill, Pin, StarFill } from "./signs";
import "./ridepool.css";

/*
 * The app's own screens, to its Swift source: the same sizes, colours and words, and its own sample
 * school. Two phones share one set of events, rides and requests, as two people's phones do.
 */

type Person = { name: string; tint: string; year: string; credits: number };
const PEOPLE = {
  rana: { name: "Rana Ahmed", tint: "#8a80cc", year: "Junior", credits: 120 },
  sarah: { name: "Sarah Chen", tint: "#5cab85", year: "Senior", credits: 200 },
  marcus: { name: "Marcus Johnson", tint: "#cc8a6b", year: "Junior", credits: 45 },
  aditya: { name: "Aditya Kumar", tint: "#c77385", year: "Senior", credits: 85 },
} satisfies Record<string, Person>;
type Who = keyof typeof PEOPLE;

const TINTS = ["#cc8a6b", "#7099cc", "#8a80cc", "#5cab85"];
type Event = {
  id: number;
  name: string;
  date: string;
  place: string;
  host: Who;
  about: string;
  tags: string[];
  tint: string;
};
const EVENTS: Event[] = [
  {
    id: 1,
    name: "Homecoming 2027",
    date: "Apr 15, 2027",
    place: "School Gymnasium",
    host: "sarah",
    about:
      "The biggest school event of the year! Join us for a night of fun, dancing, and celebrating our school spirit.",
    tags: ["Dance", "Social"],
    tint: TINTS[0]!,
  },
  {
    id: 2,
    name: "ISA × MSA Eid Celebration",
    date: "Apr 10, 2027",
    place: "Student Center",
    host: "aditya",
    about:
      "The greatest collab ever! Celebrating Eid with food, music, and the whole school community.",
    tags: ["Cultural", "Food"],
    tint: TINTS[1]!,
  },
  {
    id: 3,
    name: "ISA Garba Night",
    date: "Apr 18, 2027",
    place: "Main Auditorium",
    host: "aditya",
    about:
      "Dance off! Come join the annual Garba night hosted by ISA. Traditional dance, amazing food, and great company.",
    tags: ["Dance", "Cultural"],
    tint: TINTS[2]!,
  },
  {
    id: 4,
    name: "RHS Cybersecurity Club",
    date: "Mar 29, 2027",
    place: "CS Lab 204",
    host: "marcus",
    about:
      "Friday meeting! Learn about cybersecurity, ethical hacking, and compete in CTF challenges.",
    tags: ["Tech", "Club"],
    tint: TINTS[3]!,
  },
  {
    id: 5,
    name: "Spring Sports Banquet",
    date: "May 15, 2027",
    place: "Main Cafeteria",
    host: "sarah",
    about:
      "Celebrating our amazing athletes and their achievements this season. Dinner and awards ceremony.",
    tags: ["Sports", "Social"],
    tint: TINTS[0]!,
  },
];
const TAGS: Record<string, string> = {
  Dance: "#8a80cc",
  Social: "#7099cc",
  Cultural: "#cc8a6b",
  Food: "#5cab85",
  Tech: "#7099cc",
  Club: "#c77385",
  Sports: "#c7a161",
  Arts: "#8a80cc",
};
const signOf = (e: Event): LucideIcon =>
  (
    [
      ["Dance", Music2],
      ["Tech", Laptop],
      ["Sports", Trophy],
      ["Food", Utensils],
      ["Arts", Palette],
      ["Cultural", Globe],
    ] as const
  ).find(([t]) => e.tags.includes(t))?.[1] ?? Calendar;

type Offer = { id: number; ev: number; who: Who; free: number; of: number; note: string };
type State = "pending" | "accepted" | "declined";
type Ask = { id: number; from: Who; offer: number; state: State };
type Store = { events: Event[]; offers: Offer[]; asks: Ask[]; credits: Record<Who, number> };
const START: Store = {
  events: EVENTS,
  offers: [
    { id: 1, ev: 1, who: "sarah", free: 3, of: 4, note: "Picking up from north side." },
    { id: 2, ev: 1, who: "marcus", free: 2, of: 3, note: "Leaving at 6 PM from downtown." },
    { id: 3, ev: 2, who: "marcus", free: 4, of: 4, note: "Happy to make multiple stops!" },
    { id: 4, ev: 3, who: "sarah", free: 1, of: 4, note: "Almost full – hurry!" },
  ],
  asks: [],
  credits: { rana: 120, sarah: 200, marcus: 45, aditya: 85 },
};
const SHOP: [string, number, string, string][] = [
  ["School Hoodie", 150, "👕", "Apparel"],
  ["Water Bottle", 75, "🫙", "Accessories"],
  ["Sticker Pack", 30, "⭐️", "Fun"],
  ["$10 Gift Card", 200, "🎁", "Gift Cards"],
  ["Backpack", 300, "🎒", "Accessories"],
  ["Phone Stand", 50, "📱", "Tech"],
];

const next = (all: { id: number }[]) => Math.max(0, ...all.map((x) => x.id)) + 1;
type Set = (f: (s: Store) => Store) => void;

export default function RidePool() {
  const [store, set] = useState(START);
  const [side, setSide] = useState<"rana" | "sarah">("rana");
  const waits = store.asks.some(
    (a) => a.state === "pending" && store.offers.find((o) => o.id === a.offer)?.who === "sarah",
  );
  return (
    <div className="rp-set" data-side={side}>
      <div className="rp-pick" role="group" aria-label="Whose phone">
        <button type="button" aria-pressed={side === "rana"} onClick={() => setSide("rana")}>
          Rana needs a ride
        </button>
        <button type="button" aria-pressed={side === "sarah"} onClick={() => setSide("sarah")}>
          Sarah is driving
          {waits && <i aria-label="New request" />}
        </button>
      </div>
      <div className="rp-two">
        <Phone me="rana" store={store} set={set} />
        <Phone me="sarah" store={store} set={set} />
      </div>
    </div>
  );
}

type Tab = "Home" | "Rides" | "Post" | "Inbox" | "Profile";

function Phone({ me, store, set }: { me: "rana" | "sarah"; store: Store; set: Set }) {
  const [tab, setTab] = useState<Tab>("Home");
  /** What has been opened over the tab: an event, the search or the shop. */
  const [over, setOver] = useState<number | "search" | "shop" | null>(null);
  const [toast, say] = useToast(2400);
  const mine = store.offers.filter((o) => o.who === me);
  const incoming = store.asks.filter((a) => mine.some((o) => o.id === a.offer));
  const waiting = incoming.filter((a) => a.state === "pending").length;
  const go = (t: Tab) => {
    setTab(t);
    setOver(null);
  };

  const ask = (o: Offer) => {
    set((s) => ({
      ...s,
      asks: [...s.asks, { id: next(s.asks), from: me, offer: o.id, state: "pending" }],
      offers: s.offers.map((x) => (x.id === o.id ? { ...x, free: x.free - 1 } : x)),
    }));
    say("Ride request sent ✨");
  };
  const reply = (a: Ask, yes: boolean) =>
    set((s) => ({
      ...s,
      asks: s.asks.map((x) => (x.id === a.id ? { ...x, state: yes ? "accepted" : "declined" } : x)),
      offers: s.offers.map((o) => (o.id === a.offer && !yes ? { ...o, free: o.free + 1 } : o)),
      credits: yes ? { ...s.credits, [me]: s.credits[me] + 10 } : s.credits,
    }));

  const at = typeof over === "number" ? store.events.find((e) => e.id === over) : undefined;
  const shared = { me, store, open: setOver };
  let page: ReactNode;
  if (at)
    page = (
      <EventPage
        {...shared}
        ev={at}
        ask={ask}
        drive={(seats, note) => {
          set((s) => ({
            ...s,
            offers: [
              ...s.offers,
              { id: next(s.offers), ev: at.id, who: me, free: seats, of: seats, note },
            ],
          }));
          say("You're registered as a driver 🚗");
        }}
      />
    );
  else if (over === "search") page = <Browse {...shared} />;
  else if (over === "shop")
    page = (
      <Shop
        has={store.credits[me]}
        back={() => setOver(null)}
        take={(cost, name) => {
          set((s) => ({ ...s, credits: { ...s.credits, [me]: s.credits[me] - cost } }));
          say(`🎉 ${name} redeemed!`);
        }}
      />
    );
  else if (tab === "Home") page = <Home {...shared} mine={() => go("Profile")} />;
  else if (tab === "Rides") page = <Rides {...shared} />;
  else if (tab === "Post")
    page = (
      <Post
        send={(e) =>
          set((s) => ({ ...s, events: [{ ...e, id: next(s.events), host: me }, ...s.events] }))
        }
      />
    );
  else if (tab === "Inbox") page = <Inbox {...shared} incoming={incoming} reply={reply} />;
  else page = <Profile {...shared} />;

  return (
    <Device
      kind="phone"
      data-tilt=""
      className={`rp-phone rp-${me}`}
      bar="light"
      role="group"
      aria-label={me === "rana" ? "Rana’s phone" : "Sarah’s phone"}
    >
      <div className="rp">
        <div className="rp-page" key={`${tab}${over}`}>
          {page}
        </div>
        {toast && (
          <p className="rp-toast" role="status">
            {toast}
          </p>
        )}
        <div className="rp-tabs" role="group" aria-label="Tabs">
          {(
            [
              ["Home", House, HouseFill],
              ["Rides", CarFront, CarFill],
              ["Post", Plus, Plus],
              ["Inbox", Bell, BellFill],
              ["Profile", User, PersonFill],
            ] as const
          ).map(([t, Line, Solid]) => {
            const Icon = tab === t ? Solid : Line;
            return (
              <button key={t} type="button" aria-pressed={tab === t} onClick={() => go(t)}>
                <span data-post={t === "Post" ? "" : undefined}>
                  <Icon size={t === "Post" ? 18 : 23} />
                  {t === "Inbox" && waiting > 0 && <i>{waiting}</i>}
                </span>
                {t}
              </button>
            );
          })}
        </div>
      </div>
    </Device>
  );
}

type Shared = {
  me: Who;
  store: Store;
  open: (at: number | "search" | "shop" | null) => void;
};

function Face({ who, size }: { who: Who; size: number }) {
  const p = PEOPLE[who];
  return (
    <i
      className="rp-face"
      style={{ background: p.tint, width: size, height: size, fontSize: size * 0.36 }}
      aria-hidden
    >
      {p.name
        .split(" ")
        .map((w) => w[0])
        .join("")}
    </i>
  );
}
/** An event's square, with its sign or what is said about it. */
function Tile({ tint, size, children }: { tint: string; size: number; children: ReactNode }) {
  return (
    <i
      className="rp-tile"
      style={{ background: tint, width: size, height: size, borderRadius: size * 0.26 }}
      aria-hidden
    >
      {children}
    </i>
  );
}
function Chip({ size = 32, children }: { size?: number; children: ReactNode }) {
  return (
    <i className="rp-chip" style={{ width: size, height: size }} aria-hidden>
      {children}
    </i>
  );
}
const Tags = ({ of }: { of: string[] }) => (
  <span className="rp-tags">
    {of.map((t) => (
      <em key={t} style={{ "--t": TAGS[t] ?? "#8c8c91" } as CSSProperties}>
        {t}
      </em>
    ))}
  </span>
);
const Badge = ({ state }: { state: State }) => (
  <em className="rp-badge" data-s={state}>
    {state[0]!.toUpperCase() + state.slice(1)}
  </em>
);
const Empty = ({ sign, title, say }: { sign: string; title: string; say: string }) => (
  <div className="rp-card rp-none">
    <span aria-hidden>{sign}</span>
    <b>{title}</b>
    {say}
  </div>
);
const Bar = ({ title, back }: { title: string; back?: () => void }) => (
  <div className="rp-nav">
    {back && (
      <button type="button" aria-label="Back" onClick={back}>
        <ChevronLeft size={26} strokeWidth={2.4} aria-hidden />
      </button>
    )}
    <b>{title}</b>
  </div>
);

function Home({ me, store, open, mine }: Shared & { mine: () => void }) {
  return (
    <div className="rp-home">
      <header>
        <p>
          Good morning,
          <b>{PEOPLE[me].name.split(" ")[0]}</b>
        </p>
        <button type="button" aria-label="Your profile" onClick={mine}>
          <Face who={me} size={52} />
        </button>
      </header>
      <button type="button" className="rp-card rp-find" onClick={() => open("search")}>
        <Search size={19} strokeWidth={2.3} aria-hidden /> Search events…
      </button>
      <section>
        <p className="rp-all">
          <b>Upcoming Events</b>
          <button type="button" onClick={() => open("search")}>
            See all
          </button>
        </p>
        <ul className="rp-card">
          {store.events.slice(0, 4).map((e) => {
            const Sign = signOf(e);
            return (
              <li key={e.id}>
                <button type="button" onClick={() => open(e.id)}>
                  <Tile tint={e.tint} size={58}>
                    <Sign size={25} strokeWidth={2.2} />
                  </Tile>
                  <span>
                    <b>{e.name}</b>
                    <small>
                      {e.date} · {e.place}
                    </small>
                  </span>
                  <ChevronRight size={17} strokeWidth={2.6} aria-hidden />
                </button>
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}

function Browse({ store, open }: Shared) {
  const [q, setQ] = useState("");
  const [tag, setTag] = useState("All");
  const has = store.events.filter(
    (e) =>
      (tag === "All" || e.tags.includes(tag)) &&
      [e.name, e.about, e.place, ...e.tags].some((s) => s.toLowerCase().includes(q.toLowerCase())),
  );
  return (
    <>
      <Bar title="Browse Events" back={() => open(null)} />
      <label className="rp-seek">
        <Search size={17} aria-hidden />
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search events, tags, locations…"
          aria-label="Search events"
        />
      </label>
      <div className="rp-row" role="group" aria-label="Kind of event">
        {["All", ...Object.keys(TAGS)].map((t) => (
          <button key={t} type="button" aria-pressed={tag === t} onClick={() => setTag(t)}>
            {t}
          </button>
        ))}
      </div>
      <div className="rp-found">
        <p role="status">
          {has.length} event{has.length === 1 ? "" : "s"}
        </p>
        {has.map((e) => (
          <button key={e.id} type="button" className="rp-card" onClick={() => open(e.id)}>
            <Tile tint={e.tint} size={44}>
              <Calendar size={19} strokeWidth={2.2} />
            </Tile>
            <span>
              <b>{e.name}</b>
              <small>
                {e.date} · {e.place}
              </small>
            </span>
            <ChevronRight size={15} strokeWidth={2.6} aria-hidden />
          </button>
        ))}
        {!has.length && (
          <Empty
            sign="🔍"
            title="No events found"
            say="Try a different search or remove the filter"
          />
        )}
      </div>
    </>
  );
}

function EventPage({
  me,
  store,
  open,
  ev,
  ask,
  drive,
}: Shared & { ev: Event; ask: (o: Offer) => void; drive: (seats: number, note: string) => void }) {
  const [form, setForm] = useState(false);
  const [seats, setSeats] = useState(3);
  const [note, setNote] = useState("");
  const own = store.offers.find((o) => o.ev === ev.id && o.who === me);
  const others = store.offers.filter((o) => o.ev === ev.id && o.who !== me);
  return (
    <>
      <Bar title={ev.name} back={() => open(null)} />
      <div className="rp-event">
        <div className="rp-card rp-head" style={{ "--t": ev.tint } as CSSProperties}>
          <h4>{ev.name}</h4>
          <Tags of={ev.tags} />
        </div>
        <ul className="rp-card rp-facts">
          <li>
            <Chip>
              <Calendar size={16} />
            </Chip>
            {ev.date}
          </li>
          <li>
            <Chip>
              <Pin size={16} />
            </Chip>
            {ev.place}
          </li>
          <li>
            <Chip>
              <CircleUserRound size={16} />
            </Chip>
            Hosted by {PEOPLE[ev.host].name}
          </li>
          {ev.about && (
            <li>
              <Chip>
                <AlignLeft size={16} />
              </Chip>
              <span>{ev.about}</span>
            </li>
          )}
        </ul>
        {own ? (
          <div className="rp-card rp-offer" data-on="">
            <Chip size={38}>
              <CheckDisc size={22} />
            </Chip>
            <span>
              <b>You’re offering a ride</b>
              <small>{own.free} seats available</small>
            </span>
          </div>
        ) : form ? (
          <form
            className="rp-card rp-drive"
            onSubmit={(e) => {
              e.preventDefault();
              drive(seats, note.trim());
              setForm(false);
            }}
          >
            <b>Offer a Ride</b>
            <fieldset>
              <legend>Seats available</legend>
              {[1, 2, 3, 4, 5].map((k) => (
                <button
                  key={k}
                  type="button"
                  aria-pressed={seats === k}
                  onClick={() => setSeats(k)}
                >
                  {k}
                </button>
              ))}
            </fieldset>
            <label>
              Notes for riders
              <textarea
                rows={2}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="e.g. Leaving downtown at 6 PM…"
              />
            </label>
            <div>
              <button type="button" className="rp-quiet" onClick={() => setForm(false)}>
                Cancel
              </button>
              <button type="submit" className="rp-go">
                Confirm
              </button>
            </div>
          </form>
        ) : (
          <button type="button" className="rp-card rp-offer" onClick={() => setForm(true)}>
            <Chip size={38}>
              <CarFront size={20} />
            </Chip>
            <span>
              <b>Offer a Ride</b>
              <small>Earn 20 credits</small>
            </span>
            <ChevronRight size={15} strokeWidth={2.4} aria-hidden />
          </button>
        )}
        <h5>Available Rides</h5>
        {others.map((o) => {
          const sent = store.asks.find((a) => a.offer === o.id && a.from === me);
          return (
            <div className="rp-card rp-ride" key={o.id}>
              <p>
                <Face who={o.who} size={42} />
                <span>
                  <b>{PEOPLE[o.who].name}</b>
                  <small>
                    {o.free} of {o.of} seats available
                  </small>
                </span>
              </p>
              <div className="rp-seats" aria-hidden>
                <i style={{ transform: `scaleX(${(o.of - o.free) / o.of})` }} />
              </div>
              {o.note && <q>{o.note}</q>}
              {sent ? (
                <p className="rp-sent">
                  <CheckDisc size={17} /> Request Sent
                </p>
              ) : (
                <button type="button" className="rp-go" disabled={!o.free} onClick={() => ask(o)}>
                  {o.free ? "Request a Ride" : "Full"}
                </button>
              )}
            </div>
          );
        })}
        {!others.length && (
          <Empty sign="🚗" title="No rides posted yet" say="Be the first to offer a ride!" />
        )}
      </div>
    </>
  );
}

/** One line about a ride: its event, who or how full, and where it stands. */
function Line({
  ev,
  solid,
  say,
  children,
}: {
  ev: Event;
  solid?: boolean;
  say: string;
  children?: ReactNode;
}) {
  return (
    <div className="rp-card rp-line">
      <Tile tint={ev.tint} size={46}>
        {solid ? <PersonFill size={22} /> : <CarFill size={22} />}
      </Tile>
      <span>
        <b>{ev.name}</b>
        <small>{say}</small>
      </span>
      {children}
    </div>
  );
}

function Rides({ me, store }: Shared) {
  const ev = (id: number) => store.events.find((e) => e.id === id)!;
  const drives = store.offers.filter((o) => o.who === me);
  const asked = store.asks.filter((a) => a.from === me);
  return (
    <div className="rp-large">
      <h4>My Rides</h4>
      <h5>Driving To</h5>
      {drives.map((o) => {
        const wait = store.asks.filter((a) => a.offer === o.id && a.state === "pending").length;
        return (
          <Line key={o.id} ev={ev(o.ev)} say={`${ev(o.ev).date} · ${o.of - o.free}/${o.of} seats`}>
            {wait > 0 && <i className="rp-count">{wait}</i>}
          </Line>
        );
      })}
      {!drives.length && (
        <Empty sign="🚗" title="Not driving yet" say="Offer a ride from any event." />
      )}
      <h5>My Requests</h5>
      {asked.map((a) => {
        const o = store.offers.find((x) => x.id === a.offer)!;
        return (
          <Line key={a.id} ev={ev(o.ev)} solid say={`Driver: ${PEOPLE[o.who].name}`}>
            <Badge state={a.state} />
          </Line>
        );
      })}
      {!asked.length && (
        <Empty
          sign="🙋"
          title="No requests sent"
          say="Find an event and request a ride from a driver."
        />
      )}
    </div>
  );
}

function Inbox({
  me,
  store,
  incoming,
  reply,
}: Shared & { incoming: Ask[]; reply: (a: Ask, yes: boolean) => void }) {
  const evOf = (a: Ask) => {
    const o = store.offers.find((x) => x.id === a.offer)!;
    return { o, ev: store.events.find((e) => e.id === o.ev)! };
  };
  const out = store.asks.filter((a) => a.from === me);
  const card = (a: Ask) => (
    <div className="rp-card rp-note" key={a.id}>
      <p>
        <Face who={a.from} size={40} />
        <span>
          <b>{PEOPLE[a.from].name}</b>
          <small>wants a ride to {evOf(a).ev.name}</small>
        </span>
        <small>Just now</small>
      </p>
      {a.state === "pending" ? (
        <div>
          <button type="button" data-yes="" onClick={() => reply(a, true)}>
            Accept
          </button>
          <button type="button" onClick={() => reply(a, false)}>
            Decline
          </button>
        </div>
      ) : (
        <Badge state={a.state} />
      )}
    </div>
  );
  const fresh = incoming.filter((a) => a.state === "pending");
  const past = incoming.filter((a) => a.state !== "pending");
  return (
    <div className="rp-large" aria-live="polite">
      <h4>Inbox</h4>
      {!incoming.length && !out.length && (
        <Empty sign="🔔" title="You're all caught up" say="Ride requests will appear here." />
      )}
      {fresh.length > 0 && <h5>Requests for You</h5>}
      {fresh.map(card)}
      {past.length > 0 && <h5>Earlier</h5>}
      {past.map(card)}
      {out.length > 0 && <h5>My Requests</h5>}
      {out.map((a) => {
        const { o, ev } = evOf(a);
        return (
          <Line key={a.id} ev={ev} say={`Driver: ${PEOPLE[o.who].name}`}>
            <Badge state={a.state} />
          </Line>
        );
      })}
    </div>
  );
}

function Post({ send }: { send: (e: Omit<Event, "id" | "host">) => void }) {
  const [name, setName] = useState("");
  const [place, setPlace] = useState("");
  const [about, setAbout] = useState("");
  const [tags, setTags] = useState<string[]>([]);
  const [tint, setTint] = useState(TINTS[2]!);
  const [done, setDone] = useState(false);
  useEffect(() => {
    if (!done) return;
    const t = window.setTimeout(() => setDone(false), 2000);
    return () => window.clearTimeout(t);
  }, [done]);
  if (done)
    return (
      <div className="rp-done" role="status">
        <i aria-hidden>
          <CheckDisc size={52} />
        </i>
        <b>Event Posted!</b>
        Your event is now live on RidePool
      </div>
    );
  const good = name.trim() !== "" && place.trim() !== "";
  return (
    <>
      <Bar title="New Event" />
      <form
        className="rp-post"
        onSubmit={(e) => {
          e.preventDefault();
          if (!good) return;
          send({
            name: name.trim(),
            place: place.trim(),
            about: about.trim(),
            tags: tags.length ? tags : ["Social"],
            tint,
            date: "May 1, 2027",
          });
          setName("");
          setPlace("");
          setAbout("");
          setTags([]);
          setDone(true);
        }}
      >
        <div className="rp-card">
          <label>
            <Chip size={30}>
              <Sparkles size={15} />
            </Chip>
            <input
              aria-label="Event name"
              placeholder="Event name"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </label>
          <label>
            <Chip size={30}>
              <Pin size={15} />
            </Chip>
            <input
              aria-label="Location"
              placeholder="Location"
              value={place}
              onChange={(e) => setPlace(e.target.value)}
            />
          </label>
        </div>
        <div className="rp-card">
          <p>
            <Chip size={30}>
              <Calendar size={15} />
            </Chip>
            Date <em>May 1, 2027</em>
          </p>
          <p>
            <Chip size={30}>
              <Clock size={15} />
            </Chip>
            Time <em>6:00 PM</em>
          </p>
        </div>
        <label className="rp-card rp-long">
          <Chip size={30}>
            <AlignLeft size={15} />
          </Chip>
          <textarea
            rows={3}
            aria-label="Description"
            placeholder="Description (optional)"
            value={about}
            onChange={(e) => setAbout(e.target.value)}
          />
        </label>
        <fieldset className="rp-card">
          <legend className="dl-sr">Tags</legend>
          <p>
            <Chip size={30}>
              <Tag size={15} />
            </Chip>
            Tags
          </p>
          <div className="rp-pickt">
            {Object.keys(TAGS).map((t) => (
              <button
                key={t}
                type="button"
                aria-pressed={tags.includes(t)}
                onClick={() =>
                  setTags((a) => (a.includes(t) ? a.filter((x) => x !== t) : [...a, t]))
                }
              >
                {t}
              </button>
            ))}
          </div>
        </fieldset>
        <fieldset className="rp-card">
          <legend className="dl-sr">Card color</legend>
          <p>
            <Chip size={30}>
              <Contrast size={15} />
            </Chip>
            Card color
          </p>
          <div className="rp-pickc">
            {TINTS.map((c, i) => (
              <button
                key={c}
                type="button"
                aria-label={["Warm", "Cool", "Indigo", "Green"][i]}
                aria-pressed={tint === c}
                style={{ background: c }}
                onClick={() => setTint(c)}
              >
                {tint === c && <Check size={16} strokeWidth={3} aria-hidden />}
              </button>
            ))}
          </div>
        </fieldset>
        <button type="submit" className="rp-go" disabled={!good}>
          Post Event
        </button>
      </form>
    </>
  );
}

const Credits = ({ n, children }: { n: number; children?: ReactNode }) => (
  <div className="rp-card rp-credits">
    <Chip size={46}>
      <StarFill size={24} />
    </Chip>
    <span role="status">
      <b>{n} credits</b>
      <small>Earn more by giving rides</small>
    </span>
    {children}
  </div>
);

function Profile({ me, store, open }: Shared) {
  const [part, setPart] = useState<"Overview" | "Events">("Overview");
  const p = PEOPLE[me];
  const hosted = store.events.filter((e) => e.host === me);
  return (
    <>
      <Bar title="Profile" />
      <div className="rp-prof">
        <div className="rp-card rp-id">
          <Face who={me} size={60} />
          <span>
            <b>{p.name}</b>
            <small>Redmond High School</small>
            <small>{p.year}</small>
          </span>
        </div>
        <Credits n={store.credits[me]}>
          <button type="button" onClick={() => open("shop")}>
            Redeem
          </button>
        </Credits>
        <div className="rp-seg" role="group" aria-label="Profile">
          {(["Overview", "Events"] as const).map((t) => (
            <button key={t} type="button" aria-pressed={part === t} onClick={() => setPart(t)}>
              {t}
            </button>
          ))}
        </div>
        {part === "Overview" ? (
          <ul className="rp-card rp-stats">
            {(
              [
                ["🚗", "Rides Given", "12"],
                ["📍", "Rides Received", "8"],
                ["📅", "Events Attended", "15"],
                ["⭐️", "Rating", "4.9"],
              ] as const
            ).map(([sign, k, v]) => (
              <li key={k}>
                <Chip size={34}>{sign}</Chip>
                {k}
                <b>{v}</b>
              </li>
            ))}
          </ul>
        ) : hosted.length ? (
          <div className="rp-found">
            {hosted.map((e) => (
              <button key={e.id} type="button" className="rp-card" onClick={() => open(e.id)}>
                <Tile tint={e.tint} size={44}>
                  <Calendar size={19} strokeWidth={2.2} />
                </Tile>
                <span>
                  <b>{e.name}</b>
                  <small>
                    {e.date} · {e.place}
                  </small>
                </span>
                <ChevronRight size={15} strokeWidth={2.6} aria-hidden />
              </button>
            ))}
          </div>
        ) : (
          <Empty sign="📅" title="No events yet" say="Events you post will appear here." />
        )}
      </div>
    </>
  );
}

function Shop({
  has,
  back,
  take,
}: {
  has: number;
  back: () => void;
  take: (cost: number, name: string) => void;
}) {
  const [kind, setKind] = useState("All");
  return (
    <>
      <Bar title="" back={back} />
      <div className="rp-large rp-under">
        <h4>Rewards Shop</h4>
        <Credits n={has} />
        <div className="rp-row" role="group" aria-label="Kind of reward">
          {["All", ...new Set(SHOP.map((s) => s[3]))].map((k) => (
            <button key={k} type="button" aria-pressed={kind === k} onClick={() => setKind(k)}>
              {k}
            </button>
          ))}
        </div>
        <ul className="rp-shop">
          {SHOP.filter((s) => kind === "All" || s[3] === kind).map(([name, cost, sign, of]) => (
            <li className="rp-card" key={name} data-can={has >= cost ? "" : undefined}>
              <p>
                <span aria-hidden>{sign}</span>
                <em>{of}</em>
              </p>
              <b>{name}</b>
              <small>
                <StarFill size={12} /> {cost} credits
              </small>
              <button
                type="button"
                className="rp-go"
                disabled={has < cost}
                onClick={() => take(cost, name)}
              >
                {has >= cost ? "Redeem" : "Locked"}
              </button>
            </li>
          ))}
        </ul>
      </div>
    </>
  );
}
