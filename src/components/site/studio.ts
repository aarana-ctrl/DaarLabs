import type { WorkCard } from "@/components/three/cards";
import { projects, type Project } from "@/lib/projects-data";
import { pictureAt } from "./Pic";
import { liveProjects, platformOf, word, Word } from "./project";

/* Everything said about the studio is counted from the data, so the words can't drift from it. */

export const PLATFORMS = [...new Set(projects.flatMap((p) => platformOf(p).split(" and ")))].sort(
  (a, b) => Number(b === "iOS") - Number(a === "iOS"),
);

/** "The studio of Aaditya Rana. Six products across iOS and the web, three of them live." */
export const LEDE = `The studio of Aaditya Rana. ${Word(projects.length)} products across ${PLATFORMS.join(" and ")}, ${word(liveProjects.length)} of them live.`;

export const DESCRIPTION = `DaarLabs is the studio of Aaditya Rana: ${word(projects.length)} products across ${PLATFORMS.join(" and ")}, ${word(liveProjects.length)} of them live.`;

export const FACTS = [
  { label: "Products", n: projects.length },
  { label: "Live", n: liveProjects.length },
  { label: "Open source", n: projects.filter((p) => p.note === "Open source").length },
].filter((f) => f.n > 0);

/** What a scene draws on a product's surface. */
export const cardOf = (p: Project): WorkCard => {
  if (p.cover) return { kind: "shot", image: pictureAt(p.cover, 1600) };
  if (p.coverPhones) return { kind: "phones", images: p.coverPhones.map((x) => pictureAt(x, 600)) };
  return { kind: "type", title: p.name, line: p.line };
};
