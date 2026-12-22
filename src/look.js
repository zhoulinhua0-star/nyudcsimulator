// look.js: the look of downtown DC around 1307 L Street. One palette, a keyframed time of day, the shared shader
// chunks (two-tone sun light with a cast-shadow map, fog to the horizon colour), and the shared materials.
// Colours are sRGB hex; THREE.Color converts them to linear for the shaders.
import * as THREE from 'three';

export const palette = {
  // limestone, precast concrete, brick and glass offices
  wall: '#cbc2b0',
  walls: ['#cbc2b0', '#d6d0c2', '#b9b2a4', '#a8573f', '#93523f', '#c9b99a', '#9aa3aa', '#7f8c96', '#bdb7ab', '#d9d4c8'],
  wallJitter: 0.05,
  roof: '#6c6f72', roofPitched: '#5d5a58', trim: '#ddd7ca', base: '#8b867c', glass: '#3c5266',
  ground: '#a9aaa8', grass: '#6f9150', park: '#6a8c4c', wood: '#587a43', pitch: '#74994f',
  water: '#5f8fa8', path: '#bdbdb8', road: '#4b4d51', curb: '#9d9a92', steps: '#bdb9af', paving: '#aeaaa1',
  crowns: ['#5f8a45', '#557d40', '#6f9550'], conifer: '#476b3d', trunk: '#5e5145',
  // 1307 L Street
  nyu: '#57068c', stone: '#d8d3c8', metal: '#3a3f45', fin: '#e6ecee',
  fog: [0.00016, 0.00006, 1 / 35, 0.85], fogDesat: 0.12, bounce: [0.07, 0.055, 0.04],
};

// Time of day: hour, sky top, sky mid, horizon, horizon toward the sun, sun tint, shade multiplier, fog density, night.
// From 20:00 to 06:00 the one light is the moon. The 6 and 20 keys are where sun and moon swap, so lit and shade
// are nearly the same there and the swap does not show.
const FLIP = ['#1f2f5c', '#4a5680', '#b98a80', '#e09070', [0.36, 0.38, 0.50], [0.30, 0.33, 0.46], 0.00026, 0.8];
const NIGHT = ['#060a1a', '#0c1330', '#1b2346', '#1f2748', [0.17, 0.21, 0.36], [0.075, 0.095, 0.17], 0.00020, 1];
const KEYS = [
  [0, ...NIGHT], [5.2, ...NIGHT], [6, ...FLIP],
  [7.2, '#3b62a6', '#8fa8cc', '#ecc39c', '#ffb574', [1.0, 0.74, 0.52], [0.42, 0.45, 0.60], 0.00028, 0.25],
  [9, '#3f7ed0', '#8ebae8', '#d6e3ee', '#f6e6c8', [1.0, 0.94, 0.84], [0.50, 0.56, 0.70], 0.00018, 0],
  [13, '#3a7ad2', '#8ab8ea', '#d6e3ee', '#f3ead8', [1.0, 0.97, 0.92], [0.52, 0.58, 0.72], 0.00016, 0],
  [17, '#3f76c4', '#93b4dc', '#dcdcd4', '#f7dfb4', [1.0, 0.88, 0.70], [0.48, 0.52, 0.68], 0.00020, 0],
  [19, '#2f4f92', '#8684b0', '#f0a877', '#ff8f4e', [1.0, 0.64, 0.42], [0.38, 0.40, 0.57], 0.00028, 0.4],
  [20, ...FLIP], [20.8, ...NIGHT], [24, ...NIGHT],
];

const v3 = a => new THREE.Vector3(...a);
export const SHADOW_SIZE = 4096;

// Shared uniforms: every material spreads these in, so one value here changes the whole world.
export const U = {
  uSunDir: { value: new THREE.Vector3(0, 1, 0) }, uSunTint: { value: v3([1, 1, 1]) }, uShadeMul: { value: v3([0.5, 0.5, 0.7]) },
  uBounce: { value: v3(palette.bounce) }, uHorizon: { value: new THREE.Color() }, uHorizonSun: { value: new THREE.Color() },
  uFog: { value: new THREE.Vector4(...palette.fog) }, uFogDesat: { value: palette.fogDesat },
  uSkyTop: { value: new THREE.Color() }, uSkyMid: { value: new THREE.Color() }, uSunColor: { value: new THREE.Color('#fff6de') },
  uNight: { value: 0 }, uTime: { value: 0 }, uShadowMap: { value: null }, uShadowMat: { value: new THREE.Matrix4() }, uShadowK: { value: 0 },
};

const ca = new THREE.Color(), cb = new THREE.Color();
const mixHex = (target, a, b, t) => target.copy(ca.set(a)).lerp(cb.set(b), t);
export const clock = { hour: 17.4, night: 0 };

export function setTime(hour) {
  hour = ((hour % 24) + 24) % 24;
  clock.hour = hour;
  let i = 0; while (i < KEYS.length - 2 && KEYS[i + 1][0] <= hour) i++;
  const a = KEYS[i], b = KEYS[i + 1], t = (hour - a[0]) / (b[0] - a[0]);
  mixHex(U.uSkyTop.value, a[1], b[1], t); mixHex(U.uSkyMid.value, a[2], b[2], t);
  mixHex(U.uHorizon.value, a[3], b[3], t); mixHex(U.uHorizonSun.value, a[4], b[4], t);
  U.uSunTint.value.set(...a[5]).lerp(v3(b[5]), t); U.uShadeMul.value.set(...a[6]).lerp(v3(b[6]), t);
  U.uFog.value.x = a[7] + (b[7] - a[7]) * t;
  clock.night = U.uNight.value = a[8] + (b[8] - a[8]) * t;
  const day = hour >= 6 && hour < 20, rad = THREE.MathUtils.degToRad;
  const el = day ? rad(Math.max(4, 62 * Math.sin(Math.PI * (hour - 6) / 14))) : rad(38);
  const az = day ? rad(90 + (hour - 6) / 14 * 180) : rad(150);
  U.uSunDir.value.set(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el)); // -z is north
  U.uSunColor.value.set(day ? '#fff6de' : '#c9d6f2');
}
setTime(clock.hour);

// Two-tone lighting. One sun (or moon); each fragment is lit or in shade with a tight terminator. Shade multiplies
// the surface's own colour, so it keeps its hue. sunShadow() reads the cast-shadow map (shadows.js).
export const LIGHT = /* glsl */`
uniform vec3 uSunDir, uSunTint, uShadeMul, uBounce;
uniform sampler2D uShadowMap; uniform mat4 uShadowMat; uniform float uShadowK;
float luma(vec3 c) { return dot(c, vec3(0.2126, 0.7152, 0.0722)); }
float sunShadow(vec3 wp, vec3 n) {
  if (uShadowK < 0.01) return 1.0;
  vec4 p = uShadowMat * vec4(wp + n * 0.18, 1.0);
  vec3 c = p.xyz * 0.5 + 0.5;
  if (c.x < 0.0 || c.x > 1.0 || c.y < 0.0 || c.y > 1.0 || c.z > 1.0) return 1.0;
  float s = 0.0;
  for (int i = -1; i <= 1; i++) for (int j = -1; j <= 1; j++)
    s += step(c.z - 0.00035, texture2D(uShadowMap, c.xy + vec2(float(i), float(j)) * ${(1.25 / SHADOW_SIZE).toFixed(7)}).r);
  vec2 e = abs(c.xy - 0.5) * 2.0;
  return mix(1.0, mix(s / 9.0, 1.0, smoothstep(0.8, 1.0, max(e.x, e.y))), uShadowK);
}
vec3 twoTone(vec3 albedo, vec3 n, float shadow) {
  float ndl = dot(n, uSunDir);
  float lit = smoothstep(-0.05, 0.12, ndl) * shadow;
  float wall = 1.0 - abs(n.y);
  vec3 sun = albedo * uSunTint;
  vec3 form = albedo * mix(uShadeMul, uShadeMul * 1.3 + 0.02, 0.6) + albedo * uBounce * wall * luma(uSunTint);
  vec3 castShade = albedo * uShadeMul + albedo * uBounce * wall * 0.5 * luma(uSunTint);
  vec3 shade = ndl < 0.0 ? form : castShade;
  shade *= min(1.0, 0.62 * luma(sun) / max(luma(shade), 1e-4));
  sun *= mix(1.0, mix(0.82, 1.0, clamp(ndl, 0.0, 1.0)), wall);
  return mix(shade, sun, lit);
}`;

// Smooth noise for surface detail. Everything that looks like material rather than flat paint (the grain of asphalt,
// brick courses, carpet, plaster, leaves) is built from these. They are smooth on purpose: the old detail was a hash
// of floor(position), which draws little squares, and little squares are what made the world read as blocks.
export const NOISE = /* glsl */`
float h21(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h21(i), h21(i + vec2(1.0, 0.0)), f.x), mix(h21(i + vec2(0.0, 1.0)), h21(i + vec2(1.0, 1.0)), f.x), f.y); }
float fbm2(vec2 p) { float a = 0.5, s = 0.0; for (int i = 0; i < 4; i++) { s += a * vn(p); p = p * 2.07 + 7.3; a *= 0.5; } return s; }`;

// Fog to the horizon colour: exponential distance fog plus analytic height fog, capped so far silhouettes survive.
export const FOG = /* glsl */`
uniform vec3 uHorizon, uHorizonSun; uniform vec4 uFog; uniform float uFogDesat;
vec3 horizonColor(vec3 dir) {
  vec2 d = normalize(dir.xz + 1e-5), s = normalize(uSunDir.xz + 1e-5);
  return mix(uHorizon, uHorizonSun, pow(max(dot(d, s), 0.0), 4.0));
}
vec3 fog(vec3 col, vec3 wp) {
  vec3 v = wp - cameraPosition; float d = length(v), k = uFog.z;
  float fd = 1.0 - exp(-uFog.x * d);
  float hi = abs(v.y) > 0.01 ? (exp(-k * cameraPosition.y) - exp(-k * wp.y)) / (k * v.y) * d : exp(-k * cameraPosition.y) * d;
  float f = min(1.0 - (1.0 - fd) * exp(-uFog.y * max(hi, 0.0)), uFog.w);
  col = mix(col, vec3(dot(col, vec3(0.299, 0.587, 0.114))), uFogDesat * f);
  return mix(col, horizonColor(v / max(d, 1e-3)), f);
}`;

// One shared material for anything coloured per vertex (trees, people, hand-built landmarks).
let solid = null, leafy = null;
export function solidMaterial() { return solid ??= makeSolid({}); }
// The same, for trees: crowns get the texture of leaves. (Its own material, so that a green car or a green hoodie does not.)
export function foliageMaterial() { return leafy ??= makeSolid({ LEAFY: 1 }); }
function makeSolid(defines) {
  return new THREE.ShaderMaterial({
    defines,
    uniforms: { ...U },
    vertexColors: true,
    vertexShader: /* glsl */`
      varying vec3 vCol, vN, vWorld;
      #ifdef USE_INSTANCING_COLOR
      attribute float aTint;
      #endif
      void main() {
        mat4 m = modelMatrix;
        #ifdef USE_INSTANCING
        m = m * instanceMatrix;
        #endif
        vCol = color;
        #ifdef USE_INSTANCING_COLOR
        vCol *= mix(vec3(1.0), instanceColor, aTint);
        #endif
        vec4 wp = m * vec4(position, 1.0); vWorld = wp.xyz;
        vN = normalize(mat3(m) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }`,
    fragmentShader: /* glsl */`${LIGHT}${FOG}${NOISE}
      varying vec3 vCol, vN, vWorld;
      void main() {
        vec3 n = normalize(vN), col = vCol;
        #ifdef LEAFY
        if (col.g > col.r * 1.2 && col.g > col.b * 1.2) { // the green of a crown, not the brown of its trunk // leaves: clumps of light and dark through the crown, and close up, the flicker of single leaves
          float d = distance(vWorld, cameraPosition), near = 1.0 - smoothstep(20.0, 80.0, d);
          float clump = fbm2(vWorld.xz * 1.7 + vWorld.y * 1.3), leaf = fbm2(vWorld.xz * 9.0 + vWorld.y * 7.0);
          col *= 0.72 + 0.62 * clump + near * (leaf - 0.5) * 0.7;
          col += vec3(0.05, 0.06, 0.0) * smoothstep(0.55, 0.8, clump) * max(dot(n, uSunDir), 0.0); // sun on the outer leaves
        }
        #endif
        gl_FragColor = vec4(fog(twoTone(col, n, sunShadow(vWorld, n)), vWorld), 1.0);
        #include <colorspace_fragment>
      }`,
  });
}

// Things that give off their own light or stand in for an interior seen through glass. `day` and `night` are the
// colours at noon and at midnight; tickLook() blends them. Vertex colours multiply in, for per-floor variation.
const glows = [];
export function glowMaterial(day, night, opts = {}) {
  const { opacityDayNight, ...rest } = opts;
  const m = new THREE.MeshBasicMaterial({ color: day, ...rest });
  glows.push({ m, day: new THREE.Color(day), night: new THREE.Color(night), o: opacityDayNight });
  return m;
}
export function tickLook() {
  U.uTime.value = performance.now() / 1000;
  for (const g of glows) { g.m.color.copy(g.day).lerp(g.night, clock.night); if (g.o) g.m.opacity = g.o[0] + (g.o[1] - g.o[0]) * clock.night; }
}

// Paint a geometry with one colour as a vertex attribute (so differently coloured parts can be merged into one mesh).
export function paint(geo, hex, k = 1) {
  const c = new THREE.Color(hex), n = geo.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) a.set([c.r * k, c.g * k, c.b * k], i * 3);
  geo.setAttribute('color', new THREE.BufferAttribute(a, 3));
  return geo;
}

// Indoors there is no sun: soft light from the ceiling plus ambient. Vertex colours above 1 read as light fittings.
let indoor = null;
export function interiorMaterial() {
  return indoor ??= new THREE.ShaderMaterial({
    uniforms: { uO: { value: new THREE.Vector2() } },
    vertexColors: true,
    vertexShader: /* glsl */`
      varying vec3 vCol, vN, vW;
      void main() { vCol = color; vN = normalize(mat3(modelMatrix) * normal); vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: /* glsl */`${NOISE}
      uniform vec2 uO; // the building's own origin, so patterns line up with the rooms
      varying vec3 vCol, vN, vW;
      float lum(vec3 c) { return dot(c, vec3(0.2126, 0.7152, 0.0722)); }
      void main() {
        vec3 n = normalize(vN), col = vCol;
        float lh = mod(vW.y - 0.03, 3.8), dist = distance(vW, cameraPosition), near = 1.0 - smoothstep(9.0, 26.0, dist); // lh: height above this floor
        vec2 lp = vW.xz - uO;
        // the ceiling fittings hang on a 4.2 by 3.3 m grid: how close this point is to the nearest one, seen from above
        vec2 lg = vec2(mod(lp.x + 8.5, 4.2) - 2.1, mod(lp.y + 14.85, 3.3) - 1.65); float pool = exp(-dot(lg, lg) * 0.32);
        float shade = 1.0;
        if (max(vCol.r, max(vCol.g, vCol.b)) < 1.02) { // (anything brighter than white is a light fitting, and stays as it is)
          if (n.y > 0.6) {
            if (lh < 0.14) { // the floor: carpet is tufted, hard floors are tiles with joints and a sheen; both sit in pools of light
              float hard = step(0.5, lum(col)), tuft = fbm2(lp * 60.0), wear = fbm2(lp * 3.5);
              col *= 1.0 + near * (tuft - 0.5) * mix(0.30, 0.10, hard) + (wear - 0.5) * 0.12;
              vec2 t = lp / 0.61, tf = min(fract(t), 1.0 - fract(t)) * 0.61; float joint = 1.0 - smoothstep(0.004, 0.011 + dist * 0.0016, min(tf.x, tf.y));
              col *= 1.0 - 0.20 * joint * hard * near; col *= 1.0 + hard * (h21(floor(t)) - 0.5) * 0.05;
              shade = 0.84 + 0.30 * pool;
              vec3 vd = normalize(cameraPosition - vW); col += hard * pow(1.0 - max(vd.y, 0.0), 5.0) * 0.16 * (0.4 + pool); // light lying on a polished floor
            } else { col *= 1.0 + near * (fbm2(lp * 34.0) - 0.5) * 0.10; shade = 0.94 + 0.12 * pool; } // table tops, counters, mattresses
          } else if (n.y < -0.6) { // ceilings: tiles in a grid, a little rough
            vec2 t = lp / 0.61, tf = min(fract(t), 1.0 - fract(t)) * 0.61; float joint = 1.0 - smoothstep(0.005, 0.014 + dist * 0.002, min(tf.x, tf.y));
            col *= 1.0 - 0.13 * joint * near * step(3.0, lh); col *= 1.0 + near * (fbm2(lp * 46.0) - 0.5) * 0.06; shade = 0.96 + 0.10 * pool;
          } else { // walls and the sides of things: the texture of paint, darker where they meet the floor and the ceiling, washed by the nearest light
            float along = dot(lp, vec2(abs(n.z), abs(n.x)));
            col *= 1.0 + near * (fbm2(vec2(along, vW.y) * 22.0) - 0.5) * 0.07 + (fbm2(vec2(along, vW.y) * 0.9) - 0.5) * 0.06;
            shade = mix(0.74, 1.0, smoothstep(0.0, 0.55, lh)) * mix(1.0, 0.86, smoothstep(2.6, 3.3, lh)) * (0.93 + 0.14 * pool);
            col = mix(col, col * 0.5, (1.0 - smoothstep(0.09, 0.105, lh)) * step(0.6, lum(vCol)) * step(lh, 0.2)); // a skirting board along pale walls
          }
        }
        float l = 0.60 + 0.30 * max(n.y, 0.0) + 0.11 * abs(n.x) + 0.04 * abs(n.z) - 0.05 * max(-n.y, 0.0);
        l *= 1.0 - 0.07 * smoothstep(8.0, 30.0, dist); // far ends of a room fall off a little
        gl_FragColor = vec4(min(col * l * shade, vec3(1.0)), 1.0);
        #include <colorspace_fragment>
      }`,
  });
}
