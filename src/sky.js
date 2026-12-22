// sky.js: a painted gradient sky dome. Horizon -> mid -> zenith, a little deeper on the side away from the sun, a
// soft halo and a sun disc. The horizon uses the same horizonColor() as the fog (look.js), so terrain and buildings
// melt into the sky with no seam. It follows the camera, so it never gets closer.
import * as THREE from 'three';
import { U, LIGHT, FOG } from './look.js';

export function buildSky() {
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(7000, 32, 16), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false,
    uniforms: { ...U },
    vertexShader: /* glsl */`
      varying vec3 vDir;
      void main() { vDir = position; gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */`${LIGHT}${FOG}
      uniform vec3 uSkyTop, uSkyMid, uSunColor; uniform float uNight, uTime;
      float hash2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float vnoise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash2(i), hash2(i + vec2(1.0, 0.0)), f.x), mix(hash2(i + vec2(0.0, 1.0)), hash2(i + vec2(1.0, 1.0)), f.x), f.y); }
      float fbm(vec2 p) { float a = 0.5, s = 0.0; for (int i = 0; i < 5; i++) { s += a * vnoise(p); p = p * 2.03 + 11.7; a *= 0.5; } return s; }
      float fbm3(vec2 p) { float a = 0.5, s = 0.0; for (int i = 0; i < 3; i++) { s += a * vnoise(p); p = p * 2.07 + 7.3; a *= 0.5; } return s; }
      // Cumulus towers standing along the horizon, nine places around the compass, some of them empty. Each is a heap of
      // round puffs. Returns how far inside the cloud this direction is (negative: outside); nrm is the way the surface
      // of the puff you are looking at faces (x along the horizon, y up, z toward you), for lighting it like a ball.
      const float CELLS = 9.0, CW = 6.2831853 / 9.0;
      float tower(float az, float e, out vec3 nrm, out float hgt) {
        float fi = floor(az / CW), id = mod(fi, CELLS), r1 = hash2(vec2(id, 1.7)), r2 = hash2(vec2(id, 5.1)), r3 = hash2(vec2(id, 9.4)), r4 = hash2(vec2(id, 13.9));
        hgt = mix(0.22, 0.5, r1); float w = mix(0.2, 0.3, r2), eb = 0.06 + 0.07 * r4, y = e - eb; nrm = vec3(0.0, 0.0, 1.0);
        if (r3 < 0.24 || y < -0.04 || y > hgt * 1.3) return -1.0;
        float x = az - (fi + 0.5) * CW - (r4 - 0.5) * (CW - 2.0 * w - 0.06); if (abs(x) > w + 0.03) return -1.0;
        vec2 p = vec2(x, y) + (vec2(fbm3(vec2(az * 13.0, e * 13.0 - uTime * 0.01) + id * 5.3), fbm3(vec2(az * 13.0 + 31.0, e * 13.0 + uTime * 0.008) + id * 2.1)) - 0.47) * 0.05 + (vnoise(vec2(az * 70.0, e * 70.0) + id) - 0.5) * 0.012; // the edges curl, slowly, and are a little ragged
        float best = -1.0;
        for (int k = 0; k < 9; k++) {
          float fk = float(k), a = hash2(vec2(id * 7.0 + fk, 2.3)), b = hash2(vec2(id * 3.0 + fk, 8.9)), t = (fk + 0.5) / 9.0 * 2.0 - 1.0;
          float cx = t * 0.78 + (a - 0.5) * 0.2, env = 1.0 - cx * cx, rad = hgt * (0.2 + 0.2 * b) * (0.55 + 0.45 * env), cy = max(rad * 0.55, hgt * env * (0.14 + 0.8 * a) - rad * 0.3);
          vec2 q = p - vec2(cx * (w - rad * 0.8), cy); float dd = rad - length(q);
          if (dd > best) { best = dd; vec2 n2 = q / rad; nrm = vec3(n2, sqrt(max(0.0, 1.0 - dot(n2, n2)))); }
        }
        return min(best, (y + 0.006 * vnoise(vec2(az * 34.0, id))) * 3.0); // a flat base
      }
      // round stars: a grid on the sky, one star somewhere in some of its cells
      float stars(vec3 d, float n, float often, float size) {
        vec3 a = abs(d); vec2 uv; float f; // one face of a cube around you, so the grid has no pinch at the top
        if (a.y >= a.x && a.y >= a.z) { uv = d.xz / a.y; f = 1.0; } else if (a.x >= a.z) { uv = d.zy / a.x; f = 2.0 + sign(d.x); } else { uv = d.xy / a.z; f = 5.0 + sign(d.z); }
        vec2 g = uv * n, c = floor(g); float r = hash2(c + f * 17.0); if (r > often) return 0.0;
        vec2 o = vec2(hash2(c + 3.1 + f), hash2(c + 8.7 + f)) * 0.6 + 0.2; float dist = length(g - c - o), tw = 0.72 + 0.28 * sin(uTime * (1.2 + 3.0 * hash2(c + 1.3)) + r * 400.0);
        return smoothstep(size, size * 0.25, dist) * (0.45 + 0.55 * hash2(c + 5.5)) * tw;
      }
      varying vec3 vDir;
      void main() {
        vec3 d = normalize(vDir);
        float h = clamp(d.y, -0.2, 1.0), sd = max(dot(d, uSunDir), 0.0);
        vec3 hor = horizonColor(d);
        vec3 sky = h < 0.18 ? mix(hor, uSkyMid, smoothstep(0.0, 0.18, h)) : mix(uSkyMid, uSkyTop, smoothstep(0.18, 0.85, h));
        sky *= mix(0.92, 1.0, 0.5 + 0.5 * dot(normalize(d.xz + 1e-5), normalize(uSunDir.xz + 1e-5))); // deeper away from the sun
        sky += uSunColor * (0.25 * pow(sd, 16.0) + smoothstep(0.9993, 0.9996, sd));                 // halo and disc
        vec2 cuv = d.xz / (d.y + 0.14) * 1.15 + vec2(uTime * 0.006, uTime * 0.002);                  // clouds: soft, slow, lit from the sun side
        float body = fbm(cuv) * 0.72 + fbm(cuv * 3.1 + 4.0) * 0.28; // big shapes, with a second, finer set of edges on them
        float cl = smoothstep(0.47, 0.66, body) * smoothstep(0.03, 0.22, d.y), thick = smoothstep(0.5, 0.82, fbm(cuv + 0.35 * normalize(uSunDir.xz + 1e-5)));
        vec3 ccol = mix(vec3(1.0, 0.985, 0.96) * (uSunTint * 0.5 + 0.55), uSkyMid * 0.72 + uHorizonSun * 0.2, thick * 0.7);
        ccol = mix(ccol, vec3(0.13, 0.16, 0.26), uNight * 0.92);
        vec2 suv = d.xz / (d.y + 0.3) * vec2(0.5, 2.4) + vec2(uTime * 0.002, 0.0);                    // high cirrus: long thin streaks, far above the rest
        float streak = smoothstep(0.52, 0.8, fbm(suv)) * smoothstep(0.1, 0.5, d.y) * (1.0 - uNight * 0.8);
        sky = mix(sky, mix(sky, vec3(1.0) * (uSunTint * 0.4 + 0.62), 0.45), streak * 0.6);
        ccol += uSunColor * 0.18 * pow(sd, 6.0) * (1.0 - thick);                                       // the edge of a cloud near the sun lights up
        sky = mix(sky, ccol, cl * 0.93);
        // stars come out at dusk, the bright ones first: many small, a few large, each with its own slow twinkle
        float dusk = (1.0 - smoothstep(0.08, 0.5, uSunDir.y)) * (1.0 - uNight), starK = max(uNight, dusk * 0.55) * smoothstep(0.02, 0.3, d.y) * (1.0 - cl);
        if (starK > 0.01) sky += (vec3(0.86, 0.9, 1.0) * stars(d, 90.0, 0.085, 0.11) * uNight + vec3(1.0, 0.96, 0.9) * stars(d, 34.0, 0.2, 0.085) * 1.25) * starK;
        // the towers: sunlit where they face the light and along their tops, in shadow below, in a few flat steps like a painting
        float az = atan(d.x, d.z) + uTime * 0.0016, hgt; vec3 nrm; float dn = tower(az, d.y, nrm, hgt);
        if (dn > 0.0) {
          float dAz = atan(uSunDir.x, uSunDir.z) + uTime * 0.0016 - az; dAz = mod(dAz + 3.14159265, 6.2831853) - 3.14159265;
          vec3 l3 = normalize(vec3(clamp(dAz, -1.0, 1.0) * 0.85, 0.8, 0.12 + 0.5 * smoothstep(1.4, 3.0, abs(dAz)))); // the light comes from the sun's side and from above; from behind you when the sun is at your back
          float lit = clamp(dot(nrm, l3) * 1.25 - 0.3 + 0.22 * (d.y - 0.08) / hgt, 0.0, 1.0) * smoothstep(0.0, 0.03, d.y - 0.07);
          lit = (floor(lit * 4.0) + smoothstep(0.38, 0.62, fract(lit * 4.0))) / 4.0;
          vec3 day = vec3(1.0, 0.975, 0.94) * (uSunTint * 0.45 + 0.6), glow = uHorizonSun * 0.38 + vec3(0.72, 0.34, 0.42);
          vec3 litC = mix(mix(day, glow, dusk), vec3(0.4, 0.45, 0.62), uNight), shadeC = mix(mix(mix(uSkyMid, vec3(0.86, 0.89, 0.96), 0.5), mix(uSkyMid, uSkyTop, 0.35) * 0.95 + vec3(0.08, 0.1, 0.24), dusk), vec3(0.1, 0.12, 0.21), uNight);
          vec3 tc = mix(shadeC, litC, lit); tc = mix(tc, hor, 0.45 * (1.0 - smoothstep(0.02, 0.13, d.y)));
          sky = mix(sky, tc, smoothstep(0.0, 0.006, dn) * smoothstep(0.015, 0.05, d.y));
        }
        gl_FragColor = vec4(sky, 1.0);
        #include <colorspace_fragment>
      }`,
  }));
  mesh.renderOrder = -1;
  mesh.frustumCulled = false;
  mesh.layers.set(1);
  return { mesh, update: cam => mesh.position.copy(cam) };
}
