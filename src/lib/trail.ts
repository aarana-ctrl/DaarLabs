import { projects, type Project } from "./projects-data";

/*
 * The products as one route. They stand in an order where every one shares its main tools with the
 * next, so what was learnt on one can be followed into another. Which tools those are is read from
 * each product's own stack, never written down here.
 */

const TOOLS: { name: string; is: RegExp }[] = [
  { name: "Swift", is: /^swift/i },
  { name: "Firebase", is: /^(firebase|firestore|cloud firestore)/i },
  { name: "React", is: /^react/i },
  { name: "Node.js", is: /^node/i },
  { name: "Postgres", is: /^(postgres|pgvector)/i },
  { name: "AI", is: /^(claude api|rag$)/i },
];

const ORDER = ["ridepool", "tabs", "taskflow", "liquid", "daarforce", "suits-ai"];
const place = (p: Project) => {
  const i = ORDER.indexOf(p.slug);
  return i < 0 ? ORDER.length : i;
};

/** Every product, in the order the route passes it. */
export const trail = [...projects].sort((a, b) => place(a) - place(b));

const has = (p: Project, t: (typeof TOOLS)[number]) => p.stack.some((s) => t.is.test(s));

/** Each tool that carries over from one product to another, and the stops it is used at. */
export const tools = TOOLS.map((t) => ({
  name: t.name,
  stops: trail.flatMap((p, i) => (has(p, t) ? [i] : [])),
})).filter((t) => t.stops.length > 1);

/** The tools a stop shares with the one after it. */
export const legs = trail
  .slice(1)
  .map((_, i) =>
    tools.filter((t) => t.stops.includes(i) && t.stops.includes(i + 1)).map((t) => t.name),
  );

/** "Tabs, TaskFlow and Liquid" */
export const listed = (names: string[]) =>
  names.length < 2 ? (names[0] ?? "") : `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`;
