/*
 * TaskFlow's own way of reading a task: the day and the time are found in what was typed and taken
 * out of it, the course with them, and what is left is the title.
 */

export const DAYS = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
] as const;
const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];

export function parseTask(raw: string): {
  title: string;
  course?: string;
  due: Date | null;
  time?: string;
} {
  let title = raw.trim();
  let time: string | undefined;
  let course: string | undefined;
  let due: Date | null = null;
  const now = new Date();
  now.setHours(0, 0, 0, 0);
  const inDays = (n: number) => {
    const d = new Date(now);
    d.setDate(d.getDate() + n);
    return d;
  };
  /** Try to read something out of the title; what was read is taken out. */
  const take = (rx: RegExp, read: (m: RegExpMatchArray) => void) => {
    const m = title.match(rx);
    if (!m) return false;
    read(m);
    title = title.replace(m[0], " ");
    return true;
  };

  take(/(?:\bat\s+)?\b(\d{1,2})(?::(\d{2}))?\s*(am|pm)\b/i, (m) => {
    const h = (Number(m[1]) % 12) + (m[3]!.toLowerCase() === "pm" ? 12 : 0);
    time = `${String(h).padStart(2, "0")}:${m[2] ?? "00"}`;
  });
  // "at 5" is this afternoon, "at 9" this morning
  if (!time)
    take(/\bat\s+(\d{1,2})(?::(\d{2}))?(?!\d)/i, (m) => {
      const n = Number(m[1]);
      time = `${String(n < 8 ? n + 12 : n).padStart(2, "0")}:${m[2] ?? "00"}`;
    });
  take(/\b(?!(?:room|page|pages|due|at|in|on|by|read|unit)\b)([a-z]{2,5})\s?(\d{3})\b/i, (m) => {
    course = `${m[1]!.toUpperCase()} ${m[2]}`;
  });
  void (
    take(/\b(?:by\s+|on\s+)?tomorrow\b/i, () => (due = inDays(1))) ||
    take(/\b(?:by\s+)?(?:today|tonight)\b/i, () => (due = inDays(0))) ||
    take(/\b(?:by\s+|on\s+|next\s+|every\s+)?(sun|mon|tues|wednes|thurs|fri|satur)day\b/i, (m) => {
      const i = DAYS.findIndex((d) => d.toLowerCase().startsWith(m[1]!.toLowerCase()));
      due = inDays((i - now.getDay() + 7) % 7 || 7);
    }) ||
    take(/\bin\s+(\d+)\s+(day|week)s?\b/i, (m) => {
      due = inDays(Number(m[1]) * (/week/i.test(m[2]!) ? 7 : 1));
    }) ||
    take(/\b(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?\b/, (m) => {
      const y = m[3] ? Number(m[3]) % 100 : now.getFullYear() % 100;
      due = new Date(2000 + y, Number(m[1]) - 1, Number(m[2]));
    }) ||
    take(new RegExp(`\\b(${MONTHS.join("|")})[a-z]*\\s+(\\d{1,2})\\b`, "i"), (m) => {
      const at = MONTHS.indexOf(m[1]!.toLowerCase());
      due = new Date(now.getFullYear(), at, Number(m[2]));
      if (due < now) due.setFullYear(due.getFullYear() + 1);
    })
  );
  title =
    title
      .replace(/\s+/g, " ")
      .trim()
      .replace(/\s+(due|by|on)$/i, "")
      .replace(/[\s,;:.]+$/, "")
      .trim() || raw.trim();
  title = title[0]!.toUpperCase() + title.slice(1);
  if (time && !due) due = inDays(0);
  return { title, course, due, time };
}
