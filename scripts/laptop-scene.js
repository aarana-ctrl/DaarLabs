/* A 14 inch laptop, in millimetres, lit by a studio: what make-laptops.mjs photographs. */
import * as THREE from "three";

const W = 312.6;
const DEEP = 221.2;
const LID = 214;
const THICK = 10.4;
const OPEN = (6.5 * Math.PI) / 180; // past upright
const FAR = 2500;
const EYE = 128;
const EDGE = 4.6; // black round the picture
const FOOT = 7.4; // and under it

const round = (w, h, r, cx = 0, cy = 0, P = THREE.Shape) => {
  const s = new P();
  const [x, y] = [cx - w / 2, cy - h / 2];
  s.moveTo(x + r, y);
  s.lineTo(x + w - r, y);
  s.absarc(x + w - r, y + r, r, -Math.PI / 2, 0);
  s.lineTo(x + w, y + h - r);
  s.absarc(x + w - r, y + h - r, r, 0, Math.PI / 2);
  s.lineTo(x + r, y + h);
  s.absarc(x + r, y + h - r, r, Math.PI / 2, Math.PI);
  s.lineTo(x, y + r);
  s.absarc(x + r, y + r, r, Math.PI, Math.PI * 1.5);
  return s;
};
/** The lid: round at the top, close to square where it meets the hinge. */
const leaf = (w, h, r, q, y0) => {
  const s = new THREE.Shape();
  const x = -w / 2;
  s.moveTo(x + q, y0);
  s.lineTo(x + w - q, y0);
  s.absarc(x + w - q, y0 + q, q, -Math.PI / 2, 0);
  s.lineTo(x + w, y0 + h - r);
  s.absarc(x + w - r, y0 + h - r, r, 0, Math.PI / 2);
  s.lineTo(x + r, y0 + h);
  s.absarc(x + r, y0 + h - r, r, Math.PI / 2, Math.PI);
  s.lineTo(x, y0 + q);
  s.absarc(x + q, y0 + q, q, Math.PI, Math.PI * 1.5);
  return s;
};
const slab = (shape, depth, bevel, mat, seg = 5) =>
  new THREE.Mesh(
    new THREE.ExtrudeGeometry(shape, {
      depth: depth - 2 * bevel,
      bevelEnabled: bevel > 0,
      bevelSize: bevel,
      bevelOffset: -bevel,
      bevelThickness: bevel,
      bevelSegments: seg,
      curveSegments: 24,
    }).translate(0, 0, bevel),
    mat,
  );

const ROWS = [
  Array(14).fill(1),
  [...Array(13).fill(1), 1.5],
  [1.5, ...Array(13).fill(1)],
  [1.8, ...Array(11).fill(1), 1.8],
  [2.35, ...Array(10).fill(1), 2.35],
  [1, 1, 1, 1.25, 5.2, 1.25, 1, 1, 1, 1],
];
const NAMES = [
  ["esc", "F1", "F2", "F3", "F4", "F5", "F6", "F7", "F8", "F9", "F10", "F11", "F12", ""],
  [..."`1234567890-=", "delete"],
  ["tab", ..."QWERTYUIOP[]\\"],
  ["caps", ..."ASDFGHJKL;'", "return"],
  ["shift", ..."ZXCVBNM,./", "shift"],
  ["fn", "⌃", "⌥", "⌘", "", "⌘", "⌥", "‹", "ˇ", "›"],
];

export async function shoot({ finish, width, shots, seed = 1 }) {
  const dark = finish === "black";
  const metal = new THREE.MeshStandardMaterial({
    color: dark ? 0x4b4d53 : 0xe9eaed,
    metalness: 0.3,
    roughness: 0.42,
  });
  const well = new THREE.MeshStandardMaterial({ color: 0x08080a, roughness: 0.75 });
  const key = new THREE.MeshStandardMaterial({ color: 0x101114, roughness: 0.52 });
  const glass = new THREE.MeshStandardMaterial({ color: 0x030304, roughness: 0.25 });
  const pad = new THREE.MeshStandardMaterial({
    color: dark ? 0x54565a : 0xf1f2f4,
    metalness: 0.2,
    roughness: 0.38,
  });
  const scene = new THREE.Scene();

  // the lid: the plane of the picture is the plane of the paper
  const lid = new THREE.Group();
  const shell = slab(leaf(W, LID, 11, 2.4, 0), 4, 0.7, metal);
  shell.position.z = -4;
  const face = slab(leaf(W - 1.7, LID - 1.7, 10.2, 1.8, 0.85), 0.5, 0.1, glass);
  face.position.z = -0.12;
  lid.add(shell, face);
  lid.position.y = 0.3;
  scene.add(lid);

  // the half with the keys, laid out flat (x across, y away from you) and then swung down
  const base = new THREE.Group();
  const kw = 273;
  const kh = 108;
  const ky = DEEP / 2 - 15 - kh / 2; // from the middle
  const pw = 129;
  const ph = 80;
  const py = -DEEP / 2 + 6.5 + ph / 2;
  const TOP = 1.5;
  const cut = (s0) => {
    // the outline again, with a scoop out of the edge nearest you
    const s = new THREE.Shape();
    const pts = s0.getPoints(24);
    const y = -DEEP / 2;
    const out = [];
    pts.forEach((p, i) => {
      out.push(p);
      if (i === 0)
        for (const [a, b] of [
          [-23, 0],
          [-20.5, 1.1],
          [-17, 2.1],
          [17, 2.1],
          [20.5, 1.1],
          [23, 0],
        ])
          out.push(new THREE.Vector2(a, y + b));
    });
    return s.setFromPoints(out);
  };
  const top = cut(round(W, DEEP, 11.5));
  top.holes.push(round(kw, kh, 3.4, 0, ky, THREE.Path), round(pw, ph, 4.6, 0, py, THREE.Path));
  // where a thumb opens it
  const body = slab(round(W, DEEP, 11.5), THICK - 2.4, 3, metal, 8);
  body.position.z = -THICK;
  // its upper bevel would show as a seam: the plate takes over below it
  const plate = slab(top, 5.6, 0.45, metal, 3);
  plate.position.z = -5.6;
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(kw + 2, kh + 2), well);
  floor.position.set(0, ky, -TOP + 0.45);
  const touch = slab(round(pw - 0.7, ph - 0.7, 4.3, 0, py), 1.1, 0.12, pad, 2);
  touch.position.z = -1.22;
  const gap = new THREE.Mesh(new THREE.PlaneGeometry(pw + 2, ph + 2), well);
  gap.position.set(0, py, -TOP + 0.43);
  base.add(body, plate, floor, touch, gap);
  // in the scoop it is darker
  const thumb = slab(round(40, 3, 1, 0, -DEEP / 2 + 1.7), 4.6, 0, well, 1);
  thumb.material = new THREE.MeshStandardMaterial({
    color: dark ? 0x1b1c1f : 0x8f9196,
    roughness: 0.6,
  });
  thumb.position.z = -5.5;
  base.add(thumb);

  // keys, and what is printed on them
  const print = document.createElement("canvas");
  print.width = 4096;
  print.height = Math.round((4096 * kh) / kw);
  const c = print.getContext("2d");
  const s = print.width / kw;
  c.fillStyle = "rgb(235 238 242)";
  c.textAlign = "center";
  c.textBaseline = "middle";
  const kx0 = -kw / 2 + 1.1;
  const tall = (kh - 2.2) / 6;
  ROWS.forEach((row, r) => {
    const one = (kw - 2.2) / row.reduce((a, b) => a + b, 0);
    let x = kx0;
    row.forEach((k, i) => {
      const w = k * one;
      const cy = ky + kh / 2 - 1.1 - tall * (r + 0.5);
      const m = slab(round(w - 2.3, tall - 2.3, 1.9, x + w / 2, cy), 1.25, 0.28, key, 2);
      m.position.z = -TOP + 0.5;
      base.add(m);
      const t = NAMES[r][i];
      c.font = `500 ${(t.length > 1 ? 3 : 5.2) * s}px system-ui`;
      c.fillText(t, (x + w / 2 + kw / 2) * s, (ky + kh / 2 - cy) * s);
      x += w;
    });
  });
  const ink = new THREE.CanvasTexture(print);
  ink.colorSpace = THREE.SRGBColorSpace;
  ink.anisotropy = 16;
  const letters = new THREE.Mesh(
    new THREE.PlaneGeometry(kw, kh),
    new THREE.MeshBasicMaterial({ map: ink, transparent: true, opacity: 0.75 }),
  );
  letters.position.set(0, ky, 0.27);
  letters.userData.flat = true;
  base.add(letters);

  // the sound comes out either side of the keys
  const holes = document.createElement("canvas");
  holes.width = 256;
  holes.height = 2048;
  const hc = holes.getContext("2d");
  hc.fillStyle = "#050506";
  for (let y = 0; y < 84; y++)
    for (let x = 0; x < 10; x++) {
      hc.beginPath();
      hc.arc(14 + x * 25.3 + (y % 2) * 0, 12 + y * 24.4, 6.6, 0, 7);
      hc.fill();
    }
  const dots = new THREE.CanvasTexture(holes);
  dots.anisotropy = 16;
  for (const side of [-1, 1]) {
    const g = new THREE.Mesh(
      new THREE.PlaneGeometry(12.4, kh - 3),
      new THREE.MeshBasicMaterial({ map: dots, transparent: true, opacity: 0.8 }),
    );
    g.position.set((side * (kw / 2 + W / 2)) / 2, ky, 0.03);
    g.userData.flat = true;
    base.add(g);
  }
  // away from you is towards the hinge
  base.position.y = -DEEP / 2;
  const swing = new THREE.Group().add(base);
  swing.rotation.x = -(Math.PI / 2 - OPEN);
  scene.add(swing);
  // the hinge
  const hinge = new THREE.Mesh(
    new THREE.CylinderGeometry(3.4, 3.4, W - 9, 32).rotateZ(Math.PI / 2),
    new THREE.MeshStandardMaterial({ color: 0x0a0a0c, roughness: 0.5 }),
  );
  hinge.position.set(0, -1.4, -2.2);
  scene.add(hinge);
  scene.traverse((o) => {
    if (o.isMesh && !o.userData.flat) o.castShadow = o.receiveShadow = true;
  });

  // what the paper covers: the front edge is the widest thing in it
  scene.updateMatrixWorld(true);
  const see = (x, y, z) => {
    const k = FAR / (FAR - z);
    return [x * k, EYE + (y - EYE) * k];
  };
  let [l, r, b, t] = [1e9, -1e9, 1e9, -1e9];
  const v = new THREE.Vector3();
  scene.traverse((o) => {
    const p = o.geometry?.attributes.position;
    if (!p) return;
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld);
      const [x, y] = see(v.x, v.y, v.z);
      [l, r, b, t] = [Math.min(l, x), Math.max(r, x), Math.min(b, y), Math.max(t, y)];
    }
  });
  const m = 0.6;
  [l, r, b, t] = [l - m, r + m, b - m, t + m];
  const height = Math.round((width * (t - b)) / (r - l));
  const camera = new THREE.Camera();
  const near = 1500;
  const n = near / FAR;

  const renderer = new THREE.WebGLRenderer({
    antialias: false,
    alpha: true,
    preserveDrawingBuffer: true,
  });
  renderer.setPixelRatio(1);
  renderer.setSize(width, height);
  renderer.setClearColor(0, 0);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
  const one = new THREE.WebGLRenderTarget(width, height, { type: THREE.HalfFloatType, samples: 4 });
  const sum = new THREE.WebGLRenderTarget(width, height, {
    type: THREE.FloatType,
    depthBuffer: false,
  });
  const quad = new THREE.Mesh(
    new THREE.PlaneGeometry(2, 2),
    new THREE.ShaderMaterial({
      uniforms: { t: { value: one.texture }, k: { value: 1 / shots }, end: { value: 0 } },
      vertexShader: "varying vec2 u; void main(){u=uv; gl_Position=vec4(position.xy,0.,1.);}",
      fragmentShader: `varying vec2 u; uniform sampler2D t; uniform float k, end;
        vec3 film(vec3 x){ return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.); }
        void main(){ vec4 c=texture2D(t,u);
          if(end<.5) { gl_FragColor=c*k; return; }
          vec3 a=pow(film(c.rgb/max(c.a,1e-4)*.92),vec3(1./2.2)); gl_FragColor=vec4(a*c.a,c.a); }`,
      blending: THREE.CustomBlending,
      blendSrc: THREE.OneFactor,
      blendDst: THREE.OneFactor,
      depthTest: false,
      depthWrite: false,
    }),
  );
  quad.frustumCulled = false;
  const flat = new THREE.Scene().add(quad);

  const sun = new THREE.DirectionalLight(0xffffff, 1);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, {
    left: -260,
    right: 260,
    top: 260,
    bottom: -260,
    near: 1,
    far: 1600,
  });
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 0.12;
  sun.target.position.set(0, 60, 80);
  scene.add(sun, sun.target, new THREE.AmbientLight(0xffffff, 0.3));
  /** The studio: a broad soft light overhead, one to the left, a weaker one to the right, a dim room. */
  const room = (d) => {
    const box = (x, y, z, size, power) => {
      const q = Math.acos(Math.min(1, d.x * x + d.y * y + d.z * z));
      return power * (1 - THREE.MathUtils.smoothstep(q, size * 0.55, size));
    };
    return (
      0.35 +
      box(0, 0.94, 0.33, 0.75, 3.4) +
      box(-0.8, 0.45, 0.4, 0.5, 2.4) +
      box(0.86, 0.3, 0.41, 0.4, 1.3)
    );
  };
  const frac = (x) => x - Math.floor(x);
  const dir = new THREE.Vector3();
  renderer.setRenderTarget(sum);
  renderer.clear();
  for (let i = 0; i < shots; i++) {
    const [a, z] = [frac(i * 0.7548776662 + seed * 0.13), frac(i * 0.5698402909)];
    const y = -0.15 + 1.15 * z;
    const q = Math.sqrt(Math.max(0, 1 - y * y));
    dir.set(q * Math.cos(a * 2 * Math.PI), y, q * Math.sin(a * 2 * Math.PI));
    if (dir.z < -0.2) dir.z *= -1;
    sun.position.copy(sun.target.position).addScaledVector(dir, 800);
    sun.intensity = room(dir) * 1.75;
    const jx = (frac(i * 0.618034) - 0.5) * ((r - l) / width);
    const jy = (frac(i * 0.414214) - 0.5) * ((t - b) / height);
    camera.projectionMatrix.makePerspective(
      (l + jx) * n,
      (r + jx) * n,
      (t - EYE + jy) * n,
      (b - EYE + jy) * n,
      near,
      FAR + 400,
    );
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
    camera.position.set(0, EYE, FAR);
    camera.updateMatrixWorld(true);
    renderer.setRenderTarget(one);
    renderer.clear();
    renderer.render(scene, camera);
    renderer.setRenderTarget(sum);
    renderer.autoClear = false;
    renderer.render(flat, camera);
    renderer.autoClear = true;
    if (i % 24 === 0) await new Promise((d) => setTimeout(d));
  }
  quad.material.uniforms.t.value = sum.texture;
  quad.material.uniforms.end.value = 1;
  renderer.setRenderTarget(null);
  renderer.clear();
  renderer.render(flat, camera);

  const pc = (x, y) => [((x - l) / (r - l)) * 100, ((t - y) / (r - l)) * 100];
  const [sx, sy] = pc(-W / 2 + EDGE, 0.3 + LID - EDGE);
  const [ex, ey] = pc(W / 2 - EDGE, 0.3 + FOOT);
  const total = ((t - b) / (r - l)) * 100;
  return {
    png: renderer.domElement.toDataURL("image/png"),
    // shares of its width, for live.css
    ratio: 100 / total,
    screen: [sy, 100 - ex, total - ey, sx],
    lid: [pc(-W / 2, 0)[0], pc(0, 0)[1]],
  };
}
