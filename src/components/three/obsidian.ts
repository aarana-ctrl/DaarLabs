import * as THREE from "three";
import { METAL_FRAG } from "./trident-live";

/*
 * The trident in black glass: a volcanic black with nothing in it but reflections: a cool
 * silver light along its edges, never split into colours, and the current running in it as thin
 * blue veins.
 */
export const OBSIDIAN_FRAG = METAL_FRAG.replace(
  "void main() {",
  /* glsl */ `
vec3 cold(float i) { i = clamp(i, 0., 1.3); return vec3(pow(i, 2.5), pow(i, 2.15), pow(i, 1.85)); }
float band(float x, float a, float b, float s) { return smoothstep(a - s, a + s, x) * (1. - smoothstep(b - s, b + s, x)); }
// the room: dark, with a tall window on the left, a bar across it, a thin strip on the right and a light above
vec3 roomAt(vec3 q) {
  float win = band(-q.x, .44, .74, .075) * band(q.y, -.5, .72, .1) * (.72 + .28 * smoothstep(.0, .025, abs(q.y - .12)));
  float strip = band(q.x, .60, .78, .06) * band(q.y, -.7, .62, .12);
  float roof = band(q.y, .66, .9, .1) * band(q.x, -.5, .5, .2);
  float air = band(-q.x, .05, .44, .16) * band(q.y, -.7, .8, .3) * .3 + band(q.y, -.8, -.5, .12) * .3;
  return cold(win) * 1.5 + cold(strip) * 1.05 + cold(roof * .66) + cold(air) * .05;
}
void main() {`,
).replace(
  "/*OUT*/",
  /* glsl */ `
  {
    // the broad forms carry the reflections; the worked surface only ripples them
    vec2 r1 = textureLod(tRelief, vUv, 4.2).rg * 2. - 1., r2 = textureLod(tRelief, vUv, 2.4).rg * 2. - 1.;
    vec2 vol = vec2(0.);
    for (int k = 0; k < 3; k++) {
      float st = k == 0 ? .008 : k == 1 ? .022 : .05, lo = k == 0 ? 2.5 : k == 1 ? 4. : 5.2;
      vec2 dx = vec2(st, 0.), dy = vec2(0., st / 3.4826);
      vol -= vec2(textureLod(tRelief, vUv + dx, lo).b - textureLod(tRelief, vUv - dx, lo).b, textureLod(tRelief, vUv + dy, lo).b - textureLod(tRelief, vUv - dy, lo).b) * (k == 0 ? .5 : k == 1 ? .8 : .9);
    }
    vec2 body = vol * 1.2 + vec2(r1.x, -r1.y) * .32 + vec2(r2.x, -r2.y) * .08;
    vec3 bn = normalize(vT * body.x + vB * body.y + vN * .62);
    vec2 fine = textureLod(tRelief, vUv, max(1.1, log2(max(fwidth(vUv.x) * 1152., 1.)) + 1.)).rg * 2. - 1.;
    vec3 fN = normalize(mix(bn, normalize(vT * fine.x - vB * fine.y + vN * .8), .5));
    vec3 sN = normalize(mix(bn, fN, .34));
    float ndv = clamp(dot(sN, V), 0., 1.);
    vec3 q = reflect(-V, sN);
    vec3 room = roomAt(q);
    float f = .24 + .76 * pow(1. - ndv, 2.2);
    vec3 g = vec3(.0045, .005, .006) + room * f * (.72 + .5 * cav) * uKey;
    // a second, finer coat: the hammering and the runes
    vec3 q2 = reflect(-V, fN);
    g += cold(min(roomAt(q2).b, 1.) * .55) * .1 * cav;
    // the carving, cut into the polish: grooves go dead black, raised edges catch the light
    float hp = dot(c.rgb - textureLod(tColor, vUv, 3.4).rgb, vec3(.34));
    float hf = dot(c.rgb - textureLod(tColor, vUv, 1.6).rgb, vec3(.34));
    g *= clamp(1. + hp * 3.2 + hf * 3., .12, 2.);
    g += vec3(.20, .25, .32) * pow(clamp(hp * 1.5 + hf * 2.2, 0., 1.), 1.7) * (.35 + .65 * cav);
    vec3 Lp = normalize((uPos - vP) / uUnit);
    g += vec3(.75, .9, 1.) * pow(max(dot(sN, normalize(Lp + V)), 0.), 60.) * uPosCol * 1.2;
    g += cold(pow(max(dot(fN, normalize(Lp + V)), 0.), 18.) * .5) * uPosCol * .4;
    float vein = clamp(e, 0., 2.4) * clamp((l.r - textureLod(tLight, vUv, 2.4).r) * 3.4, 0., 1.);
    g += vec3(.06, .26, .9) * vein * .5 + vec3(.7, .88, 1.) * vein * vein * .5;
    g += vec3(.002, .012, .04) * (near * .5 + far * .3) * uCharge;
    // black is black: what is barely lit is let go, and what is dim loses its colour first
    float lum = dot(g, vec3(.3, .55, .15));
    g = mix(vec3(lum), g, smoothstep(.004, .06, lum + g.b * .12));
    g = max(g - .006, 0.);
    gl_FragColor = vec4(pow(aces(g * 1.15), vec3(1. / 2.2)), c.a * uAlpha);
  }`,
);

/** Its shadow, thrown on the wall behind it. */
export function createShadow(color: THREE.Texture, geometry: THREE.BufferGeometry) {
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      tColor: { value: color },
      uAlpha: { value: 0.3 },
      uCut: { value: new THREE.Vector2(2, 3) },
    },
    vertexShader: /* glsl */ `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
    fragmentShader: /* glsl */ `uniform sampler2D tColor; uniform float uAlpha; uniform vec2 uCut; varying vec2 vUv;
      void main() {
        float a = 0., k = 0.;
        for (int y = -2; y <= 2; y++) for (int x = -2; x <= 2; x++) { float g = exp(-float(x * x + y * y) * .28); a += textureLod(tColor, vUv + vec2(float(x) * .03, float(y) * .0086), 5.).a * g; k += g; }
        gl_FragColor = vec4(.05, .07, .1, a / k * uAlpha * (1. - smoothstep(uCut.x, uCut.y, 1. - vUv.y)));
      }`,
    transparent: true,
    depthTest: false,
    depthWrite: false,
  });
  const mesh = new THREE.Mesh(geometry, mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = -1;
  return { mesh, uniforms: mat.uniforms, dispose: () => mat.dispose() };
}
