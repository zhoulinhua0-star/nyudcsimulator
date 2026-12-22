// traffic.js: cars on the move. Each one follows a street's centre line in the right-hand lane, slows for the car
// ahead and stops for the player, and starts again from the far end when it runs out of street. One of them is a
// police car with a light bar; its siren gets louder as it gets closer (game.js plays it).
import * as THREE from 'three';
import { carGeo } from './cars.js';
import { solidMaterial } from './look.js';
import { toPts, rng } from './geom.js';

export function buildTraffic(data, centre) {
  const r = rng(23), lanes = [], paints = ['#1c1d21', '#2b2f36', '#d9dbde', '#eef0f1', '#8a8f96', '#7a1f1f', '#1f3a5c', '#b9b5a8', '#c9a227', '#23323f'];
  for (const p of data.paths) if (p.k === 'road' && p.w >= 9) {
    const pts = toPts(p.p), segs = []; let len = 0, near = false, dmin = 1e9;
    for (let i = 0; i < pts.length - 1; i++) { const [ax, az] = pts[i], [bx, bz] = pts[i + 1], L = Math.hypot(bx - ax, bz - az); if (L < 0.5) continue; segs.push({ ax, az, ux: (bx - ax) / L, uz: (bz - az) / L, L, at: len }); len += L; const dc = Math.hypot(ax + (bx - ax) / 2 - centre[0], az + (bz - az) / 2 - centre[1]); dmin = Math.min(dmin, dc); if (dc < 380) near = true; }
    if (len < 70 || !near) continue;
    for (const dir of [1, -1]) lanes.push({ segs, len, dir, dmin, off: p.w * 0.19, cars: [] });
  }
  lanes.sort((a, b) => a.dmin - b.dmin); // fill the streets nearest the building first
  const cars = [];
  for (const lane of lanes) for (let s = r() * 40; s < lane.len; s += 26 + r() * 46) { if (cars.length >= 90) break; const c = { lane, s, v: 6 + r() * 4, top: 7.5 + r() * 4, x: 0, z: 0, yaw: 0 }; lane.cars.push(c); cars.push(c); }
  const mesh = new THREE.InstancedMesh(carGeo(), solidMaterial(), Math.max(1, cars.length)), col = new THREE.Color(), m = new THREE.Matrix4();
  cars.forEach((c, i) => mesh.setColorAt(i, col.set(i === 0 ? '#f4f5f6' : paints[Math.floor(r() * paints.length)])));
  mesh.frustumCulled = false; mesh.count = cars.length;
  const police = cars[0]; if (police) police.top = 15;
  const bar = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.13, 0.3), new THREE.MeshBasicMaterial({ color: '#ff2b2b' })); bar.layers.set(1);
  const group = new THREE.Group(); group.add(mesh); if (police) group.add(bar);
  const place = c => { // where the car is: along its lane, offset to the right of the way it is going
    const L = c.lane, d = L.dir > 0 ? c.s : L.len - c.s; let g = L.segs[0]; for (const q of L.segs) { if (q.at > d) break; g = q; }
    const t = d - g.at, ux = g.ux * L.dir, uz = g.uz * L.dir; c.x = g.ax + g.ux * t - uz * L.off; c.z = g.az + g.uz * t + ux * L.off; c.yaw = Math.atan2(-ux, -uz); c.ux = ux; c.uz = uz;
  };
  cars.forEach(place);
  return {
    group, count: cars.length, dynamic: [], call: false, hits: true, struck: null, grace: 0, tunnels: [], cars, // hits: whether a car can hit the player at all; struck: the hit that has just happened, for main.js to act on
    // move every car inside a box somewhere else along its own street (the road is being cleared for a stunt)
    clear(x0, z0, x1, z1) { for (const c of cars) if (c.x > x0 && c.x < x1 && c.z > z0 && c.z < z1) { c.s = (c.s + c.lane.len * 0.5) % c.lane.len; c.v = 0; c.wait = 6; place(c); } }, // call: the police car is answering one (lights on, and it speeds up)
    update(dt, p, visible) {
      group.visible = visible; this.dynamic.length = 0; if (this.grace > 0) this.grace -= dt; if (!visible) return Infinity;
      for (const L of lanes) L.cars.sort((a, b) => a.s - b.s);
      cars.forEach((c, i) => {
        const L = c.lane, k = L.cars.indexOf(c), ahead = L.cars[k + 1], dx = p.x - c.x, dz = p.z - c.z, fwd = dx * c.ux + dz * c.uz, side = Math.abs(-dx * c.uz + dz * c.ux);
        let want = c.top;
        if (ahead && ahead.s - c.s < Math.max(11, c.v * c.v / 17 + 6)) want = Math.min(want, Math.max(0, ahead.v - 1) * (ahead.s - c.s > 6.5 ? 1 : 0));
        // someone is in the road: the driver sees them, takes a moment to react, and brakes as hard as a car can. Step out
        // close in front of one that is moving and it cannot stop in time: it hits you (once; then it waits, shaken).
        const seen = !(c.under > 0.5) && p.y < 2 && fwd > -1 && (this.hits ? fwd < 5 + c.v * 1.3 && side < 1.9 : fwd < 9 + c.v * 1.7 && side < 3.4); // (with hits off they also give way to anyone about to step off the kerb) c.react = seen ? (c.react ?? 0) + dt : 0; c.wait = Math.max(0, (c.wait || 0) - dt);
        if ((seen && c.react > (this.hits ? 0.32 : 0)) || c.wait > 0) want = 0; // (with hits off, every driver is perfect: they see you at once and always stop)
        if (this.hits && !(this.grace > 0) && !(c.under > 0.5) && p.y < 1.6 && c.v > 2.2 && !c.wait && fwd > -2.3 && fwd < 2.95 && side < 1.4) { this.struck = { ux: c.ux, uz: c.uz, v: c.v }; c.v = 0; c.wait = 3.2; }
        c.v += Math.max((this.hits ? -8.5 : -11) * dt, Math.min(want - c.v, 2.6 * dt)); c.v = Math.max(0, c.v);
        c.s += c.v * dt; if (c.s > L.len) { c.s = 0; c.v = c.top * 0.7; }
        place(c); let under = 0; for (const t of this.tunnels) { const d = Math.hypot(c.x - t[0], c.z - t[1]); if (d < t[2]) under = Math.max(under, Math.min(6, (t[2] - d) * 1.3)); } // through a circle, the road dips under the statue's island, as Massachusetts Avenue does at Thomas Circle
        c.under = under; m.makeRotationY(c.yaw).setPosition(c.x, -under, c.z); mesh.setMatrixAt(i, m);
        if (Math.abs(dx) < 14 && Math.abs(dz) < 14 && under < 1) { const hx = Math.abs(c.ux) * 0.9 + Math.abs(c.uz) * 2.2 + 0, hz = Math.abs(c.uz) * 0.9 + Math.abs(c.ux) * 2.2; this.dynamic.push([c.x - Math.abs(c.ux) * 2.2 - Math.abs(c.uz) * 0.9, c.z - Math.abs(c.uz) * 2.2 - Math.abs(c.ux) * 0.9, c.x + Math.abs(c.ux) * 2.2 + Math.abs(c.uz) * 0.9, c.z + Math.abs(c.uz) * 2.2 + Math.abs(c.ux) * 0.9]); }
      });
      mesh.instanceMatrix.needsUpdate = true;
      if (!police) return Infinity;
      const t = performance.now() / 1000; bar.position.set(police.x, 1.56, police.z); bar.rotation.y = police.yaw; bar.material.color.set(!this.call ? '#3a3d44' : Math.floor(t * 5) % 2 ? '#ff2b2b' : '#2b6bff'); police.top = this.call ? 15 : 9;
      return Math.hypot(p.x - police.x, p.z - police.z);
    },
  };
}
