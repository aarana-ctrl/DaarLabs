import * as THREE from "three";
import { createPass, createSheet, NOISE_GLSL, pass } from "./live";

/*
 * The storm: a black sky with rain in it, and half a ring of light. The half ring is a real tube, so
 * its light falls on the cloud near it and picks out the rain that crosses it.
 *
 * The cloud has nothing in it finer than a dozen pixels, so it is worked out small and spread.
 */
export function createSky() {
  const uniforms = {
    uSize: { value: new THREE.Vector2(1, 1) },
    uTime: { value: 0 },
    /** Centre and radius, in page pixels. */
    uRing: { value: new THREE.Vector3(0, 0, 100) },
    /** How much of its half it has drawn, 0 to 1; how far it leans; how bright it is. */
    uArc: { value: new THREE.Vector3(1, 0, 1) },
    uFlash: { value: 0 },
    uHit: { value: new THREE.Vector2(0, 0) },
    uHitOn: { value: 0 },
    uRain: { value: 1 },
    tCloud: { value: null as THREE.Texture | null },
  };
  const small = new THREE.WebGLRenderTarget(1, 1, {
    type: THREE.HalfFloatType,
    depthBuffer: false,
  });
  uniforms.tCloud.value = small.texture;
  const screen = createPass();
  const cloud = pass(
    /* glsl */ `
    uniform vec2 uSize; uniform float uTime; varying vec2 vUv;
    ${NOISE_GLSL}
    void main() {
      vec2 cp = vec2(vUv.x, 1. - vUv.y) * uSize / uSize.y;
      float c = fbm(cp * vec2(2.2, 3.4) + vec2(uTime * .018, -uTime * .01));
      gl_FragColor = vec4(c * .65 + fbm(cp * 7. - uTime * .03) * .35, 0., 0., 1.);
    }`,
    { uSize: uniforms.uSize, uTime: uniforms.uTime },
  );
  const material = pass(
    /* glsl */ `
    uniform sampler2D tCloud; uniform vec2 uSize, uHit; uniform vec3 uRing, uArc; uniform float uTime, uFlash, uHitOn, uRain;
    varying vec2 vUv;
    ${NOISE_GLSL}
    vec3 aces(vec3 x) { return clamp((x * (2.51 * x + .03)) / (x * (2.43 * x + .59) + .14), 0., 1.); }
    float rain(vec2 p, float s, float seed) {
      p.x += p.y * .11; vec2 q = vec2(p.x / (17. * s), p.y / (330. * s)); float id = floor(q.x);
      float r = hash11(id * 1.7 + seed); q.y -= uTime * (2.6 + r * 1.3) / s + r * 9.;
      float row = floor(q.y), r2 = hash12(vec2(id, row) + seed);
      float x = abs(fract(q.x) - .5 - (r2 - .5) * .6) * 17. * s, y = fract(q.y);
      return step(.62, r2) * (1. - smoothstep(.25, .95, x)) * smoothstep(.0, .5, y) * (1. - smoothstep(.5, .56, y));
    }
    void main() {
      vec2 px = vec2(vUv.x, 1. - vUv.y) * uSize;
      vec2 p = px - uRing.xy; float R = uRing.z;
      float a = atan(p.x, abs(p.y) < 1e-3 ? 1e-3 : -p.y) - uArc.y; a = mod(a + 3.14159265, 6.2831853) - 3.14159265;
      float sweep = 1.5708 * uArc.x;
      float on = smoothstep(sweep + .015, sweep - .34, abs(a)) * uArc.z * step(.001, uArc.x);
      // past its ends the light still comes from its ends
      float ac = clamp(a, -sweep, sweep) + uArc.y;
      vec2 near = vec2(sin(ac), -cos(ac)) * R;
      float d = distance(p, near), w = max(2.2, R * .0125);
      float fall = d / R;
      float haze = exp(-fall * 5.2) * .5 + exp(-fall * 17.) * .9;
      float cloud = texture2D(tCloud, vUv).r;
      float dens = .28 + 1.35 * smoothstep(.28, .8, cloud);
      vec3 c = vec3(.0014, .0019, .0028) + vec3(.0016, .0036, .0065) * smoothstep(1.1, .1, length((px - uSize * vec2(.5, .42)) / uSize.y));
      float lit = haze * uArc.z * smoothstep(0., .5, uArc.x);
      c += vec3(.045, .105, .19) * lit * dens;
      c += vec3(.012, .05, .085) * exp(-distance(px, uHit) / uSize.y * 6.) * uHitOn * dens;
      c += vec3(.05, .12, .2) * uFlash * (.2 + dens * .8) * exp(-length(p) / uSize.y * 1.5);
      // the tube: white at its heart, blue where it curves away
      float r = clamp(1. - d / w, 0., 1.), body = sqrt(max(1. - (1. - r) * (1. - r), 0.));
      float cover = smoothstep(w + .8, w - .8, d);
      c += (vec3(.75, .9, 1.1) * (.6 + 2.6 * body) * cover + vec3(.16, .4, .9) * exp(-max(d - w, 0.) / (w * 2.4)) * .9) * on;
      float dr = rain(px, 1., 3.) * .5 + rain(px * 1.0 + 91., 1.7, 11.) * .85 + rain(px + 37., .62, 23.) * .28;
      c += vec3(.35, .55, .8) * dr * uRain * (.016 + lit * .3 + uFlash * .16);
      vec3 o = pow(aces(c), vec3(1. / 2.2));
      gl_FragColor = vec4(o + (hash12(gl_FragCoord.xy + fract(uTime) * 61.) - .5) / 128., 1.);
    }`,
    uniforms,
  );
  /** The sky, to stand behind everything in a scene. */
  const mesh = createSheet(material, -10);
  return {
    mesh,
    uniforms,
    ready: (renderer: THREE.WebGLRenderer) => screen.ready(renderer, cloud),
    resize(w: number, h: number) {
      uniforms.uSize.value.set(w, h);
      small.setSize(Math.ceil(w / 4), Math.ceil(h / 4));
    },
    /** Move the cloud on. Before the scene it stands in is drawn. */
    drift: (renderer: THREE.WebGLRenderer) => screen.render(renderer, cloud, small),
    dispose() {
      small.dispose();
      cloud.dispose();
      material.dispose();
      mesh.geometry.dispose();
      screen.dispose();
    },
  };
}
