// street.js: life on L Street. Bikes you can ride, people walking past, and a couple of neighbours who live out here.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { makePerson, pose } from './figure.js';
import { paint, solidMaterial } from './look.js';

const P = (g, col) => { g.deleteAttribute('uv'); return paint(g.index ? g.toNonIndexed() : g, col); };
// a tube between two points in the bike's own space (x across, y up, z along; the front wheel is at -z)
function tube(a, b, r, col) {
  const va = new THREE.Vector3(...a), vb = new THREE.Vector3(...b), len = va.distanceTo(vb), g = new THREE.CylinderGeometry(r, r, len, 6);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), vb.clone().sub(va).normalize())); g.translate(...va.add(vb).multiplyScalar(0.5).toArray());
  return P(g, col);
}
function wheelGeo() {
  const parts = [P(new THREE.TorusGeometry(0.33, 0.022, 6, 22).rotateY(Math.PI / 2), '#1b1c20'), P(new THREE.TorusGeometry(0.305, 0.01, 4, 22).rotateY(Math.PI / 2), '#b9bec4'), P(new THREE.CylinderGeometry(0.03, 0.03, 0.07, 8).rotateZ(Math.PI / 2), '#8b9198')];
  for (let k = 0; k < 10; k++) { const a = k / 10 * Math.PI * 2; parts.push(tube([0, 0, 0], [(k % 2 ? 1 : -1) * 0.012, Math.sin(a) * 0.305, Math.cos(a) * 0.305], 0.004, '#c9ced3')); }
  return mergeGeometries(parts);
}
function makeBike(col) {
  const g = new THREE.Group(), mat = solidMaterial(), dk = '#22242a', F = -0.52, B = 0.5, W = 0.34;
  const frame = [tube([0, W, B], [0, 0.3, 0.02], 0.018, col), tube([0, 0.3, 0.02], [0, 0.82, 0.2], 0.02, col), tube([0, 0.82, 0.2], [0, W, B], 0.014, col), tube([0, 0.78, 0.19], [0, 0.86, -0.36], 0.02, col),
    tube([0, 0.3, 0.02], [0, 0.82, -0.37], 0.022, col), tube([0, 0.9, -0.36], [0, W, F], 0.016, dk), tube([0, 0.82, -0.37], [0, 1.02, -0.33], 0.016, dk), tube([-0.26, 1.02, -0.3], [0.26, 1.02, -0.3], 0.014, dk),
    tube([0, 0.82, 0.2], [0, 0.93, 0.23], 0.014, dk), P(new THREE.SphereGeometry(0.1, 10, 6).scale(0.85, 0.3, 1.35).translate(0, 0.95, 0.23), dk), tube([-0.09, 0.3, 0.02], [0.09, 0.3, 0.02], 0.02, dk),
    P(new THREE.TorusGeometry(0.36, 0.012, 4, 12, Math.PI * 0.75).rotateY(Math.PI / 2).rotateX(-0.35).translate(0, W, B), col), P(new THREE.TorusGeometry(0.36, 0.012, 4, 12, Math.PI * 0.6).rotateY(Math.PI / 2).rotateX(Math.PI * 0.45).translate(0, W, F), col)];
  for (const x of [-0.17, 0.17]) for (const z of [-0.5, -0.74]) frame.push(tube([x, 0.86, z], [x, 1.06, z], 0.006, dk)); // the basket
  for (const y of [0.86, 0.96, 1.06]) { frame.push(tube([-0.17, y, -0.5], [0.17, y, -0.5], 0.006, dk), tube([-0.17, y, -0.74], [0.17, y, -0.74], 0.006, dk), tube([-0.17, y, -0.5], [-0.17, y, -0.74], 0.006, dk), tube([0.17, y, -0.5], [0.17, y, -0.74], 0.006, dk)); }
  for (const x of [-0.085, 0, 0.085]) frame.push(tube([x, 0.86, -0.5], [x, 0.86, -0.74], 0.005, dk));
  g.add(new THREE.Mesh(mergeGeometries(frame), mat));
  const wg = wheelGeo(), wheels = [F, B].map(z => { const m = new THREE.Mesh(wg, mat); m.position.set(0, W, z); g.add(m); return m; });
  return { g, wheels };
}

export function createStreet({ scene, nyu, shopFront }) {
  const [cx] = nyu.centre, fz = nyu.front[1], group = new THREE.Group(); scene.add(group);
  // a rack of bikes on the pavement just east of the door
  const rack = new THREE.Mesh(mergeGeometries([0, 1, 2, 3].flatMap(k => [tube([cx + 5.2 + k * 0.85, 0, fz + 2.2], [cx + 5.2 + k * 0.85, 0.8, fz + 2.2], 0.03, '#8b9198'), tube([cx + 5.2 + k * 0.85, 0.8, fz + 2.2], [cx + 5.2 + k * 0.85, 0.8, fz + 2.7], 0.03, '#8b9198'), tube([cx + 5.2 + k * 0.85, 0.8, fz + 2.7], [cx + 5.2 + k * 0.85, 0, fz + 2.7], 0.03, '#8b9198')])), solidMaterial());
  group.add(rack);
  const bikes = ['#b3261e', '#b3261e', '#1f6b4a', '#2c5aa8'].map((col, k) => { const b = makeBike(col); b.g.position.set(cx + 5.55 + k * 0.85, 0, fz + 2.45); b.g.rotation.y = Math.PI / 2 + 0.06 * (k % 2 ? 1 : -1); b.g.rotation.z = 0.1; group.add(b.g); Object.assign(b, { v: 0, yaw: 0, roll: 0, rollV: 0, free: false, down: false }); return b; });
  // two scooters left on the pavement west of the door, the way they are left everywhere: you stand on one, and it is quicker than a bike
  for (const [k, col] of [[0, '#2fbf71'], [1, '#f2c40f']]) {
    const g = new THREE.Group(), mat = solidMaterial(), deck = P(new THREE.BoxGeometry(0.16, 0.05, 0.86).translate(0, 0.12, 0.05), '#2b2d33'), neck = tube([0, 0.12, -0.3], [0, 0.2, -0.38], 0.03, '#2b2d33');
    g.add(new THREE.Mesh(mergeGeometries([deck, neck]), mat));
    // the stem, the bar with its grips, and the front wheel turn together about the stem: that is the steering
    const fork = new THREE.Group(); fork.position.set(0, 0, -0.36); g.add(fork);
    fork.add(new THREE.Mesh(mergeGeometries([tube([0, 0.1, -0.06], [0, 1.05, 0.06], 0.02, col), tube([-0.25, 1.05, 0.06], [0.25, 1.05, 0.06], 0.018, '#22242a'), tube([-0.25, 1.05, 0.06], [-0.14, 1.05, 0.06], 0.024, '#101114'), tube([0.14, 1.05, 0.06], [0.25, 1.05, 0.06], 0.024, '#101114')]), mat));
    const wheels = [-0.42, 0.44].map(z => { const m = new THREE.Mesh(P(new THREE.CylinderGeometry(0.1, 0.1, 0.05, 12).rotateZ(Math.PI / 2), '#22242a'), mat); if (z < 0) { m.position.set(0, 0.1, z + 0.36); fork.add(m); } else { m.position.set(0, 0.1, z); g.add(m); } return m; });
    g.position.set(cx - 5.2 - k * 0.9, 0, fz + 1.7); g.rotation.y = Math.PI / 2 + (k ? 0.5 : -0.2); g.rotation.z = 0.12; group.add(g);
    bikes.push({ g, wheels, fork, kind: 'scooter', stand: true, top: 8.5, fast: 13, v: 0, yaw: 0, roll: 0, rollV: 0, free: false, down: false });
  }
  // people walking the two pavements of L Street, each on a there-and-back beat
  const tones = ['#e3b58f', '#c98f66', '#a5704a', '#7a4f33', '#f0c9a8', '#5c3b28'], hairs = ['#1c1917', '#3b2a1e', '#6b4a2b', '#8a8a8a', '#b08a55'], tops = ['#3f5d7a', '#7a4a52', '#c9b79c', '#44506b', '#2b2d33', '#6d7f5a', '#b5536b', '#d9d4c8'], styles = ['short', 'long', 'bun', 'afro', 'short', 'bald'];
  const rnd = a => a[Math.floor(Math.random() * a.length)];
  const walkers = [];
  for (let k = 0; k < 26; k++) {
    const north = k % 2 === 0, z = north ? fz + 2.6 + Math.random() * 1.6 : shopFront - 2.6 - Math.random() * 1.4, x0 = cx - 130 + Math.random() * 60, x1 = cx + 45 + Math.random() * 60;
    const fig = makePerson({ skin: rnd(tones), hair: rnd(hairs), top: rnd(tops), legs: rnd(['#23252c', '#2f3440', '#4a4037', '#5a6a8a']), style: rnd(styles), hood: Math.random() < 0.4, build: 0.9 + Math.random() * 0.22, shoes: rnd(['#e9e9ea', '#2b2d33', '#7a4a3a']) });
    fig.pack.visible = Math.random() < 0.35; fig.group.position.set(x0 + Math.random() * (x1 - x0), 0, z); group.add(fig.group);
    walkers.push({ fig, x0, x1, dir: Math.random() < 0.5 ? 1 : -1, v: 1.15 + Math.random() * 0.5, phase: Math.random(), wait: 0 });
  }
  // two neighbours who live on this block: a tent against the wall, someone sitting outside it under a blanket
  const extra = [];
  const camp = new THREE.Group(), tx = cx - 22, tz = shopFront - 1.3; camp.position.set(tx, 0, tz); group.add(camp);
  const tent = new THREE.Mesh(mergeGeometries([P(new THREE.CylinderGeometry(0.02, 1.05, 1.15, 4, 1).rotateY(Math.PI / 4).scale(1.25, 1, 0.9).translate(0, 0.575, 0), '#3f6f8f'), P(new THREE.BoxGeometry(2.4, 0.03, 1.7).translate(0, 0.015, 0), '#59606c'),
    P(new THREE.BoxGeometry(0.55, 0.38, 0.38).translate(1.75, 0.19, 0.2), '#8a6f4d'), P(new THREE.SphereGeometry(0.3, 8, 6).scale(1.2, 0.6, 1).translate(1.7, 0.5, 0.2), '#4d5d53')]), solidMaterial());
  camp.add(tent);
  const sitter = makePerson({ skin: '#a5704a', hair: '#8a8a8a', top: '#5d6f5a', legs: '#3a3d44', style: 'short', hood: true }); sitter.pack.visible = false; sitter.group.position.set(-1.9, 0, -0.15); sitter.group.rotation.y = 0.3; camp.add(sitter.group);
  const blanket = new THREE.Mesh(P(new THREE.SphereGeometry(0.5, 10, 6).scale(0.9, 0.35, 1.3).translate(-1.9, 0.5, -0.75), '#8f5d3d'), solidMaterial()); camp.add(blanket);
  const probe = new THREE.Vector3();
  // more of the block's neighbours: tents and bedding along the walls, here as they are on real downtown streets
  for (const [x, z, rot, col] of [[cx - 58, shopFront - 1.25, 0.1, '#5d6f5a'], [cx - 61.5, shopFront - 1.2, -0.15, '#8f5d3d'], [cx + 34, fz + 1.2, 3.1, '#3f5d7a'], [cx - 84, fz + 1.25, 3.2, '#6b6f78'], [cx + 78, shopFront - 1.2, 0.05, '#7a4a52']]) {
    const t2 = tent.clone(); t2.position.set(x - tx, 0, z - tz); t2.rotation.y = rot; camp.add(t2);
    const who = makePerson({ skin: rnd(tones), hair: rnd(hairs), top: col, legs: '#3a3d44', style: rnd(['short', 'long', 'bald']), hood: true }); who.pack.visible = false;
    who.group.position.set(x - tx - 1.8 * Math.cos(rot), 0, z - tz + (z > fz + 10 ? -0.2 : 0.2)); who.group.rotation.y = rot + (z > fz + 10 ? 0.2 : Math.PI); camp.add(who.group); pose(who, { phase: 0, amp: 0, sit: true, t: x });
    extra.push([x - 1.6, z - 0.95, x + 2.2, z + 0.95]);
  }
  for (const [x, z] of [[cx - 37, shopFront - 0.9], [cx + 52, fz + 0.9], [cx - 104, shopFront - 0.9]]) { // someone asleep under a blanket, a cart beside them
    const bed = new THREE.Mesh(mergeGeometries([P(new THREE.SphereGeometry(0.5, 10, 6).scale(1.9, 0.3, 0.62).translate(0, 0.17, 0), '#59606c'), P(new THREE.SphereGeometry(0.15, 8, 6).translate(-0.85, 0.22, 0), '#3a3d44'), P(new THREE.BoxGeometry(2.0, 0.04, 0.8).translate(0, 0.02, 0), '#a8937a'),
      P(new THREE.BoxGeometry(0.55, 0.5, 0.8).translate(1.75, 0.6, 0), '#8b9198'), P(new THREE.SphereGeometry(0.33, 8, 6).scale(1, 0.7, 1.1).translate(1.75, 0.95, 0), '#4d5d53')]), solidMaterial());
    bed.position.set(x - tx, 0, z - tz); camp.add(bed); extra.push([x - 1.1, z - 0.45, x + 2.1, z + 0.45]);
  }
  const blockers = [...extra, [tx - 1.5, tz - 0.9, tx + 2.1, tz + 0.9], [cx + 4.9, fz + 2.1, cx + 8.1, fz + 2.8]];

  return {
    bikes, blockers, walkers,
    // the passer-by a swing would land on. Only the people walking: the neighbours by the tents are not part of this game.
    target(pos, fwd) {
      if (pos.y > 1 || !group.visible) return null; let best = null, bd = 1.5;
      for (const w of walkers) { const dx = w.fig.group.position.x - pos.x, dz = w.fig.group.position.z - pos.z, d = Math.hypot(dx, dz); if (d < bd && (d < 0.7 || (dx * fwd.x + dz * fwd.z) / d > 0.25)) { bd = d; best = w; } }
      return best;
    },
    hit(w, from) { w.flinch = 1; w.hurry = 6; w.wary = 40; w.wait = 0; w.dir = Math.sign(w.fig.group.position.x - from.x) || w.dir; }, // they flinch, and leave the way that is away from you, quickly
    nearBike(pos) { if (pos.y > 0.6) return null; let best = null, bd = 1.7; for (const b of bikes) { if (b.ridden) continue; const d = Math.hypot(b.g.position.x - pos.x, b.g.position.z - pos.z); if (d < bd) { bd = d; best = b; } } return best; },
    mount(b, player) { b.ridden = true; b.free = b.down = false; player.rig.add(b.g); b.g.position.set(0, 0, 0); b.g.rotation.set(0, 0, 0); player.state.ride = b; player.state.speed = 0; player.state.yaw = player.state.camYaw; player.state.carry = false; },
    dismount(player) {
      const b = player.state.ride; if (!b) return; const yaw = player.state.yaw;
      const v = player.state.speed;
      group.add(b.g); b.g.position.set(player.pos.x, 0, player.pos.z); b.ridden = false; player.state.ride = null; player.state.speed = 0;
      // the bike keeps the speed it had. Slow enough and it stands on its kickstand; otherwise it rolls on without you and goes over.
      Object.assign(b, { v, yaw, roll: v > 0.7 ? player.state.lean + (Math.random() < 0.5 ? -0.07 : 0.07) : 0.1, rollV: 0, free: v > 0.7, down: false });
      b.g.rotation.set(0, yaw, b.roll, 'YXZ'); player.state.lean = 0;
      player.pos.x += Math.cos(yaw) * -0.75; player.pos.z += Math.sin(yaw) * 0.75; player.vel.set(-Math.sin(yaw) * v * 0.8, 0, -Math.cos(yaw) * v * 0.8); // and so do you: you step off still moving
    },
    update(dt, playerPos, visible, world, onFall) {
      group.visible = visible;
      for (const b of bikes) { // a riderless bike: momentum, rolling drag, and an inverted pendulum that speed keeps upright for a while
        if (b.ridden || !b.free) continue;
        if (b.v > 0.02) {
          const nx = b.g.position.x - Math.sin(b.yaw) * b.v * dt, nz = b.g.position.z - Math.cos(b.yaw) * b.v * dt; probe.set(nx, 0, nz); world.collide(probe, 0.4);
          if (Math.hypot(probe.x - nx, probe.z - nz) > 0.01 || world.noRide(probe)) { b.v = 0; b.rollV += b.roll >= 0 ? 1.2 : -1.2; } // it hits something and stops dead
          else { b.g.position.x = nx; b.g.position.z = nz; for (const w of b.wheels) w.rotation.x -= b.v * dt / 0.34; }
          b.v = Math.max(0, b.v - (0.45 + 0.012 * b.v * b.v) * dt); b.yaw -= Math.tan(b.roll) * 9.81 / Math.max(b.v, 1.5) * dt * 0.5; // a leaning bike steers into its lean
        }
        const steady = Math.min(1, b.v / 4.5);
        b.rollV += (9.81 / 0.95 * Math.sin(b.roll) * (1 - steady * 0.9) - b.rollV * 1.2 * steady) * dt; b.roll += b.rollV * dt;
        if (Math.abs(b.roll) >= 1.36) { b.roll = Math.sign(b.roll) * 1.36; b.rollV = 0; b.v *= 0.4; if (!b.down) { b.down = true; onFall?.(); } if (b.v < 0.05) b.free = false; }
        b.g.rotation.set(0, b.yaw, b.roll, 'YXZ');
      }
      if (!visible) return;
      const t = performance.now() / 1000;
      pose(sitter, { phase: 0, amp: 0, sit: true, t });
      for (const w of walkers) {
        const g = w.fig.group, near = Math.hypot(g.position.x - playerPos.x, g.position.z - playerPos.z) < 1.3 && playerPos.y < 1;
        const wide = w.wary > 0 && Math.hypot(g.position.x - playerPos.x, g.position.z - playerPos.z) < 2.6 && playerPos.y < 1; // someone you hit keeps their distance for a while
        let v = w.hurry > 0 ? w.v * 2.6 : near || wide || w.wait > 0 ? 0 : w.v; if (w.wait > 0) w.wait -= dt; w.wary = Math.max(0, (w.wary || 0) - dt);
        w.hurry = Math.max(0, (w.hurry || 0) - dt); w.flinch = Math.max(0, (w.flinch || 0) - dt * 1.6);
        g.position.x += w.dir * v * dt; if (g.position.x > w.x1) { w.dir = -1; w.wait = Math.random() * 3; if (w.hurry > 0) { w.hurry = 0; w.wait = 4; } } else if (g.position.x < w.x0) { w.dir = 1; w.wait = Math.random() * 3; if (w.hurry > 0) { w.hurry = 0; w.wait = 4; } } // the end of their walk is the end of their run: they catch their breath, they do not charge back
        g.rotation.y += Math.atan2(Math.sin((w.dir > 0 ? -Math.PI / 2 : Math.PI / 2) - g.rotation.y), Math.cos((w.dir > 0 ? -Math.PI / 2 : Math.PI / 2) - g.rotation.y)) * Math.min(1, dt * 5);
        w.phase = (w.phase + v * dt / 2.9) % 1; w.amp = (w.amp || 0) + ((v ? 0.8 : 0) - (w.amp || 0)) * Math.min(1, dt * 8);
        pose(w.fig, { phase: w.phase, amp: w.amp, run: w.hurry > 0, flinch: w.flinch, t: t + w.x0 });
      }
    },
  };
}
