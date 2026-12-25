import {
  AlignLeft,
  Bell,
  Calendar,
  Car,
  ChevronLeft,
  ChevronRight,
  CircleUserRound,
  House,
  Laptop,
  MapPin,
  Music,
  Star,
  User,
  Utensils,
  type LucideIcon,
} from "lucide-react";
import { useState, type ReactNode } from "react";
import { Device } from "./Device";
import "./ridepool.css";

type Who = "rana" | "sarah";
type Tab = "Home" | "Rides" | "Inbox" | "Profile";
type Ask = "none" | "sent" | "yes" | "no";
type Store = { ask: Record<number, Ask>; credits: Record<Who, number>; got: string[] };

type Event = {
  name: string;
  date: string;
  place: string;
  host: string;
  about: string;
  tags: string[];
  icon: LucideIcon;
  tint: string;
  /** Seats Sarah has free, of four; none if nobody is driving there yet. */
  seats?: number;
};
const EVENTS: Event[] = [
  {
    name: "Homecoming",
    date: "Fri, 7:00 PM",
    place: "School Gym",
    host: "Student Council",
    about: "Dinner, the game on the big screen, and dancing after.",
    tags: ["Dance", "Social"],
    icon: Music,
    tint: "#b9694a",
    seats: 3,
  },
  {
    name: "ISA × MSA Eid Celebration",
    date: "Sat, 6:00 PM",
    place: "Student Center",
    host: "Aditya Kumar",
    about: "Food from both clubs, henna and music. Everyone is welcome.",
    tags: ["Food", "Cultural"],
    icon: Utensils,
    tint: "#4f7fba",
    seats: 2,
  },
  {
    name: "ISA Garba Night",
    date: "Thu, 8:00 PM",
    place: "Main Auditorium",
    host: "Aditya Kumar",
    about: "The annual Garba night: traditional dance, food and good company.",
    tags: ["Dance", "Cultural"],
    icon: Music,
    tint: "#7663bd",
    seats: 1,
  },
  {
    name: "RHS Cybersecurity Club",
    date: "Fri, 3:30 PM",
    place: "CS Lab 204",
    host: "Marcus Johnson",
    about: "Friday meeting: ethical hacking, and a CTF challenge to try.",
    tags: ["Tech", "Club"],
    icon: Laptop,
    tint: "#3f8f6c",
  },
];
const SHOP: [string, number, string][] = [
  ["Sticker Pack", 30, "⭐️"],
  ["Phone Stand", 50, "📱"],
  ["Water Bottle", 75, "🫙"],
  ["School Hoodie", 150, "👕"],
];
const TABS: [Tab, LucideIcon][] = [
  ["Home", House],
  ["Rides", Car],
  ["Inbox", Bell],
  ["Profile", User],
];

/** Two people's phones on one school's events: what one asks for turns up on the other. */
export default function RidePool() {
  const [store, setStore] = useState<Store>({ ask: {}, credits: { rana: 40, sarah: 60 }, got: [] });
  const [side, setSide] = useState<Who>("rana");
  return (
    <div className="rp-set" data-side={side}>
      <div className="rp-pick" role="group" aria-label="Whose phone">
        <button type="button" aria-pressed={side === "rana"} onClick={() => setSide("rana")}>
          Rana needs a ride
        </button>
        <button type="button" aria-pressed={side === "sarah"} onClick={() => setSide("sarah")}>
          Sarah is driving
          {Object.values(store.ask).includes("sent") && <i aria-label="New request" />}
        </button>
      </div>
      <div className="rp-two">
        <Phone who="rana" store={store} set={setStore} />
        <Phone who="sarah" store={store} set={setStore} />
      </div>
    </div>
  );
}

function Phone({
  who,
  store,
  set,
}: {
  who: Who;
  store: Store;
  set: (f: (s: Store) => Store) => void;
}) {
  const [tab, setTab] = useState<Tab>("Home");
  const [at, setAt] = useState<number | null>(null);
  const mine = who === "rana";
  const asked = Object.entries(store.ask).filter(([, v]) => v !== "none") as [string, Ask][];
  const fresh = mine
    ? asked.filter(([, v]) => v === "yes" || v === "no").length
    : asked.filter(([, v]) => v === "sent").length;
  const reply = (i: number, v: Ask) =>
    set((s) => ({
      ...s,
      ask: { ...s.ask, [i]: v },
      credits: v === "yes" ? { rana: s.credits.rana + 5, sarah: s.credits.sarah + 20 } : s.credits,
    }));
  const ev = at === null ? null : EVENTS[at]!;
  const left = (i: number) => EVENTS[i]!.seats! - (store.ask[i] === "yes" ? 1 : 0);

  let page: ReactNode;
  if (tab === "Home" && ev && at !== null) {
    const state = store.ask[at] ?? "none";
    page = (
      <>
        <button
          type="button"
          className="rp-back"
          aria-label="Back to events"
          onClick={() => setAt(null)}
        >
          <ChevronLeft aria-hidden />
        </button>
        <div className="rp-title" style={{ borderColor: ev.tint }}>
          <h4>{ev.name}</h4>
          <p>{ev.tags.join(", ")}</p>
        </div>
        <ul className="rp-card rp-facts">
          {(
            [
              [Calendar, ev.date],
              [MapPin, ev.place],
              [CircleUserRound, `Hosted by ${ev.host}`],
              [AlignLeft, ev.about],
            ] as const
          ).map(([Icon, say]) => (
            <li key={say}>
              <Icon aria-hidden /> {say}
            </li>
          ))}
        </ul>
        <h5>{mine ? "Available Rides" : "Your car"}</h5>
        {ev.seats ? (
          <div className="rp-card rp-ride">
            <p>
              <i style={{ background: "#3f8f6c" }}>SC</i>
              <span>
                <b>{mine ? "Sarah Chen" : "You’re driving"}</b>
                {left(at)} of 4 seats available
              </span>
            </p>
            <div className="rp-seats" aria-hidden>
              <i style={{ transform: `scaleX(${(4 - left(at)) / 4})` }} />
            </div>
            {mine ? (
              <button
                type="button"
                className="rp-go"
                disabled={state !== "none"}
                onClick={() => set((s) => ({ ...s, ask: { ...s.ask, [at]: "sent" } }))}
              >
                {state === "none"
                  ? "Request a Ride"
                  : state === "sent"
                    ? "Waiting for Sarah"
                    : state === "yes"
                      ? "You have a seat"
                      : "Sarah’s car is full"}
              </button>
            ) : (
              <button type="button" className="rp-go" onClick={() => setTab("Inbox")}>
                {state === "sent" ? "Rana is asking for a seat" : "See requests"}
              </button>
            )}
          </div>
        ) : (
          <p className="rp-card rp-none">
            <b>No rides posted yet</b>
            Be the first to offer a ride.
          </p>
        )}
      </>
    );
  } else if (tab === "Home") {
    page = (
      <>
        <header className="rp-hi">
          <p>
            Good evening,
            <b>{mine ? "Rana" : "Sarah"}</b>
          </p>
          <i style={{ background: mine ? "#7663bd" : "#3f8f6c" }}>{mine ? "RA" : "SC"}</i>
        </header>
        <h5>Upcoming Events</h5>
        <ul className="rp-card rp-events">
          {EVENTS.map((e, i) => (
            <li key={e.name}>
              <button type="button" onClick={() => setAt(i)}>
                <i style={{ background: e.tint }}>
                  <e.icon aria-hidden />
                </i>
                <span>
                  <b>{e.name}</b>
                  {e.date}, {e.place}
                </span>
                <ChevronRight aria-hidden />
              </button>
            </li>
          ))}
        </ul>
      </>
    );
  } else if (tab === "Rides") {
    page = (
      <>
        <h4>My Rides</h4>
        <h5>{mine ? "My Requests" : "Driving To"}</h5>
        {mine && !asked.length && (
          <p className="rp-card rp-none">
            <b>No requests sent</b>
            Find an event and request a ride from a driver.
          </p>
        )}
        <ul className="rp-list">
          {(mine ? asked.map(([k]) => Number(k)) : [0, 1, 2]).map((i) => {
            const e = EVENTS[i]!;
            const v = store.ask[i];
            return (
              <li className="rp-card" key={e.name}>
                <i style={{ background: e.tint }}>
                  <Car aria-hidden />
                </i>
                <span>
                  <b>{e.name}</b>
                  {mine
                    ? v === "yes"
                      ? "Sarah is picking you up"
                      : v === "no"
                        ? "Not this time"
                        : "Waiting for Sarah"
                    : `${e.date}, ${4 - left(i)} of 4 seats taken`}
                </span>
              </li>
            );
          })}
        </ul>
      </>
    );
  } else if (tab === "Inbox") {
    page = (
      <>
        <h4>Inbox</h4>
        {!asked.length && (
          <p className="rp-card rp-none">
            <b>Nothing yet</b>
            {mine ? "Drivers’ answers turn up here." : "Requests for a seat turn up here."}
          </p>
        )}
        <ul className="rp-list" aria-live="polite">
          {asked.map(([k, v]) => {
            const i = Number(k);
            const e = EVENTS[i]!;
            return (
              <li className="rp-card rp-note" key={k}>
                <i style={{ background: mine ? "#3f8f6c" : "#7663bd" }}>{mine ? "SC" : "RA"}</i>
                <span>
                  <b>
                    {mine
                      ? v === "yes"
                        ? "Sarah accepted"
                        : v === "no"
                          ? "Sarah declined"
                          : "Request sent to Sarah"
                      : "Rana Ahmed"}
                  </b>
                  {!mine && v === "sent" ? `wants a seat to ${e.name}` : e.name}
                </span>
                {!mine && v === "sent" && (
                  <div>
                    <button type="button" className="rp-go" onClick={() => reply(i, "yes")}>
                      Accept
                    </button>
                    <button type="button" className="rp-go rp-soft" onClick={() => reply(i, "no")}>
                      Decline
                    </button>
                  </div>
                )}
                {!mine && v === "yes" && <em>+20</em>}
              </li>
            );
          })}
        </ul>
      </>
    );
  } else {
    page = (
      <>
        <h4>Rewards Shop</h4>
        <p className="rp-card rp-credits" role="status">
          <Star aria-hidden />
          <span>
            <b>{store.credits[who]} credits</b>
            Earn more by giving rides
          </span>
        </p>
        <ul className="rp-shop">
          {SHOP.map(([name, cost, icon]) => {
            const got = store.got.includes(who + name);
            const can = store.credits[who] >= cost;
            return (
              <li className="rp-card" key={name} data-can={can || got ? "" : undefined}>
                <span aria-hidden>{icon}</span>
                <b>{name}</b>
                {cost} credits
                <button
                  type="button"
                  className="rp-go"
                  disabled={!can || got}
                  onClick={() =>
                    set((s) => ({
                      ...s,
                      credits: { ...s.credits, [who]: s.credits[who] - cost },
                      got: [...s.got, who + name],
                    }))
                  }
                >
                  {got ? "Yours" : can ? "Redeem" : "Locked"}
                </button>
              </li>
            );
          })}
        </ul>
      </>
    );
  }

  return (
    <Device
      kind={mine ? "phone" : "phone-blue"}
      className={`rp-phone rp-${who}`}
      bar="light"
      role="group"
      aria-label={mine ? "Rana’s phone" : "Sarah’s phone"}
    >
      <div className="rp">
        <div className="rp-page" key={`${tab}${at}`}>
          {page}
        </div>
        <div className="rp-tabs" role="group" aria-label="Tabs">
          {TABS.map(([t, Icon]) => (
            <button
              key={t}
              type="button"
              aria-pressed={tab === t}
              onClick={() => {
                setTab(t);
                setAt(null);
              }}
            >
              <Icon aria-hidden />
              {t}
              {t === "Inbox" && fresh > 0 && tab !== "Inbox" && <i>{fresh}</i>}
            </button>
          ))}
        </div>
      </div>
    </Device>
  );
}
