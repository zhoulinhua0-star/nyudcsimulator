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
        vec3 g = floor(d * 520.0);                                                                   // stars
        float st = fract(sin(dot(g, vec3(12.9898, 78.233, 37.719))) * 43758.5453);
        sky += vec3(0.85, 0.9, 1.0) * step(0.9984, st) * (0.4 + 0.6 * fract(st * 91.0)) * uNight * smoothstep(0.02, 0.3, d.y) * (1.0 - cl);
        gl_FragColor = vec4(sky, 1.0);
        #include <colorspace_fragment>
      }`,
  }));
  mesh.renderOrder = -1;
  mesh.frustumCulled = false;
  mesh.layers.set(1);
  return { mesh, update: cam => mesh.position.copy(cam) };
}
