import * as THREE from "three";

/* The products' pictures, drawn once for any scene that shows them on a surface. */

export const TEX_W = 1600;
/** As wide as the pictures themselves, so none of a screen is cut away. */
export const TEX_H = 800;

/** One product's picture, as a texture. */
export async function drawCard(src: string) {
  const img = new Image();
  img.decoding = "async";
  img.src = src;
  await img.decode();
  const canvas = document.createElement("canvas");
  canvas.width = TEX_W;
  canvas.height = TEX_H;
  const s = Math.max(TEX_W / img.width, TEX_H / img.height);
  const w = img.width * s;
  canvas.getContext("2d")!.drawImage(img, (TEX_W - w) / 2, 0, w, img.height * s);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return { tex, canvas };
}
