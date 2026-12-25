// node shoot.mjs <fast|n samples> <px> names...
import { createRequire } from "module"; import http from "http"; import fs from "fs"; import path from "path";
const { chromium } = createRequire(process.env.PLAYWRIGHT_FROM ?? import.meta.url)("playwright-core");
const root = path.dirname(new URL(import.meta.url).pathname), [q, px, ...names] = process.argv.slice(2);
const T = { ".html": "text/html", ".js": "text/javascript" };
const srv = http.createServer((a, r) => { const f = path.join(root, decodeURI(a.url.split("?")[0])); if (!f.startsWith(root) || !fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { "content-type": T[path.extname(f)] ?? "text/plain" }); r.end(fs.readFileSync(f)); }).listen(0, "127.0.0.1");
const b = await chromium.launch({ channel: "chrome", headless: true, args: ["--use-angle=metal","--enable-gpu","--ignore-gpu-blocklist"] }); const p = await b.newPage();
p.on("console", m => ["error","warning"].includes(m.type()) && !/ReadPixels|GPU stall|favicon|404/.test(m.text()) && console.log(m.text().slice(0,400))); p.on("pageerror", e => console.log(e.message.slice(0,500)));
await p.goto(`http://127.0.0.1:${srv.address().port}/page.html`); await p.waitForFunction("window.ready", null, { timeout: 15000 });
fs.mkdirSync("out", { recursive: true });
for (const n of names) { const t = Date.now(), o = await p.evaluate(([n,px,s,f]) => shoot(n,px,s,f), [n, +px, +q||0, q === "fast"]);
  fs.writeFileSync(`out/${n}-c.png`, Buffer.from(o.color.split(",")[1], "base64")); fs.writeFileSync(`out/${n}-m.png`, Buffer.from(o.mask.split(",")[1], "base64")); fs.writeFileSync(`out/${n}.json`, JSON.stringify({ w: o.w, h: o.h, screen: o.screen })); console.log(n, o.w, o.h, JSON.stringify(o.screen), Date.now()-t, "ms"); }
await b.close(); srv.close();
