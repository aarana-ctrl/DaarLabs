import * as THREE from "three";
import { createPass, pass, pingPong } from "./live";

/*
 * A small real-time fluid: velocity that carries itself, kept free of sources and sinks, with its
 * swirls fed back in; and a dye it carries. After Stam's stable fluids.
 */

const HEAD = /* glsl */ `varying vec2 vUv; uniform vec2 uPx;`;

export function createFluid(
  renderer: THREE.WebGLRenderer,
  opts: { sim?: number; dye?: number; fade?: number; drag?: number; curl?: number } = {},
) {
  const SIM = opts.sim ?? 144;
  const DYE = opts.dye ?? 640;
  const screen = createPass();
  let aspect = 1.6;
  const dims = (n: number): [number, number] =>
    aspect > 1 ? [Math.round(n * aspect), n] : [n, Math.round(n / aspect)];
  let vel = pingPong(...dims(SIM));
  let dye = pingPong(...dims(DYE));
  let prs = pingPong(...dims(SIM));
  let div = pingPong(...dims(SIM));
  const px = { value: new THREE.Vector2() };

  const splat = pass(
    `${HEAD} uniform sampler2D tSrc; uniform vec2 uA, uB; uniform vec4 uVal; uniform float uR, uAspect;
    void main() { vec2 p = vUv, a = uA, b = uB; p.x *= uAspect; a.x *= uAspect; b.x *= uAspect;
      vec2 ab = b - a; float h = clamp(dot(p - a, ab) / max(dot(ab, ab), 1e-7), 0., 1.); vec2 d = p - a - ab * h;
      gl_FragColor = texture2D(tSrc, vUv) + uVal * exp(-dot(d, d) / uR); }`,
    {
      tSrc: { value: null },
      uA: { value: new THREE.Vector2() },
      uB: { value: new THREE.Vector2() },
      uVal: { value: new THREE.Vector4() },
      uR: { value: 0.001 },
      uAspect: { value: 1 },
      uPx: px,
    },
  );
  const advect = pass(
    `${HEAD} uniform sampler2D tVel, tSrc; uniform float uDt, uFade;
    void main() { vec2 c = vUv - uDt * texture2D(tVel, vUv).xy * uPx; gl_FragColor = texture2D(tSrc, c) / (1. + uFade * uDt); }`,
    {
      tVel: { value: null },
      tSrc: { value: null },
      uDt: { value: 0 },
      uFade: { value: 0 },
      uPx: px,
    },
  );
  const curlForce = pass(
    `${HEAD} uniform sampler2D tVel; uniform float uDt, uCurl;
    float w(vec2 p) { return texture2D(tVel, p + vec2(uPx.x, 0.)).y - texture2D(tVel, p - vec2(uPx.x, 0.)).y - texture2D(tVel, p + vec2(0., uPx.y)).x + texture2D(tVel, p - vec2(0., uPx.y)).x; }
    void main() { float c = w(vUv) * .5; vec2 f = vec2(abs(w(vUv + vec2(0., uPx.y))) - abs(w(vUv - vec2(0., uPx.y))), abs(w(vUv - vec2(uPx.x, 0.))) - abs(w(vUv + vec2(uPx.x, 0.)))) * .25;
      f = f / (length(f) + .0001) * uCurl * c; gl_FragColor = vec4(clamp(texture2D(tVel, vUv).xy + f * uDt, -1500., 1500.), 0., 1.); }`,
    { tVel: { value: null }, uDt: { value: 0 }, uCurl: { value: opts.curl ?? 18 }, uPx: px },
  );
  const divergence = pass(
    `${HEAD} uniform sampler2D tVel;
    void main() { float l = texture2D(tVel, vUv - vec2(uPx.x, 0.)).x, r = texture2D(tVel, vUv + vec2(uPx.x, 0.)).x, b = texture2D(tVel, vUv - vec2(0., uPx.y)).y, t = texture2D(tVel, vUv + vec2(0., uPx.y)).y;
      vec2 c = texture2D(tVel, vUv).xy; if (vUv.x < uPx.x) l = -c.x; if (vUv.x > 1. - uPx.x) r = -c.x; if (vUv.y < uPx.y) b = -c.y; if (vUv.y > 1. - uPx.y) t = -c.y;
      gl_FragColor = vec4(.5 * (r - l + t - b), 0., 0., 1.); }`,
    { tVel: { value: null }, uPx: px },
  );
  const pressure = pass(
    `${HEAD} uniform sampler2D tP, tDiv;
    void main() { gl_FragColor = vec4((texture2D(tP, vUv - vec2(uPx.x, 0.)).x + texture2D(tP, vUv + vec2(uPx.x, 0.)).x + texture2D(tP, vUv - vec2(0., uPx.y)).x + texture2D(tP, vUv + vec2(0., uPx.y)).x - texture2D(tDiv, vUv).x) * .25, 0., 0., 1.); }`,
    { tP: { value: null }, tDiv: { value: null }, uPx: px },
  );
  const project = pass(
    `${HEAD} uniform sampler2D tP, tVel;
    void main() { vec2 g = vec2(texture2D(tP, vUv + vec2(uPx.x, 0.)).x - texture2D(tP, vUv - vec2(uPx.x, 0.)).x, texture2D(tP, vUv + vec2(0., uPx.y)).x - texture2D(tP, vUv - vec2(0., uPx.y)).x) * .5;
      gl_FragColor = vec4(texture2D(tVel, vUv).xy - g, 0., 1.); }`,
    { tP: { value: null }, tVel: { value: null }, uPx: px },
  );
  const run = (m: THREE.ShaderMaterial, t: ReturnType<typeof pingPong>) => {
    px.value.set(1 / t.write.width, 1 / t.write.height);
    screen.render(renderer, m, t.write);
    t.swap();
  };
  const queue: {
    a: [number, number];
    b: [number, number];
    dx: number;
    dy: number;
    ink: number;
    r: number;
  }[] = [];

  const all = [splat, advect, curlForce, divergence, pressure, project];
  return {
    ready: () => Promise.all(all.map((m) => screen.ready(renderer, m))),
    resize(w: number, h: number) {
      const a = w / h;
      if (Math.abs(a - aspect) < 0.02) return;
      aspect = a;
      [vel, dye, prs, div].forEach((t) => t.dispose());
      vel = pingPong(...dims(SIM));
      dye = pingPong(...dims(DYE));
      prs = pingPong(...dims(SIM));
      div = pingPong(...dims(SIM));
    },
    /** Push the fluid along a stroke and leave ink on it. Points run 0 to 1 from the bottom left. */
    stroke(
      a: [number, number],
      b: [number, number],
      push: [number, number],
      ink: number,
      r = 0.0012,
    ) {
      queue.push({ a, b, dx: push[0], dy: push[1], ink, r });
    },
    step(dt: number) {
      const u = splat.uniforms;
      u.uAspect!.value = aspect;
      for (const q of queue.splice(0, 10)) {
        u.uA!.value.set(...q.a);
        u.uB!.value.set(...q.b);
        u.uR!.value = q.r;
        u.tSrc!.value = vel.read.texture;
        u.uVal!.value.set(q.dx, q.dy, 0, 0);
        run(splat, vel);
        u.tSrc!.value = dye.read.texture;
        u.uVal!.value.set(q.ink, 0, 0, 0);
        run(splat, dye);
      }
      curlForce.uniforms.tVel!.value = vel.read.texture;
      curlForce.uniforms.uDt!.value = dt;
      run(curlForce, vel);
      divergence.uniforms.tVel!.value = vel.read.texture;
      run(divergence, div);
      pressure.uniforms.tDiv!.value = div.read.texture;
      for (let i = 0; i < 18; i++) {
        pressure.uniforms.tP!.value = prs.read.texture;
        run(pressure, prs);
      }
      project.uniforms.tP!.value = prs.read.texture;
      project.uniforms.tVel!.value = vel.read.texture;
      run(project, vel);
      const a = advect.uniforms;
      a.uDt!.value = dt;
      a.tVel!.value = a.tSrc!.value = vel.read.texture;
      a.uFade!.value = opts.drag ?? 0.5;
      run(advect, vel);
      a.tVel!.value = vel.read.texture;
      a.tSrc!.value = dye.read.texture;
      a.uFade!.value = opts.fade ?? 0.6;
      // the dye moves by the same speeds, measured in the velocity field's own cells
      px.value.set(1 / vel.read.width, 1 / vel.read.height);
      screen.render(renderer, advect, dye.write);
      dye.swap();
      renderer.setRenderTarget(null);
    },
    get ink() {
      return dye.read.texture;
    },
    /** The velocity field's size, for whatever else it carries. */
    get cells(): [number, number] {
      return [vel.read.width, vel.read.height];
    },
    get flow() {
      return vel.read.texture;
    },
    dispose() {
      [vel, dye, prs, div].forEach((t) => t.dispose());
      all.forEach((m) => m.dispose());
      screen.dispose();
    },
  };
}
