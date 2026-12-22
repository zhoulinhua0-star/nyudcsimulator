// landmarks.js: the Washington around the building, in the game's own hand. The bronze generals on horseback in the
// middle of the traffic circles (Thomas, Logan, Scott), each on its granite pedestal; and, a mile to the south where
// the map itself stops, the Mall: the Washington Monument with its ring of flags, and the Natural History Museum with
// its dome and its columns. Everything stands where it really stands (the same projection as the streets).
// The title screen tours them; in the game the statues are there to walk up to, and the Monument is on the skyline.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { paint, solidMaterial, glowMaterial } from './look.js';
import { toPts } from './geom.js';

const BRONZE = '#4f6f62', BRONZE_D = '#3d584d', GRANITE = '#b9b2a4', GRANITE_D = '#9c958a', MARBLE = '#ece7dc', MARBLE_D = '#ddd6c8';
const prep = (g, col, k = 1) => { if (g.index) g = g.toNonIndexed(); g.deleteAttribute('uv'); return paint(g, col, k); };
const box = (w, h, d, x, y, z, col, k) => prep(new THREE.BoxGeometry(w, h, d).translate(x, y, z), col, k);
const ball = (r, sx, sy, sz, x, y, z, col) => prep(new THREE.SphereGeometry(r, 12, 9).scale(sx, sy, sz).translate(x, y, z), col);
// a tube from a to b (for legs, necks, arms: anything that is long and goes somewhere)
const limb = (a, b, r0, r1, col) => { const va = new THREE.Vector3(...a), vb = new THREE.Vector3(...b), len = va.distanceTo(vb), g = new THREE.CylinderGeometry(r1, r0, len, 8); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), vb.clone().sub(va).normalize())); g.translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2); return prep(g, col); };

// A general on a horse, on a pedestal. Forward is -z. About 4.8 m of bronze on 5 m of granite, as the real ones are.
function equestrian() {
  const P = [], H = 5.0; // top of the pedestal
  P.push(box(9.2, 0.35, 6.2, 0, 0.18, 0, GRANITE_D), box(8.2, 0.35, 5.2, 0, 0.52, 0, GRANITE), box(6.0, 0.7, 3.6, 0, 1.05, 0, GRANITE_D), box(5.2, 2.9, 2.9, 0, 2.85, 0, GRANITE), box(5.8, 0.3, 3.4, 0, 4.45, 0, GRANITE_D), box(5.5, 0.4, 3.1, 0, 4.8, 0, GRANITE));
  P.push(box(3.4, 1.5, 0.06, 0, 2.9, -1.48, GRANITE_D, 0.9), box(3.4, 1.5, 0.06, 0, 2.9, 1.48, GRANITE_D, 0.9)); // the panels where the name is cut
  // the horse: barrel, chest and quarters, neck up and forward, head down a little, one foreleg raised
  P.push(ball(1, 0.62, 0.66, 1.5, 0, H + 2.1, 0.1, BRONZE), ball(1, 0.6, 0.7, 0.7, 0, H + 2.15, -1.05, BRONZE), ball(1, 0.64, 0.72, 0.75, 0, H + 2.15, 1.2, BRONZE));
  P.push(limb([0, H + 2.5, -1.35], [0, H + 3.75, -2.15], 0.46, 0.27, BRONZE), ball(1, 0.2, 0.24, 0.52, 0, H + 3.72, -2.5, BRONZE), box(0.06, 0.2, 0.12, -0.13, H + 4.02, -2.2, BRONZE_D), box(0.06, 0.2, 0.12, 0.13, H + 4.02, -2.2, BRONZE_D));
  P.push(box(0.1, 0.9, 1.0, 0, H + 3.25, -1.62, BRONZE_D)); // mane
  for (const x of [-0.36, 0.36]) { P.push(limb([x, H + 1.75, 1.35], [x, H + 0.95, 1.55], 0.2, 0.13, BRONZE), limb([x, H + 0.95, 1.55], [x, H + 0.12, 1.42], 0.12, 0.1, BRONZE), box(0.26, 0.14, 0.34, x, H + 0.07, 1.38, BRONZE_D)); }
  P.push(limb([0.36, H + 1.7, -1.15], [0.36, H + 0.9, -1.1], 0.19, 0.12, BRONZE), limb([0.36, H + 0.9, -1.1], [0.36, H + 0.12, -1.16], 0.115, 0.1, BRONZE), box(0.26, 0.14, 0.34, 0.36, H + 0.07, -1.2, BRONZE_D));
  P.push(limb([-0.36, H + 1.7, -1.2], [-0.36, H + 1.25, -1.85], 0.19, 0.12, BRONZE), limb([-0.36, H + 1.25, -1.85], [-0.36, H + 0.62, -1.62], 0.115, 0.1, BRONZE), box(0.24, 0.13, 0.3, -0.36, H + 0.56, -1.58, BRONZE_D)); // the raised foreleg
  P.push(limb([0, H + 2.55, 1.85], [0, H + 1.3, 2.3], 0.16, 0.06, BRONZE_D)); // tail
  // the rider: upright, reins in one hand, hat on
  P.push(box(0.7, 0.16, 1.0, 0, H + 2.82, 0.05, BRONZE_D), ball(1, 0.36, 0.52, 0.27, 0, H + 3.55, 0.12, BRONZE), ball(1, 0.19, 0.22, 0.2, 0, H + 4.33, 0.08, BRONZE), box(0.62, 0.05, 0.62, 0, H + 4.5, 0.08, BRONZE_D), box(0.36, 0.2, 0.36, 0, H + 4.62, 0.08, BRONZE_D));
  for (const x of [-0.34, 0.34]) P.push(limb([x, H + 3.0, 0.05], [x * 1.5, H + 2.25, -0.2], 0.17, 0.13, BRONZE), limb([x * 1.5, H + 2.25, -0.2], [x * 1.5, H + 1.55, -0.05], 0.12, 0.1, BRONZE), box(0.16, 0.12, 0.36, x * 1.5, H + 1.5, -0.14, BRONZE_D));
  P.push(limb([-0.36, H + 3.85, 0.1], [-0.42, H + 3.2, -0.3], 0.11, 0.09, BRONZE), limb([-0.42, H + 3.2, -0.3], [-0.2, H + 3.02, -0.75], 0.09, 0.08, BRONZE), limb([0.36, H + 3.85, 0.1], [0.46, H + 3.15, 0.05], 0.11, 0.09, BRONZE), limb([0.46, H + 3.15, 0.05], [0.42, H + 2.8, -0.4], 0.09, 0.08, BRONZE));
  P.push(limb([-0.2, H + 3.02, -0.75], [0, H + 3.6, -2.3], 0.02, 0.02, BRONZE_D)); // reins
  return mergeGeometries(P);
}

export function buildLandmarks({ data, field, heightAt }) {
  const group = new THREE.Group(), mat = solidMaterial(), blockers = [], spots = {};
  const centre = name => { const a = data.areas.find(q => q.name === name); if (!a) return null; const pts = toPts(a.rings[0]); let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9; for (const [x, z] of pts) { x0 = Math.min(x0, x); z0 = Math.min(z0, z); x1 = Math.max(x1, x); z1 = Math.max(z1, z); } return [(x0 + x1) / 2, (z0 + z1) / 2]; };
  // ---- the three generals. Which way each one looks: Logan south-west, down Vermont Avenue to the White House;
  // Thomas and Scott south (rotation is about y; 0 faces north, pi faces south)
  const geo = equestrian(), isle = mergeGeometries([prep(new THREE.CylinderGeometry(14.5, 15, 0.16, 40).translate(0, 0.0, 0), '#6b9460'), prep(new THREE.CylinderGeometry(15.4, 15.6, 0.12, 40).translate(0, -0.04, 0), '#cfc8b8'), prep(new THREE.CylinderGeometry(7.2, 7.2, 0.2, 32).translate(0, 0.02, 0), '#cfc8b8')]); // the island it stands on: lawn, a kerb, paving round the base
  for (const [name, yaw, who, year] of [['Thomas Circle', Math.PI, 'Maj. Gen. George H. Thomas', 1879], ['Logan Circle', Math.PI * 0.75, 'Gen. John A. Logan', 1901], ['Scott Circle', Math.PI, 'Lt. Gen. Winfield Scott', 1874]]) {
    const c = centre(name); if (!c) continue; const m = new THREE.Mesh(geo, mat), y = heightAt(c[0], c[1]); m.position.set(c[0], y, c[1]); m.rotation.y = yaw; group.add(m); const g = new THREE.Mesh(isle, mat); g.position.set(c[0], y + 0.05, c[1]); g.layers.set(1); group.add(g);
    const hx = Math.abs(Math.sin(yaw)) * 3.1 + Math.abs(Math.cos(yaw)) * 4.6, hz = Math.abs(Math.cos(yaw)) * 3.1 + Math.abs(Math.sin(yaw)) * 4.6; blockers.push([c[0] - hx, c[1] - hz, c[0] + hx, c[1] + hz]);
    spots[name] = { x: c[0], y, z: c[1], yaw, who, year };
  }
  // ---- the Mall, south of where the streets were mapped: a lawn that carries on from the edge of the ground
  const zs = field.z0 + field.D, lawnD = 1700, lawn = new THREE.PlaneGeometry(field.W * 2.6, lawnD, 96, 12).rotateX(-Math.PI / 2).translate(field.x0 + field.W / 2, 0, zs + lawnD / 2 - 0.5), lp = lawn.attributes.position;
  const lift = z => Math.min(0.6, Math.max(0, z - zs) * 0.05); // (a hand's breadth above the plain ground the world already lays out to the horizon, starting level with it at the edge of the map)
  for (let i = 0; i < lp.count; i++) lp.setY(i, heightAt(lp.getX(i), zs) + lift(lp.getZ(i)));
  const lawnMesh = new THREE.Mesh(prep(lawn, '#6b9460'), mat); lawnMesh.layers.set(1); group.add(lawnMesh);
  const ground = (x, z) => heightAt(x, zs) + lift(z);
  // the Mall itself: two gravel walks down its length and four rows of elms, as it has had since the 1930s
  { const P = [], gx0 = field.x0 + 40, gx1 = field.x0 + field.W - 40, r = n => { const v = Math.sin(n * 127.1) * 43758.5453; return v - Math.floor(v); };
    for (const z of [1528, 1612]) { const g = new THREE.PlaneGeometry(gx1 - gx0, 9, 40, 1).rotateX(-Math.PI / 2).translate((gx0 + gx1) / 2, 0, z), q = g.attributes.position; for (let i = 0; i < q.count; i++) q.setY(i, ground(q.getX(i), z) + 0.06); P.push(prep(g, '#cdbf9f')); }
    for (const z of [1470, 1496, 1644, 1670]) for (let x = gx0 + 6, k = 0; x < gx1; x += 13.5, k++) { if (z < 1520 && Math.abs(x - 364) < 120) continue; if (Math.abs(x + 431) < 95) continue; // (not across the museum's front, nor on the Monument's own ground)
      const s = 0.85 + r(x + z) * 0.4, y = ground(x, z), jx = x + (r(x * 3 + z) - 0.5) * 2; P.push(prep(new THREE.CylinderGeometry(0.28 * s, 0.4 * s, 5.5 * s, 6).translate(jx, y + 2.75 * s, z), '#5a4634'), prep(new THREE.IcosahedronGeometry(4.6 * s, 1).scale(1, 0.82, 1).translate(jx, y + 8.3 * s, z), k % 3 ? '#4f8a52' : '#5e9a58')); }
    const m = new THREE.Mesh(mergeGeometries(P), mat); group.add(m); }
  // the Washington Monument: 555 feet of marble, a square shaft that narrows, a pyramid on top, and the line a third of
  // the way up where the stone changes colour (they stopped building it for twenty-five years)
  { const x = -431, z = 1583, y = ground(x, z), P = [], sq = (side, h, col, at, top = side) => { const g = new THREE.CylinderGeometry(top / Math.SQRT2, side / Math.SQRT2, h, 4, 1).rotateY(Math.PI / 4).translate(0, at + h / 2, 0); return prep(g, col); };
    P.push(sq(16.8, 46, MARBLE_D, 0, 14.9), sq(14.9, 106.3, MARBLE, 46, 10.5), prep(new THREE.ConeGeometry(10.5 / Math.SQRT2, 16.9, 4, 1).rotateY(Math.PI / 4).translate(0, 152.3 + 8.45, 0), MARBLE), prep(new THREE.CylinderGeometry(46, 46, 0.5, 40).translate(0, 0.1, 0), '#cfc8b8'), prep(new THREE.CylinderGeometry(70, 76, 1.2, 40).translate(0, -0.55, 0), '#77a06a'));
    for (let k = 0; k < 50; k++) { const a = k / 50 * Math.PI * 2, fx = Math.cos(a) * 41, fz = Math.sin(a) * 41; P.push(prep(new THREE.CylinderGeometry(0.09, 0.11, 7.6, 5).translate(fx, 3.9, fz), '#d8d8d8'), box(1.9, 1.05, 0.05, fx + 0.98, 7.0, fz, k % 2 ? '#b22234' : '#3c3b6e')); } // fifty flags
    const m = new THREE.Mesh(mergeGeometries(P), glowMaterial('#f1ece1', '#ffe9c4', { vertexColors: true })); m.position.set(x, y, z); m.layers.set(1); group.add(m); // lit at night, as it is
    spots.Monument = { x, y, z }; }
  // the National Museum of Natural History: a long granite front, a columned portico with a pediment, a green dome on a drum
  { const x = 364, z = 1382, y = ground(x, z), P = [], S = '#d8d2c4', S2 = '#c7c0b1';
    P.push(box(172, 4, 62, 0, 2, 0, S2), box(168, 17, 58, 0, 12.5, 0, S), box(170, 1.2, 60, 0, 21.4, 0, S2), box(60, 5, 46, 0, 24.5, 0, S), box(40, 22, 22, 0, 12.5, 36, S), box(44, 1.2, 24, 0, 23.8, 36, S2)); // (the Mall front is the south side: +z)
    for (let k = 0; k < 8; k++) P.push(prep(new THREE.CylinderGeometry(1.15, 1.3, 17, 12).translate(-17.5 + k * 5, 12.5, 48.6), MARBLE)); // the columns
    P.push(box(42, 1.4, 4.5, 0, 21.9, 48.6, S2), prep(new THREE.ExtrudeGeometry(new THREE.Shape([new THREE.Vector2(-21, 0), new THREE.Vector2(21, 0), new THREE.Vector2(0, 6.4)]), { depth: 4.2, bevelEnabled: false }).translate(0, 22.6, 46.5), S), box(46, 0.9, 16, 0, 3.6, 56, S2), box(50, 0.9, 12, 0, 2.4, 62, S2), box(54, 0.9, 10, 0, 1.2, 68, S2)); // entablature, pediment, steps
    P.push(prep(new THREE.CylinderGeometry(15.5, 16, 9, 24).translate(0, 31.5, 4), S), prep(new THREE.SphereGeometry(15, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2).translate(0, 36, 4), '#6f8a7c'), prep(new THREE.CylinderGeometry(1.6, 2, 4, 10).translate(0, 52.5, 4), '#6f8a7c'));
    for (const sx of [-1, 1]) for (let k = 0; k < 9; k++) { const wx = sx * (27 + k * 6.6); P.push(box(3.2, 9, 0.3, wx, 12, 29.1, '#39424d'), box(3.2, 3.2, 0.3, wx, 5.2, 29.1, '#39424d')); } // windows along the wings
    const m = new THREE.Mesh(mergeGeometries(P), mat); m.position.set(x, y, z); group.add(m); spots.Museum = { x, y, z }; }
  return { group, blockers, spots };
}
