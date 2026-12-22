import { projects, type Project } from "@/lib/projects-data";

/** Products with a deployment people can open. Counted, never written down, so copy can't drift. */
export const liveProjects = projects.filter((p) => p.liveUrl);

/** Where a product runs, in words: "iOS and the web", "the web". */
export const platformOf = (p: Project) => {
  const t = p.tag.split("/")[0]!.trim();
  if (t.startsWith("iOS & Web")) return "iOS and the web";
  if (t.startsWith("iOS")) return "iOS";
  return "the web";
};

/** "Live on the web", "In development". */
export const stateOf = (p: Project) => (p.liveUrl ? `Live on ${platformOf(p)}` : p.note);

/** A product's name is one object across pages: it moves from the list into its case study. */
export const vtName = (p: Project) => `name-${p.slug}`;

const WORDS = ["no", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"];
export const word = (n: number) => WORDS[n] ?? String(n);
export const Word = (n: number) => word(n).charAt(0).toUpperCase() + word(n).slice(1);
