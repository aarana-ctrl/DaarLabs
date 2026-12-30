/**
 * Photographs the working copies of the products (src/components/live), for where they can't run:
 *
 *   public/live/<slug>-l.webp, <slug>.webp, <slug>-s.webp   what stands there until one has loaded
 *   public/projects/<slug>.jpg                              its cover: link previews and small glimpses
 *
 * Run it after changing one, with the dev server up, then run make-pictures.py:
 *
 *   node scripts/make-stills.mjs [address] [slug ...]     every product if none is named
 *                                                         (needs playwright-core, Chrome, python3, Pillow)
 */
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";

const { chromium } = createRequire(process.env.PLAYWRIGHT_FROM ?? import.meta.url)(
  "playwright-core",
);
const base = process.argv[2] ?? "http://localhost:8080";
const named = process.argv.slice(3);
const slugs = named.length
  ? named
  : ["ridepool", "tabs", "taskflow", "liquid", "daarforce", "suits-ai"];
const tmp = mkdtempSync(join(tmpdir(), "stills-"));
mkdirSync("public/live", { recursive: true });
mkdirSync("public/projects", { recursive: true });

/** Only the product, on nothing. */
const ALONE = `
  html, body, .dl { background: none !important; }
  body *, .dl-poster, .dl-nav { visibility: hidden !important; }
  .lv-stage, .lv-stage * { visibility: visible !important; }
  *, *::before, *::after { animation: none !important; transition: none !important; }`;
const COVER = `
  .tb-set { --live-h: 612px; }
  .lv .lv-stage { height: 680px !important; padding: 34px 0; box-sizing: border-box; border-radius: 0; background: radial-gradient(90% 90% at 50% 100%, #234062, #0b111a 75%); }`;

const browser = await chromium.launch({
  channel: "chrome",
  headless: true,
  args: ["--enable-gpu", "--ignore-gpu-blocklist"],
});
const jobs = [];
async function shoot(slug, w, ratio, bleed, extra = "", first) {
  const c = await browser.newContext({
    viewport: { width: w, height: 1400 },
    deviceScaleFactor: ratio,
    reducedMotion: "reduce",
  });
  const p = await c.newPage();
  await p.goto(`${base}/projects/${slug}`, { waitUntil: "load" });
  const stage = p.locator(`[data-app="${slug}"] .lv-stage`);
  await stage.scrollIntoViewIfNeeded();
  await stage.locator(":scope > :not(picture)").first().waitFor({ timeout: 20000 });
  // TaskFlow's metal is a shader, and is there once it has been compiled
  if (slug === "taskflow") await p.locator(".tf-metal[data-on]").waitFor({ timeout: 30000 });
  await first?.(p);
  await p.addStyleTag({ content: ALONE + extra });
  await p.waitForTimeout(700);
  const b = await stage.boundingBox();
  const out = b.width * bleed;
  const file = join(tmp, `${slug}-${jobs.length}-${w}-${bleed}.png`);
  await p.screenshot({
    path: file,
    omitBackground: true,
    fullPage: true,
    clip: {
      x: b.x - out,
      y: b.y + (await p.evaluate(() => scrollY)) - out,
      width: b.width + 2 * out,
      height: b.height + 2 * out,
    },
  });
  await c.close();
  return file;
}
await Promise.all(
  slugs.map(async (s) => {
    const ask = async (p) => {
      if (s !== "suits-ai") return;
      await p.getByRole("button", { name: "Ask" }).first().click();
      await p.waitForTimeout(1500);
    };
    jobs.push([await shoot(s, 1440, 1.6, 0.08), `public/live/${s}-l.webp`]);
    jobs.push([await shoot(s, 932, 2, 0.08), `public/live/${s}.webp`]);
    jobs.push([await shoot(s, 390, 2.8, 0.08), `public/live/${s}-s.webp`]);
    jobs.push([await shoot(s, 1440, 2400 / 1342, 0, COVER, ask), `public/projects/${s}.jpg`]);
  }),
);
await browser.close();
execFileSync("python3", [
  "-c",
  `import json,sys
from PIL import Image
for a,b in json.loads(sys.argv[1]):
    im=Image.open(a)
    if b.endswith("jpg"): im.convert("RGB").resize((2400,1200),Image.LANCZOS).save(b,quality=88)
    else: im.save(b,quality=74,method=6)
    print(b,im.size)`,
  JSON.stringify(jobs),
]);
rmSync(tmp, { recursive: true });
