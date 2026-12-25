import { projects } from "@/lib/projects-data";
import { liveProjects, platformOf, word, Word } from "./project";

/* Everything said about the studio is counted from the data, so the words can't drift from it. */

export const PLATFORMS = [...new Set(projects.flatMap((p) => platformOf(p).split(" and ")))].sort(
  (a, b) => Number(b === "iOS") - Number(a === "iOS"),
);

/** "Aaditya Rana builds apps for iOS and the web." The home page says no more than this. */
export const LEDE = `Aaditya Rana builds apps for ${PLATFORMS.join(" and ")}.`;

export const DESCRIPTION = `DaarLabs is the studio of Aaditya Rana: ${word(projects.length)} products across ${PLATFORMS.join(" and ")}, ${word(liveProjects.length)} of them live.`;
