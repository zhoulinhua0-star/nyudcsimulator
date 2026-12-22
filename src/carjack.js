// carjack.js: any car parked at the kerb can be taken. It does one thing. You get in, and there is one button:
// CRASH THE BUILDING. The car comes down L Street, swings wide, and goes through the front of 1307 at speed, both sets
// of glass. Then the lights go out, and you wake up on the pavement with the car back in its space.
// (The drive is a set piece: the road is cleared for it, and it always ends the same way.)
import * as THREE from 'three';
import { toPts } from './geom.js';
import { VEST } from './nyu.js';

export function createCarjack({ cars, traffic, data, nyu, player, world, glass, panes, people, audio, toast, tween, hold, release, heat, ui, card, repair, save, opts }) {
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(0, 0, 0, 'YXZ'), v3 = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1), zero = new THREE.Vector3(0, 0, 0);
  const F = nyu.front, hidden = new Set();
  let off = false, woke = false, sat = 0, wasMuted = false, mode = null, car = null, from = null, path = null, s = 0, v = 0, hitOuter = false, hitInner = false, yaw = 0, roll = 0, idle = 0;
  const setCar = (i, x, y, z, a, pitch = 0, rl = 0, scale = one) => { e.set(pitch, a, rl); q.setFromEuler(e); m4.compose(v3.set(x, y, z), q, scale); cars.mesh.setMatrixAt(i, m4); cars.mesh.instanceMatrix.needsUpdate = true; };
  const park = i => { const [x, z, a] = cars.list[i]; setCar(i, x, 0, z, a); };
  const blockOff = i => { const b = cars.blockers[i]; if (!b.keep) b.keep = [...b]; b[0] = b[1] = 1e9; b[2] = b[3] = 1e9 + 1; }, blockOn = i => { const b = cars.blockers[i]; if (b.keep) { b.splice(0, 4, ...b.keep); } };

  // ---- the run: where L Street passes the door, which way a car on the building's side of it travels, and a path
  // that comes down that lane, swings out across the road and turns in square to the door
  function route() {
    let best = null;
    for (const p of data.paths) if (p.k === 'road' && p.w >= 9) { const pts = toPts(p.p); for (let i = 0; i < pts.length - 1; i++) { const [ax, az] = pts[i], [bx, bz] = pts[i + 1], L = Math.hypot(bx - ax, bz - az); if (L < 1) continue; const ux = (bx - ax) / L, uz = (bz - az) / L, t = Math.max(0, Math.min(L, (F[0] - ax) * ux + (F[1] - az) * uz)), cx = ax + ux * t, cz = az + uz * t, d = Math.hypot(F[0] - cx, F[1] - cz); if (!best || d < best.d) best = { d, cx, cz, ux, uz, w: p.w }; } }
    const rx = (F[0] - best.cx) / best.d, rz = (F[1] - best.cz) / best.d; let dx = best.ux, dz = best.uz; if (-dz * rx + dx * rz < 0) { dx = -dx; dz = -dz; } // the building is on the driver's right
    const P = (along, across) => [best.cx + dx * along + rx * across, best.cz + dz * along + rz * across], off = best.w * 0.19, D0 = best.d;
    const pts = [P(-80, off), P(-64, off), P(-31, off), P(-15, -best.w * 0.2), P(-5.5, -best.w * 0.16), P(0, D0 * 0.45), P(0, D0), P(0, D0 + 5), P(0, D0 + 8.4), P(0, D0 + 11)];
    const out = []; let len = 0, sDoor = 0; // a smooth curve through them, measured
    for (let k = 1; k < pts.length - 2; k++) for (let j = 0; j < 22; j++) { const t = j / 22, a = pts[k - 1], b = pts[k], c = pts[k + 1], d = pts[k + 2], f = n => 0.5 * (2 * b[n] + (c[n] - a[n]) * t + (2 * a[n] - 5 * b[n] + 4 * c[n] - d[n]) * t * t + (3 * b[n] - a[n] - 3 * c[n] + d[n]) * t * t * t), x = f(0), z = f(1);
      if (out.length) len += Math.hypot(x - out.at(-1)[0], z - out.at(-1)[1]); out.push([x, z, len]); if (k === 6 && j === 0) sDoor = len; }
    return { pts: out, len, sDoor, sInner: sDoor + 0.33 + VEST.depth };
  }
  const at = dist => { const P = path.pts; let k = 1; while (k < P.length - 1 && P[k][2] < dist) k++; const a = P[k - 1], b = P[k], t = Math.min(1, Math.max(0, (dist - a[2]) / Math.max(1e-6, b[2] - a[2]))); return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, Math.atan2(-(b[0] - a[0]), -(b[1] - a[1]))]; };
  const smashAt = (x, z) => { for (const g of panes) if (g.level === 0 && !g.broken && g.y0 < 1.6 && Math.abs(g.z - z) < 1.1 && g.x1 > x - 1.15 && g.x0 < x + 1.15) glass.smash(g); };

  function enter(i) {
    if (mode) return; hold(); document.exitPointerLock?.(); mode = 'sit'; sat = performance.now(); car = i; from = player.pos.clone(); const [x, z, a] = cars.list[i]; yaw = a; blockOff(i);
    player.state.hidden = true; player.pos.set(x, world.groundAt(x, z, 1), z); player.vel.set(0, 0, 0); audio.thud(); ui('sit'); world.carBoom = 8.5; // the camera stands well back from a car
    toast(opts.wrecks ? 'In again. It still only does one thing.' : 'You are in. The keys were in it. Of course they were. It only does one thing.');
  }
  function leave() {
    if (mode !== 'sit') return; mode = null; world.carBoom = 0; blockOn(car); player.state.hidden = false; player.go(from.x, from.z, from.y + 0.3); car = null; audio.thud(); ui(null); release(); traffic.grace = 1.6; // a moment to get clear of the lane you may have stepped out into
  }
  async function crash() {
    if (mode !== 'sit') return; mode = 'cut'; ui('run'); document.body.classList.add('ko'); audio.tick(180); await tween(0.5, () => {}); if (mode !== 'cut') return; /* (called off while the screen was dark) */
    path = route(); s = 16; v = 9; hitOuter = hitInner = false; roll = 0; traffic.hits = false; wasMuted = heat.muted; heat.muted = true; document.body.classList.add('stunt'); // nobody writes this up pane by pane: it is settled at the end
    let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9; for (const p of path.pts) { x0 = Math.min(x0, p[0]); z0 = Math.min(z0, p[1]); x1 = Math.max(x1, p[0]); z1 = Math.max(z1, p[1]); } traffic.clear(x0 - 7, z0 - 7, x1 + 7, z1 + 7);
    cars.list.forEach(([x, z], i) => { if (i !== car && path.pts.some(p => Math.hypot(p[0] - x, p[1] - z) < 2.7)) { hidden.add(i); blockOff(i); setCar(i, x, -50, z, 0, 0, 0, zero); } }); // nothing parked in the way
    step(0); player.state.camYaw = yaw; mode = 'run'; document.body.classList.remove('ko');
  }
  function step(dt) {
    v = hitOuter ? Math.max(0, v - 26 * dt) : Math.min(17, v + 4.4 * dt); s = Math.min(path.len - 0.5, s + v * dt);
    const [x, z, a] = at(s); let da = a - yaw; da = Math.atan2(Math.sin(da), Math.cos(da)); roll += ((dt ? da / dt : 0) * -0.035 * Math.min(1, v / 14) - roll) * Math.min(1, dt * 6); yaw = a; // it leans out of the turn
    const y = world.groundAt(x, z, 1.2); setCar(car, x, y, z, yaw, hitOuter ? 0.05 * Math.min(1, v / 8) : -0.012, Math.max(-0.09, Math.min(0.09, roll)));
    player.pos.set(x, y, z); player.vel.set(0, 0, 0); player.state.yaw = yaw; let c = yaw - player.state.camYaw; c = Math.atan2(Math.sin(c), Math.cos(c)); player.state.camYaw += c * Math.min(1, dt * 3.2); player.state.camPitch += (-0.24 - player.state.camPitch) * Math.min(1, dt * 2); // the camera rides behind
    const bx = x - Math.sin(yaw) * 2.2, bz = z - Math.cos(yaw) * 2.2; // the front bumper
    if (!hitOuter && s >= path.sDoor - 2.3) { hitOuter = true; smashAt(bx, F[1]); audio.thud(); audio.clatter(); document.body.classList.add('shake'); setTimeout(() => document.body.classList.remove('shake'), 700); for (const p of people.people) if (p.level === 0 && !p.asleep) { p.flinch = 1; } }
    if (!hitInner && s >= path.sInner - 2.3) { hitInner = true; smashAt(bx, nyu.inner[1]); audio.thud(); }
    if (hitInner && v <= 0.05) finale();
  }
  async function finale() {
    if (mode !== 'run') return; mode = 'end'; opts.wrecks = (opts.wrecks || 0) + 1; save();
    await tween(0.8, () => {}); if (mode !== 'end') return; document.body.classList.add('ko'); card(true, opts.wrecks); await tween(3.0, () => {}); if (mode !== 'end') return; /* (reset() has already put everything back) */
    park(car); blockOn(car); for (const i of hidden) { park(i); blockOn(i); } hidden.clear(); car = null; path = null; traffic.hits = true; repair(); heat.muted = wasMuted;
    if (heat.n < 2) heat.add(2 - heat.n); // two write-ups: they know. They cannot prove it was you. They know.
    world.carBoom = 0; player.state.hidden = false; player.go(F[0] - 1.6, F[1] + 4.4, 0.6); player.look(0.5, -0.05); player.state.yaw = 0.5; player.state.lying = 1; ui(null); card(false); document.body.classList.remove('ko', 'stunt'); mode = null;
    woke = true; await tween(1.1, () => {}); if (!woke) return; await tween(0.9, t => { if (woke) player.state.lying = 1 - t; }); if (!woke) return; woke = false; player.state.lying = 0; release();
    toast(opts.wrecks === 1 ? 'You wake up on the pavement. The car is back in its space. The glass is already replaced. Nobody will ever believe you.' : `Reborn, again. That is ${opts.wrecks} cars through the lobby. Mr. Charles Anderson has stopped asking questions.`);
  }
  addEventListener('keydown', ev => { if (mode !== 'sit' || ev.repeat || performance.now() - sat < 400) return; /* (not the same key press that got you in) */ if (ev.code === 'Enter' || ev.code === 'Space') { ev.preventDefault(); crash(); } else if (ev.code === 'Escape' || ev.code === 'Backspace') { ev.preventDefault(); leave(); } });
  return {
    enter, leave, crash, get mode() { return mode; },
    // the parked car you are standing next to, if any (its number)
    set off(v) { off = v; }, // no car can be taken (the game's own checks, which press Use all over the street)
    near(pos) { if (mode || off) return -1; let best = -1, bd = 2.75; for (let i = 0; i < cars.list.length; i++) { const c = cars.list[i], dx = c[0] - pos.x; if (dx > 4 || dx < -4) continue; const d = Math.hypot(dx, c[1] - pos.z); if (d < bd && !hidden.has(i)) { bd = d; best = i; } } return best; },
    update(dt) {
      if (mode === 'sit') { const [x, z] = cars.list[car]; player.pos.set(x, world.groundAt(x, z, 1), z); let c = yaw - player.state.camYaw; c = Math.atan2(Math.sin(c), Math.cos(c)); player.state.camYaw += c * Math.min(1, dt * 2.2); player.state.camPitch += (-0.26 - player.state.camPitch) * Math.min(1, dt * 2.2); idle += dt; setCar(car, x, Math.sin(idle * 38) * 0.004, z, yaw); } // the engine is running: it trembles
      else if (mode === 'run') step(dt);
    },
    // put everything back, wherever it was (the game's own checks, and a reset)
    reset() { if (woke) { woke = false; player.state.lying = 0; release(); } if (car !== null) { park(car); blockOn(car); } for (const i of hidden) { park(i); blockOn(i); } hidden.clear(); const was = mode; mode = null; car = null; path = null; traffic.hits = true; world.carBoom = 0; player.state.hidden = false; ui(null); card(false); if (was === 'run' || was === 'end' || was === 'cut') heat.muted = wasMuted; document.body.classList.remove('stunt'); if (was) { document.body.classList.remove('ko'); if ((was === 'sit' || was === 'cut') && from) player.go(from.x, from.z, from.y + 0.3); release(); } }, // (still at the kerb: back on your feet where you got in)
  };
}
