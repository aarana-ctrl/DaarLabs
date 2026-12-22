import * as THREE from "three";
import { METAL_FRAG } from "./trident-live";

/*
 * The trident in black steel. Everything the artwork carries is kept: the runes, the rope, the
 * hammering, the cracks. It is only drained of its colour and lit like a museum piece: one wide
 * soft light from the upper left, a thin one down the right edge, and the pale room under it. The
 * current runs in it as fine blue veins.
 */
export const OBSIDIAN_FRAG = METAL_FRAG.replace(
  "void main() {",
  /* glsl */ `
float softbox(vec3 d, vec3 at, float wide, float edge) { return smoothstep(wide - edge, wide + edge, dot(d, normalize(at))); }
void main() {`,
).replace(
  "/*OUT*/",
  /* glsl */ `
  {
    // the forms: how the whole limb turns, read from the relief at a few sizes
    vec2 vol = vec2(0.);
    for (int k = 0; k < 3; k++) {
      float st = k == 0 ? .006 : k == 1 ? .018 : .042, lo = k == 0 ? 2. : k == 1 ? 3.6 : 5.;
      vec2 dx = vec2(st, 0.), dy = vec2(0., st / 3.4826);
      vol -= vec2(textureLod(tRelief, vUv + dx, lo).b - textureLod(tRelief, vUv - dx, lo).b, textureLod(tRelief, vUv + dy, lo).b - textureLod(tRelief, vUv - dy, lo).b) * (k == 0 ? .5 : k == 1 ? .7 : .8);
    }
    // the carving, straight from the picture: its own light and dark stand for height
    vec2 tx = vec2(1.6 / 1152., 1.6 / 4012.);
    float hx = dot(texture2D(tColor, vUv + vec2(tx.x, 0.), .6).rgb - texture2D(tColor, vUv - vec2(tx.x, 0.), .6).rgb, vec3(.333));
    float hy = dot(texture2D(tColor, vUv + vec2(0., tx.y), .6).rgb - texture2D(tColor, vUv - vec2(0., tx.y), .6).rgb, vec3(.333));
    vec2 cut = -vec2(hx, hy);
    vec2 worn = vec2(nn.x, -nn.y);
    vec3 form = normalize(vT * (vol.x * 1.1 + worn.x * .22) + vB * (vol.y * 1.1 + worn.y * .22) + vN * .7);
    vec3 fine = normalize(vT * (vol.x * .9 + worn.x * .75 + cut.x * 1.5) + vB * (vol.y * .9 + worn.y * .75 + cut.y * 1.5) + vN * .72);

    float g0 = dot(texture2D(tColor, vUv, .35).rgb, vec3(.3, .5, .2));
    float around = dot(textureLod(tColor, vUv, 4.2).rgb, vec3(.3, .5, .2));
    float carve = clamp(.5 + (g0 - around) * 3.4, 0., 1.);          // 0 in a groove, 1 on a raised edge
    float pit = smoothstep(.05, .5, carve);
    vec3 steel = mix(vec3(.006, .0066, .008), vec3(.04, .043, .049), smoothstep(.04, .62, g0) * .7 + carve * .3);

    vec3 key = normalize(vec3(-.62, .62, .62));
    float wrap = clamp(dot(form, key) * .62 + .3, 0., 1.);
    float touch = clamp(dot(fine, key), 0., 1.);
    vec3 g = steel * (.14 + 1. * wrap * wrap + 1.25 * touch * touch * touch) * mix(.35, 1., pit) * uKey;
    // the pale room comes up from below
    g += steel * vec3(.95, 1., 1.06) * (.3 * clamp(-form.y * .6 + .25, 0., 1.)) * pit;

    // two polishes over it: a broad satin one on the forms, a tight one on the worked edges
    vec3 q = reflect(-V, form), q2 = reflect(-V, fine);
    float fres = .05 + .95 * pow(1. - clamp(dot(form, V), 0., 1.), 4.);
    float win = softbox(q, vec3(-.78, .34, .52), .80, .17) + softbox(q, vec3(.1, .95, .3), .86, .12) * .5;
    float edge = softbox(q, vec3(.95, .05, .28), .90, .075);
    g += vec3(.93, .97, 1.) * (win * .05 + edge * .085) * (.45 + fres * 1.4) * mix(.3, 1.15, carve) * uKey;
    vec3 Hk2 = normalize(key + V);
    float tight = pow(clamp(dot(fine, Hk2), 0., 1.), 46.);
    g += vec3(.95, .98, 1.) * tight * (.015 + .4 * carve * carve * carve) * uKey;
    float win2 = softbox(q2, vec3(-.7, .45, .55), .86, .1);
    g += vec3(.95, .98, 1.) * win2 * .035 * carve * carve * uKey;
    // raised edges are worn bright, as metal is where it is touched
    g += vec3(.30, .325, .36) * pow(clamp((carve - .58) * 2.4, 0., 1.), 1.7) * (.2 + .8 * wrap) * .62;
    // the outline, so it stands off whatever is behind it
    g += vec3(.5, .56, .64) * pow(1. - clamp(dot(form, V), 0., 1.), 5.) * .22;

    // the hand's light
    vec3 Lp = normalize((uPos - vP) / uUnit);
    vec3 Hp = normalize(Lp + V);
    g += uPosCol * (steel * 1.6 * max(dot(fine, Lp), 0.) + vec3(.8, .92, 1.) * pow(max(dot(fine, Hp), 0.), 30.) * .22 * (.3 + carve));
    // the current
    float vein = clamp(e, 0., 2.4) * clamp((l.r - textureLod(tLight, vUv, 2.4).r) * 3.2, 0., 1.);
    g += vec3(.05, .24, .85) * vein * .42 + vec3(.6, .84, 1.) * vein * vein * .5;
    g += vec3(.002, .01, .026) * (near * .5 + far * .35) * uCharge;
    gl_FragColor = vec4(pow(aces(g * 1.25), vec3(1. / 2.2)), c.a * uAlpha);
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
