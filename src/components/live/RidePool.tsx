import { ArrowRight, CalendarPlus, Check, ChevronDown, ChevronLeft, Search, X } from "lucide-react";
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { Device } from "./Device";
import { Dock } from "./Dock";
import { useReorder, useToast } from "./kit";
import { CalendarFill, GiftFill, PersonFill, RouteSign, TrayFill } from "./signs";
import "./ridepool.css";

/*
 * The app's own screens, to its Swift source: the same sizes, colours and words, and the sample school
 * it is tested with. Two phones share one set of rides and requests, as two people's phones do. Black,
 * with one red: red is only ever you, your route and the thing you slide to ask for a seat.
 */

type Me = "ava" | "marcus";
const PEOPLE: Record<Me, { name: string; year: string; drove: number; rode: number }> = {
  ava: { name: "Ava Tran", year: "Junior", drove: 0, rode: 2 },
  marcus: { name: "Marcus Webb", year: "Senior", drove: 5, rode: 0 },
};
const first = (name: string) => name.split(" ")[0]!;

const day0 = () => new Date(new Date().setHours(0, 0, 0, 0));
const long = (n: number, o: Intl.DateTimeFormatOptions) => {
  const d = day0();
  d.setDate(d.getDate() + n);
  return d.toLocaleDateString("en-US", o);
};
type Event = {
  id: string;
  name: string;
  in: number;
  time: string;
  place: string;
  art: string;
  about: string;
};
const ev = (
  id: string,
  name: string,
  days: number,
  time: string,
  place: string,
  art: string,
  about: string,
): Event => ({ id, name, in: days, time, place, art, about });
const EVENTS: Event[] = [
  ev(
    "bball",
    "Boys Basketball vs. Eastlake",
    0,
    "7:00 PM",
    "Main Gym",
    "court",
    "League opener. Student section is wearing white. Doors open 45 minutes before tip-off, and entry is free with your student ID.",
  ),
  ev(
    "robotics",
    "Robotics Build Night",
    1,
    "5:30 PM",
    "Shop Room 114",
    "robotics",
    "Drivetrain has to be done tonight. No experience needed, we will find you a job. Pizza at 7.",
  ),
  ev(
    "choir",
    "Winter Choir Concert",
    2,
    "7:00 PM",
    "Performing Arts Center",
    "stage",
    "All four choirs, plus the jazz band in the second half. Runs about 90 minutes.",
  ),
  ev(
    "food",
    "Food Bank Morning",
    4,
    "9:00 AM",
    "Hopelink Warehouse",
    "produce",
    "Sorting and packing until noon. Counts for three service hours. Closed-toe shoes only.",
  ),
  ev(
    "formal",
    "Winter Formal",
    4,
    "8:00 PM",
    "Lakeside Ballroom, Pier 3",
    "disco",
    "Tickets are $25 at lunch or $30 at the door. There is almost no parking, so please share cars. Last song is at 11.",
  ),
  ev(
    "swim",
    "Swim Meet at Juanita",
    6,
    "3:30 PM",
    "Juanita Aquatic Center",
    "swim",
    "Away meet. The team bus is full, so families and friends need their own way there.",
  ),
  ev(
    "lunar",
    "Lunar New Year Night Market",
    8,
    "5:00 PM",
    "Commons and Courtyard",
    "lanterns",
    "Twelve food stalls run by student clubs, a lion dance at 6:30, and calligraphy tables all evening. Bring cash.",
  ),
];
const event = (id: string) => EVENTS.find((e) => e.id === id)!;
const dayOf = (e: Event) =>
  e.in === 0
    ? "Today"
    : e.in === 1
      ? "Tomorrow"
      : long(
          e.in,
          e.in < 7 ? { weekday: "long" } : { weekday: "short", month: "long", day: "numeric" },
        );
const when = (e: Event) =>
  `${e.in === 0 ? "Tonight" : e.in === 1 ? "Tomorrow" : long(e.in, { weekday: "long", month: "long", day: "numeric" })} at ${e.time}`;

type Offer = { id: string; ev: string; who: string; seats: number; taken: number; note: string };
type State = "pending" | "accepted" | "declined";
type Ask = { id: string; from: string; offer: string; state: State };
type Store = { offers: Offer[]; asks: Ask[]; credits: Record<Me, number> };
const offer = (ev: string, who: string, seats: number, taken: number, note: string): Offer => ({
  id: `${ev}-${first(who).toLowerCase()}`,
  ev,
  who,
  seats,
  taken,
  note,
});
const MARCUS = PEOPLE.marcus.name;
const AVA = PEOPLE.ava.name;
const START: Store = {
  offers: [
    offer("bball", MARCUS, 4, 1, "Leaving the student lot at 6:15. Coming straight back after."),
    offer("bball", "Diego Ramos", 2, 0, "Can pick up near Downtown Park"),
    offer("robotics", "Sam Whitfield", 3, 1, "Leaving right after 6th period"),
    offer("choir", "Grace Kim", 4, 1, "Leaving Rose Hill at 6:20. My mom is driving."),
    offer("choir", MARCUS, 3, 0, "From the student lot, 6:30"),
    offer("food", "Priya Nair", 4, 1, "Meeting at the flagpole at 8:30"),
    offer("formal", "Hannah Brooks", 4, 2, "Doing a loop through Education Hill from 7."),
    offer("formal", MARCUS, 4, 1, "Leaving Marymoor park-and-ride at 7:15."),
    offer("swim", "Hannah Brooks", 2, 0, ""),
    offer("lunar", MARCUS, 4, 0, "From the student lot at 4:40"),
    offer("lunar", "Mei Lin", 4, 2, "Setting up early, so leaving at 3:30"),
  ],
  asks: [
    { id: "a1", from: "Chloe Martin", offer: "bball-marcus", state: "accepted" },
    { id: "a2", from: "Ravi Shah", offer: "formal-marcus", state: "pending" },
    { id: "a3", from: AVA, offer: "choir-grace", state: "pending" },
    { id: "a4", from: AVA, offer: "formal-hannah", state: "accepted" },
    { id: "a5", from: MARCUS, offer: "robotics-sam", state: "accepted" },
  ],
  credits: { ava: 45, marcus: 240 },
};
const REWARDS: [number, string, number][] = [
  [3, "Sticker pack", 30],
  [6, "Phone stand", 50],
  [2, "Water bottle", 75],
  [1, "School hoodie", 150],
  [4, "$10 gift card", 200],
  [5, "Backpack", 300],
];

/** How someone is getting to an event, if they are. */
type Plan = { offer: Offer; how: "driving" | "riding" | "asked" };
const planOf = (s: Store, me: Me, id: string): Plan | null => {
  const { name } = PEOPLE[me];
  const mine = s.offers.find((o) => o.ev === id && o.who === name);
  if (mine) return { offer: mine, how: "driving" };
  const ask = s.asks.find(
    (a) =>
      a.from === name &&
      a.state !== "declined" &&
      s.offers.find((o) => o.id === a.offer)?.ev === id,
  );
  if (!ask) return null;
  return {
    offer: s.offers.find((o) => o.id === ask.offer)!,
    how: ask.state === "accepted" ? "riding" : "asked",
  };
};
const saying = ({ how, offer: o }: Plan) =>
  how === "driving"
    ? "You're driving"
    : `${how === "riding" ? "Riding with" : "Waiting for"} ${first(o.who)}`;
/** The ones waiting for this driver's answer, the soonest event first. */
const waiting = (s: Store, me: Me) =>
  s.asks
    .map((a) => ({ ...a, to: s.offers.find((o) => o.id === a.offer)! }))
    .filter((a) => a.state === "pending" && a.to.who === PEOPLE[me].name)
    .sort((a, b) => event(a.to.ev).in - event(b.to.ev).in);

type Set = (f: (s: Store) => Store) => void;

export default function RidePool() {
  const [store, set] = useState(START);
  const [side, setSide] = useState<Me>("ava");
  const asked = store.asks.some((a) => a.from === AVA && a.offer === "bball-marcus");
  const waits = waiting(store, "marcus").some((a) => a.from === AVA);
  return (
    <div className="rp-set" data-side={side}>
      <div className="rp-pick" role="group" aria-label="Whose phone">
        <button type="button" aria-pressed={side === "ava"} onClick={() => setSide("ava")}>
          Ava needs a ride
        </button>
        <button type="button" aria-pressed={side === "marcus"} onClick={() => setSide("marcus")}>
          Marcus is driving
          {asked && waits && <i aria-label="New request" />}
        </button>
      </div>
      <div className="rp-two">
        <Phone me="ava" store={store} set={set} />
        <Phone me="marcus" store={store} set={set} start="Rewards" />
      </div>
    </div>
  );
}

const TABS = [
  ["Events", <CalendarFill key="e" size={26} />],
  ["My rides", <RouteSign key="r" size={26} />],
  ["Inbox", <TrayFill key="i" size={26} />],
  ["Rewards", <GiftFill key="g" size={26} />],
  ["You", <PersonFill key="y" size={24} />],
] as const;
type Tab = (typeof TABS)[number][0];
/** Where on the screen a page grows from, as shares of it: top, right, bottom, left. */
type From = [number, number, number, number];

function Phone({
  me,
  store,
  set,
  start = "Events",
}: {
  me: Me;
  store: Store;
  set: Set;
  start?: Tab;
}) {
  const { name } = PEOPLE[me];
  const [tab, setTab] = useState<Tab>(start);
  const [open, setOpen] = useState<{ id: string; from: From } | null>(null);
  const [all, setAll] = useState(false);
  const [sheet, setSheet] = useState<ReactNode>(null);
  const [said, say] = useToast();
  const root = useRef<HTMLDivElement>(null);
  /** Routes already drawn on this phone, and whether they were certain then. */
  const drawn = useRef(new Map<string, boolean>());
  const asks = waiting(store, me);
  const newest = asks.find((a) => a.from === AVA)?.id;
  const known = useRef(newest);
  useEffect(() => {
    if (newest && newest !== known.current) say("Ava is asking you for a seat");
    known.current = newest;
  });

  const show = (id: string, at: Element) => {
    const s = root.current!.getBoundingClientRect();
    const b = (at.querySelector("[data-art]") ?? at).getBoundingClientRect();
    const part = (n: number, of: number) => Math.min(Math.max((n / of) * 100, 0), 100);
    setOpen({
      id,
      from: [
        part(b.top - s.top, s.height),
        part(s.right - b.right, s.width),
        part(s.bottom - b.bottom, s.height),
        part(b.left - s.left, s.width),
      ],
    });
  };
  const ask = (o: Offer) =>
    set((s) => ({
      ...s,
      offers: s.offers.map((x) => (x.id === o.id ? { ...x, taken: x.taken + 1 } : x)),
      asks: [...s.asks, { id: `n${s.asks.length}`, from: name, offer: o.id, state: "pending" }],
    }));
  const answer = (a: Ask, yes: boolean) => {
    set((s) => ({
      offers: s.offers.map((x) => (x.id === a.offer && !yes ? { ...x, taken: x.taken - 1 } : x)),
      asks: s.asks.map((x) => (x.id === a.id ? { ...x, state: yes ? "accepted" : "declined" } : x)),
      credits: yes ? { ...s.credits, [me]: s.credits[me] + 10 } : s.credits,
    }));
    say(yes ? "They're in. You earned 10 credits." : "Declined. The seat is open again.");
  };
  const drive = (id: string, seats: number, note: string) => {
    set((s) => ({ ...s, offers: [...s.offers, offer(id, name, seats, 0, note)] }));
    setSheet(null);
    say("You're driving. Requests will show up in your inbox.");
  };

  const on = { me, store, show, drawn: drawn.current };
  const pages: Record<Tab, () => ReactNode> = {
    Events: () =>
      all ? (
        <Everything {...on} back={() => setAll(false)} />
      ) : (
        <Home {...on} all={() => setAll(true)} />
      ),
    "My rides": () => <Rides {...on} />,
    Inbox: () => <Inbox {...on} asks={asks} answer={answer} />,
    Rewards: () => (
      <Rewards
        has={store.credits[me]}
        take={([art, title, cost]) =>
          setSheet(
            <Redeem
              art={art}
              title={title}
              cost={cost}
              has={store.credits[me]}
              spend={() =>
                set((s) => ({ ...s, credits: { ...s.credits, [me]: s.credits[me] - cost } }))
              }
              close={() => setSheet(null)}
            />,
          )
        }
      />
    ),
    You: () => <You {...on} say={say} />,
  };

  return (
    <Device
      kind="phone"
      bar="over"
      className={`rp-phone rp-${me}`}
      data-tilt=""
      role="group"
      aria-label={
        me === "ava" ? "Ava's phone: Ava needs a ride" : "Marcus's phone: Marcus is driving"
      }
    >
      <div className="rp" ref={root}>
        <Page key={`${tab}${all}`} top={tab === "Events" && !all}>
          {pages[tab]()}
        </Page>
        <Dock
          tabs={TABS}
          at={tab}
          count={{ Inbox: asks.length }}
          go={(t) => {
            setTab(t);
            setAll(false);
          }}
        />
        {open && (
          <Detail
            {...on}
            key={open.id}
            e={event(open.id)}
            from={open.from}
            back={() => setOpen(null)}
            ask={ask}
            answer={answer}
            say={say}
            offer={() =>
              setSheet(
                <Seats
                  e={event(open.id)}
                  close={() => setSheet(null)}
                  drive={(n, note) => drive(open.id, n, note)}
                />,
              )
            }
          />
        )}
        {sheet && (
          <div className="rp-over">
            <button type="button" aria-label="Close" onClick={() => setSheet(null)} />
            <div className="rp-sheet">{sheet}</div>
          </div>
        )}
        <p className="rp-toast" role="status" data-on={said ? "" : undefined}>
          {said}
        </p>
      </div>
    </Device>
  );
}

/** One screen, scrolling. Past its photo, the clock gets a ground of its own. */
function Page({ children, top = false }: { children: ReactNode; top?: boolean }) {
  const [past, setPast] = useState(!top);
  return (
    <>
      <div
        className="rp-page"
        onScroll={(e) => {
          if (top) setPast(e.currentTarget.scrollTop > 260);
        }}
      >
        {children}
      </div>
      <i className="rp-clock" data-on={past ? "" : undefined} aria-hidden />
    </>
  );
}

const art = (name: string) => `/live/rp/${name}.webp`;
/** The photo, over the small one of it that is already here. */
const Art = ({ name, small = false }: { name: string; small?: boolean }) => (
  <i
    className="rp-art"
    data-art=""
    style={{
      backgroundImage: small
        ? `url(${art(`${name}-t`)})`
        : `url(${art(name)}), url(${art(`${name}-t`)})`,
    }}
    aria-hidden
  />
);
const Big = ({ children }: { children: string }) => (
  <h4 className="rp-big" data-long={children.length > 24 ? "" : undefined}>
    {children}
  </h4>
);
const Title = ({ children }: { children: ReactNode }) => <h5 className="rp-title">{children}</h5>;

type On = {
  me: Me;
  store: Store;
  show: (id: string, at: Element) => void;
  drawn: Map<string, boolean>;
};

/** From the driver to the event: dashed while someone still has to answer, solid once it is certain. */
function Route({ plan, e, drawn }: { plan: Plan; e: Event; drawn: Map<string, boolean> }) {
  const sure = plan.how !== "asked";
  const [draw, setDraw] = useState(drawn.get(plan.offer.id) !== sure);
  const was = useRef(sure);
  if (was.current !== sure) {
    was.current = sure;
    setDraw(true);
  }
  useEffect(() => {
    drawn.set(plan.offer.id, sure);
  }, [drawn, plan.offer.id, sure]);
  return (
    <div className="rp-route" data-sure={sure ? "" : undefined} data-draw={draw ? "" : undefined}>
      <p>
        <b>{saying(plan)}</b>
        <b>{e.place}</b>
      </p>
      <span key={String(sure)} aria-hidden>
        <i />
        <i />
        <i />
      </span>
    </div>
  );
}

function Row({ e, store, me, show }: On & { e: Event }) {
  const plan = planOf(store, me, e.id);
  return (
    <button type="button" className="rp-ev" onClick={(x) => show(e.id, x.currentTarget)}>
      <Art name={e.art} small />
      <span>
        <b>{e.name}</b>
        <small>{dayOf(e)}</small>
        {plan && (
          <em>
            <i data-sure={plan.how === "asked" ? undefined : ""} />
            {saying(plan)}
          </em>
        )}
      </span>
    </button>
  );
}

function Home({ all, ...on }: On & { all: () => void }) {
  const { me, store, show, drawn } = on;
  const top = EVENTS[0]!;
  const plan = planOf(store, me, top.id);
  return (
    <>
      <button
        type="button"
        className="rp-hero"
        aria-label={`${top.name}, ${when(top)}, ${plan ? saying(plan) : "see who's driving"}`}
        onClick={(x) => show(top.id, x.currentTarget)}
      >
        <Art name={top.art} />
        <Big>{top.name}</Big>
        <span className="rp-when">{when(top)}</span>
        {plan ? (
          <Route plan={plan} e={top} drawn={drawn} />
        ) : (
          <span className="rp-go">See who's driving</span>
        )}
      </button>
      <div className="rp-pad rp-next">
        <Title>Coming up</Title>
        <div>
          {EVENTS.slice(1, 5).map((e) => (
            <Row key={e.id} e={e} {...on} />
          ))}
        </div>
        <button type="button" className="rp-line" onClick={all}>
          See all events
        </button>
      </div>
    </>
  );
}

function Everything({ back, ...on }: On & { back: () => void }) {
  const [q, setQ] = useState("");
  const list = EVENTS.filter((e) => `${e.name} ${e.place}`.toLowerCase().includes(q.toLowerCase()));
  return (
    <div className="rp-pad rp-every">
      <header>
        <Round label="Back" onClick={back}>
          <ChevronLeft size={24} strokeWidth={2.4} />
        </Round>
        <b>All events</b>
      </header>
      <label className="rp-find">
        <Search size={18} strokeWidth={2.2} aria-hidden />
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Event or place"
          aria-label="Event or place"
        />
      </label>
      {(["This week", "This month"] as const).map((t, i) => {
        const some = list.filter((e) => e.in >= 7 === Boolean(i));
        return some.length ? (
          <section key={t}>
            <Title>{t}</Title>
            {some.map((e) => (
              <Row key={e.id} e={e} {...on} />
            ))}
          </section>
        ) : null;
      })}
      {!list.length && (
        <section>
          <Title>No events match</Title>
          <p className="rp-2">Try a shorter search, or look at everything.</p>
        </section>
      )}
    </div>
  );
}

const Round = ({
  label,
  onClick,
  children,
}: {
  label: string;
  onClick: () => void;
  children: ReactNode;
}) => (
  <button type="button" className="rp-round" aria-label={label} onClick={onClick}>
    {children}
  </button>
);

function Detail({
  e,
  from,
  back,
  ask,
  answer,
  offer: drive,
  say,
  ...on
}: On & {
  e: Event;
  from: From;
  back: () => void;
  ask: (o: Offer) => void;
  answer: (a: Ask, yes: boolean) => void;
  offer: () => void;
  say: (s: string) => void;
}) {
  const { me, store, drawn } = on;
  const [pick, setPick] = useState<string | null>(null);
  /** The car just asked: its slider stays until its check mark has been read. */
  const [asking, setAsking] = useState<Offer | null>(null);
  const plan = planOf(store, me, e.id);
  const cars = store.offers.filter((o) => o.ev === e.id);
  const free = plan && !asking ? [] : cars.filter((o) => o.seats > o.taken || o.id === asking?.id);
  const car = asking ?? free.find((o) => o.id === pick) ?? free[0];
  const riders =
    plan?.how === "driving"
      ? store.asks.filter((a) => a.offer === plan.offer.id && a.state !== "declined")
      : [];
  const [t, r, b, l] = from;
  return (
    <div
      className="rp-detail"
      style={{ "--from": `inset(${t}% ${r}% ${b}% ${l}% round 18px)` } as CSSProperties}
    >
      <Page top>
        <div className="rp-hero rp-photo">
          <Art name={e.art} />
          <Big>{e.name}</Big>
          <span className="rp-when">
            {when(e)}
            {!plan && (
              <>
                <br />
                {e.place}
              </>
            )}
          </span>
        </div>
        <div className="rp-pad rp-body">
          {plan && !asking && (
            <section className="rp-mine">
              <Route plan={plan} e={e} drawn={drawn} />
              {plan.offer.note && <p className="rp-2">{plan.offer.note}</p>}
              {plan.how === "driving" && (
                <>
                  <p className="rp-seats">
                    {Array.from({ length: plan.offer.seats }, (_, i) => (
                      <i
                        key={i}
                        data-s={
                          i < plan.offer.taken
                            ? riders[i]?.state === "pending"
                              ? "asking"
                              : "taken"
                            : undefined
                        }
                      />
                    ))}
                    {plan.offer.seats > plan.offer.taken
                      ? `${plan.offer.seats - plan.offer.taken} ${plan.offer.seats - plan.offer.taken === 1 ? "seat" : "seats"} open`
                      : "Every seat is taken"}
                  </p>
                  {riders.map((a) => (
                    <Wants key={a.id} a={a} say="Wants a seat" answer={answer} />
                  ))}
                </>
              )}
            </section>
          )}
          {free.length > 0 && (
            <section>
              <Title>Who's driving</Title>
              {free.map((o) => (
                <button
                  key={o.id}
                  type="button"
                  className="rp-car"
                  aria-pressed={o.id === car?.id}
                  onClick={() => setPick(o.id)}
                >
                  <span>
                    <b>{o.who}</b>
                    {o.note && <small>{o.note}</small>}
                  </span>
                  {o.seats - o.taken} open
                </button>
              ))}
            </section>
          )}
          <section>
            <Title>About</Title>
            <p className="rp-2">{e.about}</p>
          </section>
          {!plan && (
            <button type="button" className="rp-quiet" onClick={drive}>
              Offer a ride instead
            </button>
          )}
        </div>
      </Page>
      <div className="rp-nav">
        <Round label="Back" onClick={back}>
          <ChevronLeft size={26} strokeWidth={2.2} />
        </Round>
        <Round label="Add to calendar" onClick={() => say("Added to your calendar")}>
          <CalendarPlus size={22} strokeWidth={2} />
        </Round>
      </div>
      {car && (
        <div className="rp-ask">
          <Slide
            key={car.id}
            label={`Slide to ask ${first(car.who)}`}
            done={`${first(car.who)} has your request`}
            spoken={`Ask ${first(car.who)} for a seat`}
            act={() => {
              setAsking(car);
              ask(car);
            }}
            after={() => setAsking(null)}
          />
        </div>
      )}
    </div>
  );
}

/** For what can't be taken back. Drag it across, or press it twice. */
function Slide({
  label,
  done,
  spoken,
  act,
  after,
}: {
  label: string;
  done: string;
  spoken: string;
  act: () => void;
  after: () => void;
}) {
  const [stage, setStage] = useState<"idle" | "busy" | "done">("idle");
  const [armed, setArmed] = useState(false);
  const ref = useRef<HTMLButtonElement>(null);
  const hold = useRef<{ x: number; w: number; at: number; seen: number; speed: number } | null>(
    null,
  );
  const dragged = useRef(false);
  const later = useRef<number[]>([]);
  useEffect(() => () => later.current.forEach((t) => window.clearTimeout(t)), []);
  const wait = (f: () => void, ms: number) => later.current.push(window.setTimeout(f, ms));
  /** How far across it is, 0 to 1. */
  const to = (x: number) => ref.current?.style.setProperty("--x", String(x));
  const confirm = () => {
    if (stage !== "idle") return;
    setStage("busy");
    to(1);
    wait(() => {
      act();
      setStage("done");
      wait(after, 1100);
    }, 520);
  };
  return (
    <button
      type="button"
      ref={ref}
      className="rp-slide"
      data-stage={stage}
      aria-label={stage === "done" ? done : spoken}
      onPointerDown={(e) => {
        dragged.current = false;
        const b = e.currentTarget.getBoundingClientRect();
        // the thumb is as wide as the bar is high
        if (stage !== "idle" || e.clientX - b.left > b.height * 1.6) return;
        hold.current = { x: e.clientX, w: b.width - b.height, at: 0, seen: e.timeStamp, speed: 0 };
        // the show's own finger can't be captured
        if (e.nativeEvent.isTrusted) e.currentTarget.setPointerCapture(e.pointerId);
      }}
      onPointerMove={(e) => {
        const h = hold.current;
        if (!h) return;
        const x = (e.clientX - h.x) / h.w;
        if (Math.abs(e.clientX - h.x) > 5) dragged.current = true;
        if (!dragged.current) return;
        e.currentTarget.dataset.held = "";
        h.speed = (x - h.at) / Math.max(e.timeStamp - h.seen, 1);
        h.at = x;
        h.seen = e.timeStamp;
        // past either end it still follows, but with resistance
        to(x < 0 ? x / 6 : x > 1 ? 1 + (x - 1) / 6 : x);
      }}
      onPointerUp={(e) => {
        const h = hold.current;
        hold.current = null;
        delete e.currentTarget.dataset.held;
        if (!h || !dragged.current) return;
        // past the middle a flick is enough
        if (h.at > 0.5 && h.at + h.speed * 160 > 0.85) confirm();
        else to(0);
      }}
      onPointerCancel={(e) => {
        hold.current = null;
        delete e.currentTarget.dataset.held;
        if (stage === "idle") to(0);
      }}
      onClick={(e) => {
        if (dragged.current || stage !== "idle") return;
        if (armed || e.detail === 0) return confirm();
        setArmed(true);
        to(0.09);
        wait(() => to(0), 220);
        wait(() => setArmed(false), 3700);
      }}
    >
      <span>{armed ? "Tap again, or slide" : label}</span>
      <i aria-hidden>
        <b>{done}</b>
        <span>
          <ArrowRight size={24} strokeWidth={2.4} />
        </span>
        <Check size={24} strokeWidth={2.8} />
        <em />
      </i>
    </button>
  );
}

function Wants({
  a,
  say,
  answer,
}: {
  a: Ask;
  say: string;
  answer: (a: Ask, yes: boolean) => void;
}) {
  return (
    <div className="rp-wants" data-key={a.id}>
      <b>{a.from}</b>
      <small>{a.state === "accepted" ? "Riding with you" : say}</small>
      {a.state === "pending" && (
        <p>
          <button
            type="button"
            className="rp-go"
            aria-label={`Accept ${a.from}`}
            onClick={() => answer(a, true)}
          >
            Accept
          </button>
          <button
            type="button"
            className="rp-quiet"
            aria-label={`Decline ${a.from}`}
            onClick={() => answer(a, false)}
          >
            Decline
          </button>
        </p>
      )}
    </div>
  );
}

function Rides({ ...on }: On) {
  const { me, store, show, drawn } = on;
  const [past, setPast] = useState(false);
  const mine = EVENTS.map((e) => ({ e, plan: planOf(store, me, e.id) })).filter((x) => x.plan);
  const [next, ...rest] = mine;
  const before =
    me === "ava"
      ? ["Homecoming Game", "Haunted Hallways"]
      : ["Model UN Conference", "Homecoming Game"];
  return (
    <div className="rp-pad rp-tab">
      <Big>My rides</Big>
      {next && (
        <button
          type="button"
          className="rp-coming"
          onClick={(x) => show(next.e.id, x.currentTarget)}
        >
          <Art name={next.e.art} />
          <strong>{next.e.name}</strong>
          <span className="rp-when">{when(next.e)}</span>
          <Route plan={next.plan!} e={next.e} drawn={drawn} />
        </button>
      )}
      <div>
        {rest.map(({ e }) => (
          <Row key={e.id} e={e} {...on} />
        ))}
      </div>
      <div>
        <button
          type="button"
          className="rp-past"
          aria-expanded={past}
          onClick={() => setPast(!past)}
        >
          Past rides <ChevronDown size={18} strokeWidth={2.4} aria-hidden />
        </button>
        {past &&
          before.map((name, i) => (
            <p className="rp-was" key={name}>
              <b>{name}</b>
              <small>
                {me === "ava"
                  ? `Rode with ${["Marcus", "Hannah"][i]}`
                  : `Drove ${[2, 3][i]} people`}
              </small>
            </p>
          ))}
      </div>
    </div>
  );
}

function Inbox({
  me,
  store,
  show,
  asks,
  answer,
}: On & { asks: ReturnType<typeof waiting>; answer: (a: Ask, yes: boolean) => void }) {
  const list = useReorder<HTMLDivElement>(asks.map((a) => a.id).join());
  const answers = store.asks
    .filter((a) => a.from === PEOPLE[me].name && a.state !== "pending")
    .map((a) => ({ ...a, to: store.offers.find((o) => o.id === a.offer)! }))
    .reverse();
  return (
    <div className="rp-pad rp-tab" ref={list}>
      <Big>Inbox</Big>
      {asks.map((a) => (
        <Wants key={a.id} a={a} say={`Wants a seat to ${event(a.to.ev).name}`} answer={answer} />
      ))}
      {answers.length > 0 && (
        <div data-key="earlier">
          {asks.length > 0 && <Title>Earlier</Title>}
          {answers.map((a) => (
            <button
              key={a.id}
              type="button"
              className="rp-was"
              onClick={(x) => show(a.to.ev, x.currentTarget)}
            >
              <b>
                {first(a.to.who)}{" "}
                {a.state === "accepted" ? "saved you a seat" : "couldn't take you"}
              </b>
              <small>{event(a.to.ev).name}</small>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function Rewards({ has, take }: { has: number; take: (r: (typeof REWARDS)[number]) => void }) {
  return (
    <div className="rp-pad rp-tab">
      <div>
        <Big>Rewards</Big>
        <h5 className="rp-title rp-has" key={has}>
          {has} credits
        </h5>
        <p className="rp-3">Earn 10 for each person you drive.</p>
      </div>
      <ul className="rp-shop">
        {REWARDS.map((r) => {
          const [id, title, cost] = r;
          const can = has >= cost;
          return (
            <li key={id}>
              <button type="button" disabled={!can} onClick={() => take(r)}>
                <i style={{ backgroundImage: `url(${art(`r${id}`)})` }} aria-hidden />
                <b>{title}</b>
                <small>{can ? `Redeem for ${cost}` : `${cost} credits`}</small>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function Redeem({
  art: id,
  title,
  cost,
  has,
  spend,
  close,
}: {
  art: number;
  title: string;
  cost: number;
  has: number;
  spend: () => void;
  close: () => void;
}) {
  return (
    <>
      <div className="rp-prize">
        <i style={{ backgroundImage: `url(${art(`r${id}`)})` }} aria-hidden />
        <span>
          <Title>{title}</Title>
          <p className="rp-2">You'll have {has - cost} credits left.</p>
        </span>
      </div>
      <Slide
        label={`Slide to spend ${cost}`}
        done="It's yours"
        spoken={`Spend ${cost} credits on ${title}`}
        act={spend}
        after={close}
      />
    </>
  );
}

function Seats({
  e,
  close,
  drive,
}: {
  e: Event;
  close: () => void;
  drive: (seats: number, note: string) => void;
}) {
  const [n, setN] = useState(3);
  const [note, setNote] = useState("");
  return (
    <>
      <header className="rp-sheet-top">
        <Round label="Cancel" onClick={close}>
          <X size={20} strokeWidth={2.4} />
        </Round>
        <b>Drive to {e.name}</b>
      </header>
      <p className="rp-label">How many people can you take?</p>
      <div className="rp-count">
        {[1, 2, 3, 4, 5].map((x) => (
          <button key={x} type="button" aria-pressed={x === n} onClick={() => setN(x)}>
            {x}
          </button>
        ))}
      </div>
      <label className="rp-label">
        Where and when you're leaving
        <input
          value={note}
          onChange={(x) => setNote(x.target.value)}
          placeholder="Student lot, 6:15"
        />
      </label>
      <button type="button" className="rp-go" onClick={() => drive(n, note.trim())}>
        Offer {n} {n === 1 ? "seat" : "seats"}
      </button>
    </>
  );
}

function You({ me, say }: On & { say: (s: string) => void }) {
  const p = PEOPLE[me];
  return (
    <div className="rp-pad rp-tab">
      <div>
        <Big>{p.name}</Big>
        <span className="rp-when">{p.year} at Cedar Valley High School</span>
      </div>
      <dl className="rp-counts">
        <div>
          <dt>People you've driven</dt>
          <dd>{p.drove}</dd>
        </div>
        <div>
          <dt>Rides you've taken</dt>
          <dd>{p.rode}</dd>
        </div>
      </dl>
      <button
        type="button"
        className="rp-quiet rp-out"
        onClick={() => say("This is a working copy, so you stay signed in.")}
      >
        Sign out
      </button>
    </div>
  );
}
