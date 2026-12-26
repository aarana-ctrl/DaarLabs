/**
 * Photographs the two laptops the products stand on (scripts/laptop-scene.js is the model of them):
 *
 *   public/live/laptop-silver.webp, laptop-black.webp
 *
 * and says where on each the screen is, for src/styles/live.css.
 *
 *   node scripts/make-laptops.mjs [shots]     (needs playwright-core, Chrome, python3 and Pillow)
 */
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { build } from "esbuild";

const { chromium } = createRequire(process.env.PLAYWRIGHT_FROM ?? import.meta.url)(
  "playwright-core",
);
const shots = Number(process.argv[2] ?? 700);
const tmp = mkdtempSync(join(tmpdir(), "laptops-"));
const { outputFiles } = await build({
  entryPoints: ["scripts/laptop-scene.js"],
  bundle: true,
  write: false,
  format: "iife",
  globalName: "laptop",
});
const browser = await chromium.launch({
  channel: "chrome",
  headless: true,
  args: ["--use-angle=metal", "--enable-gpu", "--ignore-gpu-blocklist"],
});
await Promise.all(
  ["silver", "black"].map(async (finish) => {
    const p = await browser.newPage();
    p.on("console", (m) => m.type() === "error" && console.log(finish, m.text()));
    await p.setContent("<!doctype html>");
    await p.addScriptTag({ content: outputFiles[0].text });
    const { png, ...where } = await p.evaluate((o) => laptop.shoot(o), {
      finish,
      width: 2400,
      shots,
    });
    const raw = join(tmp, `${finish}.png`);
    writeFileSync(raw, Buffer.from(png.split(",")[1], "base64"));
    execFileSync("python3", [
      "-c",
      "import sys; from PIL import Image; Image.open(sys.argv[1]).save(sys.argv[2], quality=86, alpha_quality=90, method=6)",
      raw,
      `public/live/laptop-${finish}.webp`,
    ]);
    console.log(finish, JSON.stringify(where));
  }),
);
await browser.close();
rmSync(tmp, { recursive: true });
