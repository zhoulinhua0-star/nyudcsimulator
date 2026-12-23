// chute.js: the parachute. Nobody dies in this building, and from the fourth floor up nobody even lands hard: a
// bedsheet off the ninth-floor pile opens over whoever is falling. It is a dome of coloured gores on eight shoelaces,
// drawn with the same material as everything else so that it sits in the same light and fog.
//
//   const c = makeCanopy('#57068c', '#f1eee6'); scene.add(c.group);
//   c.group.position.copy(feet); c.set(open 0..1, leanX, leanZ, t); ... c.collapse(k 0..1, driftX, driftZ); c.dispose();
import * as THREE from 'three';
import { solidMaterial } from './look.js';
import { NO_CAST } from './shadows.js';

const GORES = 10, R = 1.8, RISE = 1.05, HANG = 2.35, HARNESS = 1.42; // the dome's half-width and height; how far above the shoulders it rides
const lineMat = new THREE.LineBasicMaterial({ color: '#a9a498' });

function dome(a, b) { // a shallow cap, outside and inside, coloured gore by gore; scalloped a little at the hem
  const src = new THREE.SphereGeometry(1, GORES * 2, 5, 0, Math.PI * 2, 0, Math.PI * 0.46).toNonIndexed(), P = src.attributes.position, n = P.count;
  const pos = new Float32Array(n * 6), col = new Float32Array(n * 6), A = new THREE.Color(a), B = new THREE.Color(b), v = new THREE.Vector3();
  for (let i = 0; i < n; i += 3) {
    let cx = 0, cz = 0; for (let k = 0; k < 3; k++) { cx += P.getX(i + k); cz += P.getZ(i + k); }
    const gore = Math.floor(((Math.atan2(cz, cx) / (Math.PI * 2) + 1) % 1) * GORES), c = gore % 2 ? B : A;
    for (let k = 0; k < 3; k++) {
      v.fromBufferAttribute(P, i + k); const hem = Math.max(0, 1 - v.y / 0.35), ang = Math.atan2(v.z, v.x);
      v.y -= hem * 0.09 * (0.5 + 0.5 * Math.cos(ang * GORES)); // the hem dips between the lines
      pos.set([v.x * R, v.y * RISE, v.z * R], (i + k) * 3); col.set([c.r, c.g, c.b], (i + k) * 3);
      const j = n + i + (2 - k); pos.set([v.x * R, v.y * RISE - 0.012, v.z * R], j * 3); col.set([c.r * 0.72, c.g * 0.72, c.b * 0.72], j * 3); // the underside: the same cloth, wound the other way, in its own shade
    }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.computeVertexNormals();
  src.dispose(); return g;
}

export function makeCanopy(a = '#57068c', b = '#f1eee6') {
  const group = new THREE.Group(), rig = new THREE.Group(), cloth = new THREE.Mesh(dome(a, b), solidMaterial());
  cloth.layers.set(NO_CAST); cloth.frustumCulled = false;
  const hemY = Math.cos(Math.PI * 0.46) * RISE, hemR = Math.sin(Math.PI * 0.46) * R, pts = [];
  for (let k = 0; k < 8; k++) { const t = (k + 0.5) / 8 * Math.PI * 2; pts.push(0, 0, 0, Math.cos(t) * hemR, HANG, Math.sin(t) * hemR); }
  const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pts), 3));
  const lines = new THREE.LineSegments(lg, lineMat); lines.layers.set(NO_CAST); lines.frustumCulled = false;
  cloth.position.y = HANG - hemY; rig.position.y = HARNESS; rig.add(cloth, lines); group.add(rig);
  return {
    group,
    // open: 0 is a streamer trailing overhead, 1 is full. It overshoots once and settles, the way cloth catching air does.
    set(open, leanX = 0, leanZ = 0, t = 0) {
      const k = Math.max(0, Math.min(1, open)), pop = k < 1 ? 1 + 0.22 * Math.sin(k * Math.PI) * k : 1, w = (0.1 + 0.9 * k * k) * pop, breathe = 1 + 0.025 * Math.sin(t * 2.3) * k;
      rig.scale.set(w * breathe, (1.35 - 0.35 * k) / breathe, w * breathe); rig.rotation.set(leanX, 0, leanZ); rig.position.set(0, HARNESS, 0); lines.visible = true; cloth.scale.set(1, 1, 1); cloth.position.set(0, HANG - hemY, 0);
    },
    // down: the air goes out of it, it settles on the ground a little way downwind, and is gone
    collapse(k, driftX = 0, driftZ = 1) {
      const e = k * k * (3 - 2 * k), gone = Math.max(0, (k - 0.72) / 0.28);
      lines.visible = k < 0.25; rig.rotation.set(rig.rotation.x * (1 - e), 0, rig.rotation.z * (1 - e)); rig.scale.set(1, 1, 1);
      cloth.position.set(driftX * 2.2 * e, (HANG - hemY) * (1 - e) - HARNESS * e + 0.06, driftZ * 2.2 * e); cloth.scale.set((1 + 0.18 * e) * (1 - gone), (1 - 0.9 * e) * (1 - gone), (1 + 0.18 * e) * (1 - gone));
    },
    dispose() { group.removeFromParent(); cloth.geometry.dispose(); lg.dispose(); },
  };
}
