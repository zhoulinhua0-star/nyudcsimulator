// cars.js: cars parked along the kerbs. One instanced mesh for the whole map: a body that takes each car's own
// colour, a darker cabin with glass, four wheels. They are solid: each adds a box to the world's blockers.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { solidMaterial } from './look.js';
import { toPts, rng } from './geom.js';

function part(geo, hex, tint) { // colour per vertex, and how much the per-car colour applies (body 1, the rest 0)
  if (geo.index) geo = geo.toNonIndexed(); geo.deleteAttribute('uv');
  const n = geo.attributes.position.count, c = new THREE.Color(hex), col = new Float32Array(n * 3), t = new Float32Array(n).fill(tint);
  for (let i = 0; i < n; i++) col.set([c.r, c.g, c.b], i * 3);
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3)); geo.setAttribute('aTint', new THREE.BufferAttribute(t, 1));
  return geo;
}
export function carGeo() { // 4.4 m long along z, 1.8 wide
  const p = [part(new THREE.BoxGeometry(1.78, 0.52, 4.35).translate(0, 0.56, 0), '#ffffff', 1), part(new THREE.BoxGeometry(1.7, 0.16, 4.1).translate(0, 0.86, 0), '#ffffff', 1),
    part(new THREE.BoxGeometry(1.58, 0.5, 2.25).translate(0, 1.17, 0.2), '#161a20', 0), part(new THREE.BoxGeometry(1.62, 0.07, 2.05).translate(0, 1.44, 0.2), '#ffffff', 1),
    part(new THREE.BoxGeometry(1.8, 0.14, 0.1).translate(0, 0.42, -2.2), '#2a2c31', 0), part(new THREE.BoxGeometry(1.8, 0.14, 0.1).translate(0, 0.42, 2.2), '#2a2c31', 0),
    part(new THREE.BoxGeometry(0.34, 0.12, 0.04).translate(-0.6, 0.72, -2.18), '#f3f1e4', 0), part(new THREE.BoxGeometry(0.34, 0.12, 0.04).translate(0.6, 0.72, -2.18), '#f3f1e4', 0),
    part(new THREE.BoxGeometry(0.34, 0.1, 0.04).translate(-0.6, 0.74, 2.18), '#9c1f1f', 0), part(new THREE.BoxGeometry(0.34, 0.1, 0.04).translate(0.6, 0.74, 2.18), '#9c1f1f', 0)];
  for (const x of [-0.82, 0.82]) for (const z of [-1.35, 1.38]) { p.push(part(new THREE.CylinderGeometry(0.33, 0.33, 0.24, 12).rotateZ(Math.PI / 2).translate(x, 0.33, z), '#15161a', 0), part(new THREE.CylinderGeometry(0.19, 0.19, 0.25, 10).rotateZ(Math.PI / 2).translate(x, 0.33, z), '#8b9198', 0)); }
  return mergeGeometries(p);
}

export function buildCars(data, isBuilding, keepClear = [], centre = [0, 0]) {
  const r = rng(11), spots = [], paints = ['#1c1d21', '#2b2f36', '#d9dbde', '#eef0f1', '#8a8f96', '#7a1f1f', '#1f3a5c', '#3d4a3a', '#b9b5a8', '#5c6068', '#23323f'];
  for (const p of data.paths) if (p.k === 'road' && p.w >= 9) {
    const pts = toPts(p.p);
    for (let i = 0; i < pts.length - 1; i++) {
      const [ax, az] = pts[i], [bx, bz] = pts[i + 1], L = Math.hypot(bx - ax, bz - az); if (L < 26) continue;
      const ux = (bx - ax) / L, uz = (bz - az) / L;
      for (const side of [-1, 1]) for (let d = 11 + r() * 4; d < L - 11; d += 5.6 + r() * 0.8) {
        if (r() > 0.74) continue;
        const o = (p.w / 2 - 1.15) * side, x = ax + ux * d - uz * o, z = az + uz * d + ux * o;
        if (isBuilding(x, z) || keepClear.some(k => x > k[0] && x < k[2] && z > k[1] && z < k[3])) continue;
        spots.push([x, z, Math.atan2(-ux * side, -uz * side) + (r() - 0.5) * 0.05]);
      }
    }
  }
  spots.sort((a, b) => Math.hypot(a[0] - centre[0], a[1] - centre[1]) - Math.hypot(b[0] - centre[0], b[1] - centre[1])); // nearest the building first
  const list = spots.slice(0, 620), mesh = new THREE.InstancedMesh(carGeo(), solidMaterial(), list.length), m = new THREE.Matrix4(), c = new THREE.Color(), blockers = [];
  list.forEach(([x, z, a], i) => {
    m.makeRotationY(a).setPosition(x, 0, z); mesh.setMatrixAt(i, m); mesh.setColorAt(i, c.set(paints[Math.floor(r() * paints.length)]));
    const hx = Math.abs(Math.sin(a)) * 2.2 + Math.abs(Math.cos(a)) * 0.9, hz = Math.abs(Math.cos(a)) * 2.2 + Math.abs(Math.sin(a)) * 0.9; blockers.push([x - hx, z - hz, x + hx, z + hz]);
  });
  mesh.frustumCulled = false;
  return { mesh, blockers, count: list.length, list };
}
