// terrain.js: the ground mesh and heightAt(x, z), which must agree exactly.
//
// The baked grid (data.terrain) is coarse (~10-30 m). The mesh subdivides each data cell into a finer lattice whose
// vertex heights are bilinear samples of the grid, and splits every lattice quad along the same diagonal. heightAt()
// repeats exactly that: bilinear at the four lattice corners, then the triangle the point falls in. So the player,
// trees and building pads sit on the drawn surface, never floating or sinking.
import * as THREE from 'three';
import { U, LIGHT, FOG, NOISE, palette } from './look.js';

export function makeHeightField(t) {
  const { x0, z0, dx, dz, nx, nz, h } = t;
  const grid = (x, z) => { // bilinear on the data grid, clamped at the edges
    const fx = Math.min(Math.max((x - x0) / dx, 0), nx - 1.0001), fz = Math.min(Math.max((z - z0) / dz, 0), nz - 1.0001);
    const i = fx | 0, j = fz | 0, u = fx - i, v = fz - j, k = j * nx + i;
    return (h[k] * (1 - u) + h[k + 1] * u) * (1 - v) + (h[k + nx] * (1 - u) + h[k + nx + 1] * u) * v;
  };
  // lattice: ~6 m cells, at most 256 per side
  const W = dx * (nx - 1), D = dz * (nz - 1);
  const sx = Math.min(256, Math.ceil(W / 6)), sz = Math.min(256, Math.ceil(D / 6)), cx = W / sx, cz = D / sz;
  const heightAt = (x, z) => {
    const fx = Math.min(Math.max((x - x0) / cx, 0), sx - 1e-4), fz = Math.min(Math.max((z - z0) / cz, 0), sz - 1e-4);
    const i = fx | 0, j = fz | 0, u = fx - i, v = fz - j;
    const X = x0 + i * cx, Z = z0 + j * cz;
    const a = grid(X, Z), b = grid(X + cx, Z), c = grid(X, Z + cz), d = grid(X + cx, Z + cz);
    return u + v <= 1 ? a + (b - a) * u + (c - a) * v : d + (c - d) * (1 - u) + (b - d) * (1 - v);
  };
  return { heightAt, grid, x0, z0, W, D, sx, sz, cx, cz };
}

// The terrain mesh, textured with the painted ground canvas (ground.js) in world space, plus an apron out to the
// horizon so the edge of the data never shows as a cliff against the sky.
export function buildTerrain(field, groundTex, lampTex, hole = [0, 0, 0, 0]) { // hole: [x0, z0, x1, z1] left open (a building with basements)
  const { grid, x0, z0, W, D, sx, sz, cx, cz } = field;
  const pos = [], idx = [];
  for (let j = 0; j <= sz; j++) for (let i = 0; i <= sx; i++) {
    const x = x0 + i * cx, z = z0 + j * cz;
    pos.push(x, grid(x, z), z);
  }
  const row = sx + 1;
  for (let j = 0; j < sz; j++) for (let i = 0; i < sx; i++) {
    const a = j * row + i, b = a + 1, c = a + row, d = c + 1;
    idx.push(a, c, b, c, d, b); // diagonal c-b: heightAt() splits the same way
  }
  // apron: every border vertex is pushed 8 km straight out at its own height, so the ground runs on to the horizon
  // with no seam or gap (outside the data it takes the plain ground colour)
  const ring = [];
  for (let i = 0; i <= sx; i++) ring.push(i);
  for (let j = 1; j <= sz; j++) ring.push(j * row + sx);
  for (let i = sx - 1; i >= 0; i--) ring.push(sz * row + i);
  for (let j = sz - 1; j >= 1; j--) ring.push(j * row);
  const base = pos.length / 3, mx = x0 + W / 2, mz = z0 + D / 2;
  ring.forEach(v => {
    const x = pos[v * 3], z = pos[v * 3 + 2];
    const ox = Math.abs(x - mx) > W / 2 - 0.01 ? Math.sign(x - mx) : 0, oz = Math.abs(z - mz) > D / 2 - 0.01 ? Math.sign(z - mz) : 0;
    pos.push(x + ox * 8000, pos[v * 3 + 1], z + oz * 8000);
  });
  ring.forEach((v, k) => { const w = ring[(k + 1) % ring.length], s0 = base + k, s1 = base + (k + 1) % ring.length; idx.push(v, w, s0, w, s1, s0); });

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  const mat = new THREE.ShaderMaterial({
    uniforms: { ...U, uMap: { value: groundTex }, uRect: { value: new THREE.Vector4(x0, z0, W, D) }, uEdge: { value: new THREE.Color(palette.ground) }, uHole: { value: new THREE.Vector4(...hole) }, uLamp: { value: lampTex } },
    vertexShader: /* glsl */`
      varying vec3 vWorld, vN;
      void main() { vWorld = position; vN = normal; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */`${LIGHT}${FOG}${NOISE}
      uniform sampler2D uMap, uLamp; uniform vec4 uRect, uHole; uniform vec3 uEdge; uniform float uNight;
      varying vec3 vWorld, vN;
      void main() {
        if (vWorld.x > uHole.x && vWorld.x < uHole.z && vWorld.z > uHole.y && vWorld.z < uHole.w) discard;
        vec2 uv = (vWorld.xz - uRect.xy) / uRect.zw;
        bool off = any(lessThan(uv, vec2(0.0))) || any(greaterThan(uv, vec2(1.0)));
        vec3 albedo = off ? uEdge : texture2D(uMap, vec2(uv.x, 1.0 - uv.y)).rgb;
        float dist = distance(vWorld, cameraPosition), near = 1.0 - smoothstep(18.0, 70.0, dist);
        if (!off) { // what the ground is made of, close up: aggregate in asphalt, slabs of paving, blades of grass
          vec2 wp = vWorld.xz; float lum = luma(albedo), green = step(albedo.r * 1.06, albedo.g), dark = (1.0 - green) * (1.0 - step(0.42, lum)), pale = (1.0 - green) * step(0.42, lum);
          albedo *= 1.0 + (fbm2(wp * 0.22) - 0.5) * 0.14; // big, slow patches: wear, old repairs, damp
          if (near > 0.01) {
            float fine = fbm2(wp * 48.0), mid = fbm2(wp * 7.0);
            albedo *= 1.0 + near * (dark * ((fine - 0.5) * 0.42 + (mid - 0.5) * 0.20) + pale * ((fine - 0.5) * 0.16 + (mid - 0.5) * 0.12));
            albedo += dark * near * 0.05 * smoothstep(0.72, 0.9, fbm2(wp * 150.0)); // pale chips of stone in the tar
            vec2 sl = wp / 1.5, j = min(fract(sl), 1.0 - fract(sl)) * 1.5; float joint = 1.0 - smoothstep(0.010, 0.030 + dist * 0.0012, min(j.x, j.y));
            albedo *= 1.0 - 0.26 * joint * near * pale; albedo *= 1.0 + pale * near * (h21(floor(sl)) - 0.5) * 0.09; // slab joints, and no two slabs quite the same
            float blades = fbm2(wp * vec2(70.0, 26.0)), clump = fbm2(wp * 2.6);
            albedo = mix(albedo, albedo * (0.60 + 0.80 * blades) * (0.82 + 0.36 * clump) + vec3(0.02, 0.035, 0.0) * clump, green * near);
          }
        }
        vec3 n = normalize(vN), lit = twoTone(albedo, n, sunShadow(vWorld, n));
        if (!off) lit += albedo * vec3(1.0, 0.78, 0.5) * texture2D(uLamp, vec2(uv.x, 1.0 - uv.y)).r * uNight * 0.9; // street lamp pools
        gl_FragColor = vec4(fog(lit, vWorld), 1.0);
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.layers.set(1); // receives shadows, never casts
  const group = new THREE.Group();
  group.add(mesh);
  return group;
}
