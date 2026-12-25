import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
const { PI, sin, cos, hypot, max, min } = Math;
/** rounded rect outline, ccw from right side; n points a corner. returns [x,y,nx,ny] */
export const outline = (w, h, r, n = 28) => {
  const o = [], c = [[w/2-r, h/2-r, 0], [-w/2+r, h/2-r, 1], [-w/2+r, -h/2+r, 2], [w/2-r, -h/2+r, 3]];
  for (const [cx, cy, q] of c) for (let i = 0; i <= n; i++) { const a = (q + i / n) * PI / 2; o.push([cx + r * cos(a), cy + r * sin(a), cos(a), sin(a)]); }
  return o;
};
/** a solid whose outline shrinks by `inset` at each z of the profile; caps on first and last */
export function shell(w, h, r, prof, { capA = true, capB = true, n = 28 } = {}) {
  const o = outline(w, h, r, n), N = o.length, P = [], I = [];
  prof.forEach(([d, z]) => o.forEach(([x, y, nx, ny]) => P.push(x - nx * d, y - ny * d, z)));
  for (let j = 0; j < prof.length - 1; j++) for (let i = 0; i < N; i++) { const a = j*N+i, b = j*N+(i+1)%N, c = a+N, d = b+N; I.push(a, b, d, a, d, c); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I);
  g.computeVertexNormals(); const parts = [g.toNonIndexed()];
  const cap = ([d, z], up) => { const s = o.map(([x, y, nx, ny]) => [x - nx*d, y - ny*d]), p = []; for (let i = 0; i < N; i++) { const a = s[i], b = s[(i+1)%N]; up ? p.push(0,0,z, a[0],a[1],z, b[0],b[1],z) : p.push(0,0,z, b[0],b[1],z, a[0],a[1],z); }
    const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); q.computeVertexNormals(); return q; };
  if (capA) parts.push(cap(prof[0], prof[0][1] > prof.at(-1)[1])); if (capB) parts.push(cap(prof.at(-1), prof.at(-1)[1] > prof[0][1]));
  const m = mergeGeometries(parts); m.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(m.attributes.position.count*2), 2)); return m;
}
/** a rounded edge profile from back to front: radii at the back and the front */
export const edge = (z0, z1, rb, rf, n = 12) => {
  const p = []; for (let i = 0; i <= n; i++) { const a = i/n*PI/2; p.push([rb*(1-sin(a)), z0 + rb*(1-cos(a))]); }
  for (let i = 0; i <= n; i++) { const a = i/n*PI/2; p.push([rf*(1-cos(a)), z1 - rf + rf*sin(a)]); } return p;
};
const M = (o) => new THREE.MeshPhysicalMaterial({ envMapIntensity: 1, ...o });
export const metal = (color, roughness = .34) => M({ color, metalness: 1, roughness });
export const glass = M({ color: 0x030304, roughness: .04, metalness: 0, clearcoat: 1, clearcoatRoughness: .02, ior: 1.5 });
export const matte = (color, roughness = .6) => M({ color, roughness, metalness: 0 });
const add = (g, geo, mat, x=0, y=0, z=0, rx=0, ry=0, rz=0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x,y,z); m.rotation.set(rx,ry,rz); g.add(m); return m; };
const box = (w,h,d,r=.4) => shell(w,h,min(r,w/2-.01,h/2-.01), edge(-d/2,d/2,min(r,d/2.05),min(r,d/2.05),6), {n:8});

/** iPhone 18 Pro: 150.0 x 71.9 x 8.75 mm; 2622x1206 at 460ppi = 144.8 x 66.6 */
export function phone({ body, dark, rough = .3 }) {
  const g = new THREE.Group(), W = 71.9, H = 150, D = 8.75, R = 13.1, al = metal(body, rough), br = metal(dark, .38);
  add(g, shell(W, H, R, edge(-D, -.25, 3.1, 1.35, 16)), al);
  add(g, shell(W-1.5, H-1.5, R-.75, edge(-1, 0, .1, .38, 8)), glass);
  // the thin dark seat between metal and glass
  add(g, shell(W-1.24, H-1.24, R-.62, edge(-1, -.17, .05, .1, 4)), matte(0x060607,.5));
  // aerial lines: rings of the band
  const strip = (x,y,w,h,d) => add(g, box(w,h,d,.05), matte(new THREE.Color(body).lerp(new THREE.Color(0x777777),.45),.55), x,y,-D/2-.1);
  strip(W/2-.045, H/2-19.5, .1, 1.1, D-3.6); strip(W/2-.045, -H/2+19.5, .1, 1.1, D-3.6); strip(-W/2+20, H/2-.045, 1.1, .1, D-3.6);
  // side button and camera control
  add(g, box(1.1, 17.2, 2.9, .5), al, W/2+.02, 26.5, -D/2);
  add(g, box(.5, 15.4, 3.3, .24), br, W/2-.18, -19.5, -D/2); add(g, box(.5, 14.6, 2.6, .24), glass, W/2-.12, -19.5, -D/2);
  return { g, screen: [66.6, 144.8, 0, 0], body: [W, H, D] };
}
/** 11 inch tablet, on its side: 249.7 x 177.5 x 5.3 */
export function tablet({ body }) {
  const g = new THREE.Group(), W = 249.7, H = 177.5, D = 5.3, R = 11.5, al = metal(body, .36);
  add(g, shell(W, H, R, edge(-D, -.2, 1.1, .75, 10)), al);
  add(g, shell(W-1.3, H-1.3, R-.65, edge(-1, 0, .1, .3, 8)), glass);
  add(g, box(13, .9, 2.6, .4), al, -W/2+22, H/2+.1, -D/2);  // top button
  add(g, box(.7, 11, 2.3, .3), al, W/2+.05, H/2-24, -D/2); add(g, box(.7, 11, 2.3, .3), al, W/2+.05, H/2-37.5, -D/2);
  const lens = matte(0x0b1020,.1); add(g, new THREE.CircleGeometry(1.15, 40), lens, 0, H/2-4.4, .02);
  return { g, screen: [233.2, 160.9, 0, 0], body: [W, H, D] };
}
function keys(g, W, x0, z0, rows, unit, mat, y) {
  const geos = [];
  rows.forEach((row, r) => { let x = x0; const depth = (r === 0 ? .62 : 1); const z = z0 + (r === 0 ? 0 : .72*unit + (r-1)*unit); row.forEach((k) => { const w = k*unit; const q = box(w-2.6*(unit/19), depth*unit-2.6*(unit/19), 1.4, 1.1); q.rotateX(-PI/2); q.translate(x+w/2, y, z + depth*unit/2); geos.push(q); x += w; }); });
  add(g, mergeGeometries(geos), mat);
}
/** open laptop, its lid upright so the screen is a true rectangle; the deck comes toward the lens */
export function laptop({ kind }) {
  const mac = kind === 'mac', g = new THREE.Group();
  const W = mac ? 312.6 : 295.3, DEP = mac ? 221.2 : 199.1, T = mac ? 9.6 : 9.4;
  const sw = mac ? 302.0 : 286.6, sh = mac ? 196.1 : 179.1, top = mac ? 4.6 : 6.2, foot = mac ? 8.6 : 7.4;
  const LH = sh + top + foot, R = mac ? 9.5 : 5, body = mac ? 0xe3e4e6 : 0x8f949c, al = metal(body, mac ? .46 : .42);
  const cy = foot + sh/2 + 2; // screen centre above the hinge line
  // lid, seen from the front: metal rim, black glass
  add(g, shell(W, LH, R, edge(-5.4, -.25, 1.4, .55, 8)), al, 0, 2+LH/2, 0);
  add(g, shell(W-1.6, LH-1.6, R-.8, edge(-1, 0, .1, .25, 6)), glass, 0, 2+LH/2, 0);
  const lit = add(g, new THREE.PlaneGeometry(sw, sh), M({ color: 0, emissive: mac ? 0xbfc6d2 : 0x9aa3b4, emissiveIntensity: 1.1, roughness: 1 }), 0, cy, .05); lit.name = 'lit';
  // hinge
  const barrel = new THREE.CylinderGeometry(3.2, 3.2, W*.8, 40); barrel.rotateZ(PI/2); add(g, barrel, matte(0x0b0b0c,.55), 0, .2, -1.6);
  // deck: an outline on the xz plane
  const deck = shell(W, DEP, R, edge(-T, 0, 2.6, .7, 10)); deck.rotateX(-PI/2); add(g, deck, al, 0, -1.2, DEP/2+1.2);
  const y = -1.2, u = mac ? 18.9 : 20.4, kw = 14.5*u, z0 = mac ? 21 : 13;
  // the keys' well
  const kh = u*5.72+3; const well = shell(kw+3.4, kh+1.6, 2.4, edge(-1.4, .06, .1, .05, 3)); well.rotateX(-PI/2);
  add(g, well, mac ? matte(0x08080a,.5) : matte(0x1c1e21,.7), 0, y, z0 + kh/2);
  const rows = [Array(14).fill(14.5/14), [...Array(13).fill(1), 1.5], [1.5, ...Array(13).fill(1)], [1.8, ...Array(11).fill(1), 1.7], [2.35, ...Array(10).fill(1), 2.15], [1,1,1,1.25,5.25,1.25,1,1,1,.75]];
  keys(g, W, -kw/2, z0+1.6, rows, u, mac ? matte(0x070708,.7) : matte(0x141518,.65), y+.75);
  if (mac) for (const s of [-1,1]) { const holes = []; for (let i=0;i<4;i++) for (let j=0;j<46;j++) { const c = new THREE.CircleGeometry(.42, 8); c.rotateX(-PI/2); c.translate(s*(W/2-6-i*2.0), y+.03, z0+3+j*2.3); holes.push(c); } add(g, mergeGeometries(holes), matte(0x0a0a0b,.8)); }
  // trackpad: a hairline round a slightly smoother plate
  const pw = mac ? 130 : 118, pd = mac ? 80 : 66, pz = z0 + kh + 4.5 + pd/2;
  const rim = shell(pw+.7, pd+.7, 4.3, edge(-.5,.03,.05,.02,2)); rim.rotateX(-PI/2); add(g, rim, matte(0x17181a,.7), 0, y, pz);
  const pad = shell(pw, pd, 4, edge(-.5,.06,.05,.02,2)); pad.rotateX(-PI/2); add(g, pad, metal(new THREE.Color(body).multiplyScalar(1.08), .3), 0, y, pz);
  // the notch to lift it by
  const lip = shell(mac ? 40 : 34, 2.2, 1.05, edge(-1,.12,.1,.1,3)); add(g, lip, matte(mac ? 0x77787b : 0x3a3d42,.7), 0, y-1.0, DEP+1.15);
  return { g, screen: [sw, sh, 0, cy], body: [W, LH, DEP], deck: DEP };
}
/** 27 inch desktop display on its stand, 16:9 */
export function desktop() {
  const g = new THREE.Group(), W = 623, H = 362, R = 9, al = metal(0xd3d5d8, .33);
  add(g, shell(W, H, R, edge(-19, -.3, 2, .9, 10)), al, 0, 0, 0);
  add(g, shell(W-3, H-3, R-1.5, edge(-1, 0, .1, .4, 6)), glass, 0, 0, 0);
  const st = shell(190, 160, 5, edge(-8, 0, 1.5, 1.5, 8)); add(g, st, metal(0xd3d5d8,.42), 0, -H/2-22, -70);
  const ft = shell(190, 168, 6, edge(-8, 0, 1.5, 1.2, 8)); ft.rotateX(-PI/2); add(g, ft, al, 0, -H/2-98, -26);
  add(g, new THREE.CircleGeometry(1.8, 40), matte(0x0b1020,.1), 0, H/2-6.6, .03);
  return { g, screen: [597, 335.8, 0, 0], body: [W, H, 19] };
}
/** a photographer's room: dark, with big soft lights */
export function studio(set = 0) {
  const w = 1024, h = 512, d = new Float32Array(w*h*4);
  const soft = (v, a, b, f) => { const s = (x) => { x = min(1,max(0,x)); return x*x*(3-2*x); }; return s((v-a)/f+.5) * s((b-v)/f+.5); };
  // azimuth in degrees (0 = behind the lens, + = right), elevation in degrees
  const L = [ [-128,-28, -40,58, 5.0, 14, [1,.985,.96]], [-180,180, -100,-52, 1.5, 24, [.96,.98,1]], [48,118, -30,60, 3.6, 16, [.94,.97,1]], [-60,60, 58,90, 6.5, 14, [1,1,1]], [-12,14, 18,40, 1.2, 16, [1,1,1]], [150,210, -10,40, 3, 20, [.9,.95,1]] ];
  for (let j=0;j<h;j++) for (let i=0;i<w;i++) {
    // three's equirect: u=.5 looks to -z ; +z (behind the lens) is at u=0/1
    const el = 90 - (j+.5)/h*180; let az = ((i+.5)/w*360) ; // from +z? fixed below
    const dir = (az - 180) * PI/180; // atan2(z,x)
    const x = cos(dir), z = sin(dir); let A = Math.atan2(x, z)*180/PI; // 0 toward +z
    let c = [.10,.105,.115].map(v => v*(1+.5*max(0,el)/90));
    for (const [a0,a1,e0,e1,p,f,col] of L) { let a = A; if (a1 > 180 && a < 0) a += 360; const k = soft(a,a0,a1,f)*soft(el,e0,e1,f)*p; c = c.map((v,q)=>v+k*col[q]); }
    const o = ((h-1-j)*w+i)*4; d[o]=c[0]; d[o+1]=c[1]; d[o+2]=c[2]; d[o+3]=1;
  }
  const t = new THREE.DataTexture(d,w,h,THREE.RGBAFormat,THREE.FloatType); t.mapping = THREE.EquirectangularReflectionMapping; t.minFilter=t.magFilter=THREE.LinearFilter; t.wrapS=THREE.RepeatWrapping; t.needsUpdate=true; return t;
}
/** a camera that keeps the plane z=0 true: frame [l,r,b,t] on that plane, lens at (x,y,dist) */
export function lens([l,r,b,t],[x,y,z]) {
  const n = z*.2, f = z*4, k = n/z, c = new THREE.PerspectiveCamera(); c.position.set(x,y,z); c.near=n; c.far=f; c.updateMatrixWorld();
  c.updateProjectionMatrix = () => {}; c.projectionMatrix.makePerspective((l-x)*k,(r-x)*k,(t-y)*k,(b-y)*k,n,f); c.projectionMatrixInverse.copy(c.projectionMatrix).invert(); return c;
}
