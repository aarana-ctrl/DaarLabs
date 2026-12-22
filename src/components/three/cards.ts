import * as THREE from "three";

/* The products' pictures, drawn once for any scene that shows them on a surface. */

export type WorkCard =
  | { kind: "shot"; image: string }
  | { kind: "phones"; images: string[] }
  | { kind: "type"; title: string; line: string };

export const TEX_W = 1600;
const CARD_H = 1000;
export const TEX_H = CARD_H;
/** As wide as the products' own screenshots, so none of a screen is cut away. */
export const WIDE_H = 800;

export const loadImage = (src: string) =>
  new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    img.decoding = "async";
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });

function wrap(c: CanvasRenderingContext2D, text: string, maxW: number) {
  const lines: string[] = [];
  let line = "";
  for (const w of text.split(" ")) {
    const next = line ? `${line} ${w}` : w;
    if (c.measureText(next).width > maxW && line) {
      lines.push(line);
      line = w;
    } else line = next;
  }
  if (line) lines.push(line);
  return lines;
}

export type CardInk = {
  ground: [string, string];
  deep: [string, string];
  title: string;
  text: string;
};

/** The storm's ink: night blues, the name in brass. */
export const STORM_INK: CardInk = {
  ground: ["#111d31", "#070c16"],
  deep: ["#16243a", "#0a1220"],
  title: "#e3b062",
  text: "#e8eef7",
};

/** One product's picture on a canvas: its screenshot, its phones on a ground, or its name set in type. */
export async function drawCard(
  card: WorkCard,
  font: string,
  ink: CardInk = STORM_INK,
  TEX_H = CARD_H,
) {
  const canvas = document.createElement("canvas");
  canvas.width = TEX_W;
  canvas.height = TEX_H;
  const c = canvas.getContext("2d")!;
  if (card.kind === "shot") {
    const img = await loadImage(card.image);
    const s = Math.max(TEX_W / img.width, TEX_H / img.height);
    const w = img.width * s;
    c.drawImage(img, (TEX_W - w) / 2, 0, w, img.height * s); // pinned to the top: the app's header shows
  } else if (card.kind === "phones") {
    const g = c.createLinearGradient(0, 0, 0, TEX_H);
    g.addColorStop(0, ink.deep[0]);
    g.addColorStop(1, ink.deep[1]);
    c.fillStyle = g;
    c.fillRect(0, 0, TEX_W, TEX_H);
    const imgs = await Promise.all(card.images.map(loadImage));
    const h = TEX_H * 0.84;
    const gap = 46;
    const ws = imgs.map((im) => (im.width / im.height) * h);
    let x = (TEX_W - ws.reduce((a, b) => a + b, 0) - gap * (imgs.length - 1)) / 2;
    imgs.forEach((im, i) => {
      const w = ws[i]!;
      const y = (TEX_H - h) / 2 + (i % 2 === 1 ? -22 : 22);
      c.save();
      c.shadowColor = "rgba(0,0,0,0.5)";
      c.shadowBlur = 40;
      c.shadowOffsetY = 18;
      c.beginPath();
      c.roundRect(x, y, w, h, 44);
      c.fillStyle = "#000";
      c.fill();
      c.restore();
      c.save();
      c.beginPath();
      c.roundRect(x, y, w, h, 44);
      c.clip();
      c.drawImage(im, x, y, w, h);
      c.restore();
      x += w + gap;
    });
  } else {
    const g = c.createLinearGradient(0, 0, TEX_W, TEX_H);
    g.addColorStop(0, ink.ground[0]);
    g.addColorStop(1, ink.ground[1]);
    c.fillStyle = g;
    c.fillRect(0, 0, TEX_W, TEX_H);
    c.fillStyle = ink.title;
    c.font = `800 150px ${font}`;
    c.fillText(card.title, 120, 300);
    c.fillStyle = ink.text;
    c.font = `500 64px ${font}`;
    wrap(c, card.line, TEX_W - 240).forEach((l, i) => c.fillText(l, 120, 470 + i * 86));
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return { tex, canvas };
}

/** The product's own colour, read off its picture: saturated pixels count most. */
export function tintOf(canvas: HTMLCanvasElement, kind: WorkCard["kind"]) {
  if (kind === "type") return "#34558a";
  const s = document.createElement("canvas");
  s.width = s.height = 16;
  const c = s.getContext("2d", { willReadFrequently: true })!;
  c.drawImage(canvas, 0, 0, 16, 16);
  const d = c.getImageData(0, 0, 16, 16).data;
  let r = 0;
  let g = 0;
  let b = 0;
  let w = 0;
  for (let i = 0; i < d.length; i += 4) {
    const R = d[i]!;
    const G = d[i + 1]!;
    const B = d[i + 2]!;
    const sat = (Math.max(R, G, B) - Math.min(R, G, B)) / 255;
    const k = 0.08 + sat * sat * 5;
    r += R * k;
    g += G * k;
    b += B * k;
    w += k;
  }
  const col = new THREE.Color().setRGB(r / w / 255, g / w / 255, b / w / 255, THREE.SRGBColorSpace);
  const hsl = { h: 0, s: 0, l: 0 };
  col.getHSL(hsl, THREE.SRGBColorSpace);
  col.setHSL(hsl.h, Math.min(0.8, hsl.s * 1.25 + 0.18), 0.46, THREE.SRGBColorSpace);
  return `#${col.getHexString(THREE.SRGBColorSpace)}`;
}
