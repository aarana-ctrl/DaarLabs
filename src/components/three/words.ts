import * as THREE from "three";

/**
 * An element's words as the browser laid them out, letter by letter, on a plane in page pixels. With
 * a shade, light that passes behind them dies away before it reaches a letter, so none is filled in.
 */
export function createWords(el: HTMLElement, color: string, shade?: string) {
  const mat = new THREE.MeshBasicMaterial({
    transparent: true,
    depthTest: false,
    depthWrite: false,
    toneMapped: false,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mat);
  mesh.frustumCulled = false;
  const canvas = document.createElement("canvas");
  let off = { x: 0, y: 0, w: 1, h: 1 };
  let tex: THREE.CanvasTexture | null = null;
  // so that what draws it can be built before there is a picture of the words
  mat.map = new THREE.Texture();
  return {
    mesh,
    material: mat,
    /** Read the layout again: after a resize, or once the face has loaded. */
    draw(ratio: number, most = 4096) {
      const b = el.getBoundingClientRect();
      const st = getComputedStyle(el);
      const size = parseFloat(st.fontSize);
      const pad = size * 0.3;
      off = { x: -pad, y: -pad, w: b.width + pad * 2, h: b.height + pad * 2 };
      const k = Math.min(ratio, most / off.w, most / off.h);
      canvas.width = Math.max(2, Math.round(off.w * k));
      canvas.height = Math.max(2, Math.round(off.h * k));
      const c = canvas.getContext("2d")!;
      c.scale(k, k);
      c.font = `${st.fontWeight} ${size}px ${st.fontFamily}`;
      c.fillStyle = color;
      const letters: [string, number, number][] = [];
      const walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
      const range = document.createRange();
      for (let n = walk.nextNode(); n; n = walk.nextNode()) {
        // said, not shown
        if (n.parentElement!.closest(".dl-sr")) continue;
        const text = n.textContent ?? "";
        for (let i = 0; i < text.length; i++) {
          range.setStart(n, i);
          range.setEnd(n, i + 1);
          const r = range.getClientRects()[0];
          if (!r || !text[i]!.trim()) continue;
          const m = c.measureText(text[i]!);
          const asc = m.fontBoundingBoxAscent;
          const box = asc + m.fontBoundingBoxDescent;
          letters.push([
            text[i]!,
            // figures may be set in equal widths, which is not how they are drawn here
            r.left - b.left + pad + (/\d/.test(text[i]!) ? (r.width - m.width) / 2 : 0),
            r.top - b.top + pad + (r.height - box) / 2 + asc,
          ]);
        }
      }
      if (shade) {
        c.shadowColor = shade;
        c.shadowBlur = size * 0.13 * k;
        for (let n = 0; n < 2; n++) for (const l of letters) c.fillText(...l);
        c.shadowColor = "transparent";
      }
      for (const l of letters) c.fillText(...l);
      tex?.dispose();
      tex = new THREE.CanvasTexture(canvas);
      tex.colorSpace = THREE.NoColorSpace;
      tex.generateMipmaps = true;
      tex.minFilter = THREE.LinearMipmapLinearFilter;
      tex.anisotropy = 4;
      mat.map = tex;
      mat.needsUpdate = true;
      mesh.scale.set(off.w, off.h, 1);
    },
    /** Put it where the page has it, for a camera whose origin is the canvas's top left. */
    place(canvasBox: DOMRect) {
      const b = el.getBoundingClientRect();
      mesh.position.set(
        b.left - canvasBox.left + off.x + off.w / 2,
        -(b.top - canvasBox.top + off.y + off.h / 2),
        0,
      );
    },
    dispose() {
      tex?.dispose();
      mat.dispose();
      mesh.geometry.dispose();
    },
  };
}
