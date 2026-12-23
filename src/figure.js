// figure.js: a person. Rounded, tapered, smooth-shaded low-poly: a hooded torso, a head with hair, arms that bend
// at the elbow and legs that bend at the knee, so a walk reads as a walk. Everyone in the game is built from this
// (the student, staff, professors, people on the street), with different colours, hair and build.
// Forward is -z. Each limb is a chain of pivots: shoulder > elbow, hip > knee.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { palette, solidMaterial, paint } from './look.js';

const prep = (g, col, k = 1) => { g.deleteAttribute('uv'); return paint(g, col, k); };
const cyl = (r0, r1, len, col, y = 0, seg = 10) => prep(new THREE.CylinderGeometry(r0, r1, len, seg, 1).translate(0, y - len / 2, 0), col); // hangs down from y
const ball = (r, sx, sy, sz, x, y, z, col, seg = 12) => prep(new THREE.SphereGeometry(r, seg, Math.max(6, seg - 4)).scale(sx, sy, sz).translate(x, y, z), col);
const boxy = (w, h, d, x, y, z, col) => prep(new THREE.BoxGeometry(w, h, d, 1, 1, 1).translate(x, y, z), col);
const merge = list => mergeGeometries(list.map(g => (g.index ? g.toNonIndexed() : g)));

// the soft dark patch under everyone's feet: it is what makes a figure stand on the floor instead of hovering over it,
// and it works indoors and on phones, where the sun's own shadows may be off. One texture and one material for all.
let shadeMat = null, shadeGeo = null;
const contactShadow = () => {
  if (!shadeMat) { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 2, 32, 32, 32); g.addColorStop(0, 'rgba(0,0,0,0.62)'); g.addColorStop(0.45, 'rgba(0,0,0,0.3)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64);
    shadeMat = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }); shadeGeo = new THREE.PlaneGeometry(1.05, 0.82).rotateX(-Math.PI / 2); shadeGeo.userData.shared = true; } // (shared: whoever throws a figure away must leave this one alone)
  const m = new THREE.Mesh(shadeGeo, shadeMat); m.position.y = 0.02; m.layers.set(1); m.renderOrder = 1; return m; // layer 1: seen, but casts nothing into the sun's shadow map
};
export function makePerson({ top = palette.nyu, legs = '#23252c', skin = '#d9a784', hair = '#2a2220', pack = '#1c1d22', shoes = '#e9e9ea', style = 'short', build = 1, hood = true } = {}) {
  const mat = solidMaterial(), group = new THREE.Group(), body = new THREE.Group();
  const mesh = (list, parent = body) => { const m = new THREE.Mesh(merge(list), mat); parent.add(m); return m; };
  const w = build; // shoulder and hip width
  // torso: tapered, a little flat front to back, rounded shoulders, a hem, the hood resting on the back
  const torso = [
    prep(new THREE.CylinderGeometry(0.2 * w, 0.165 * w, 0.5, 14, 1).scale(1, 1, 0.64).translate(0, 1.18, 0), top),
    ball(0.2 * w, 1, 0.34, 0.64, 0, 1.43, 0, top, 14), ball(0.172 * w, 1, 0.5, 0.66, 0, 0.94, 0, top, 14),
    ball(0.074, 1, 0.9, 0.95, -0.19 * w, 1.405, 0, top), ball(0.074, 1, 0.9, 0.95, 0.19 * w, 1.405, 0, top),
    ball(0.16 * w, 1, 0.6, 0.72, 0, 0.88, 0, legs, 12),
    prep(new THREE.CylinderGeometry(0.052, 0.06, 0.1, 10).translate(0, 1.5, 0), skin),
  ];
  if (hood) torso.push(ball(0.13, 1, 0.5, 0.85, 0, 1.44, 0.075, top), prep(new THREE.TorusGeometry(0.085, 0.03, 6, 14).rotateX(Math.PI / 2).translate(0, 1.47, 0.01), top));
  else torso.push(prep(new THREE.TorusGeometry(0.07, 0.022, 6, 14).rotateX(Math.PI / 2).translate(0, 1.465, 0), top, 1.12)); // a collar
  mesh(torso);
  // head: slightly long, ears, a nose, eyes; hair by style
  const head = new THREE.Group(); head.position.set(0, 1.62, 0); body.add(head);
  const H = [ball(0.112, 0.95, 1.12, 1.02, 0, 0, 0, skin, 16), ball(0.022, 1, 1.3, 0.6, -0.108, -0.01, 0.005, skin, 8), ball(0.022, 1, 1.3, 0.6, 0.108, -0.01, 0.005, skin, 8),
    ball(0.018, 0.9, 1.2, 1.3, 0, -0.02, -0.112, skin, 8), ball(0.012, 1, 1, 0.6, -0.04, 0.012, -0.103, '#1a1614', 6), ball(0.012, 1, 1, 0.6, 0.04, 0.012, -0.103, '#1a1614', 6)];
  const cap = (r, sx, sy, sz, x, y, z, cover = 0.58) => prep(new THREE.SphereGeometry(r, 16, 10, 0, Math.PI * 2, 0, Math.PI * cover).rotateX(0.5).scale(sx, sy, sz).translate(x, y, z), hair);
  if (style === 'afro') H.push(ball(0.155, 1, 0.98, 1, 0, 0.055, 0.015, hair, 14));
  else if (style !== 'bald') {
    H.push(cap(0.121, 0.97, 1.12, 1.05, 0, 0.012, 0.012), ball(0.05, 1.7, 0.5, 0.7, 0.01, 0.098, -0.075, hair, 8)); // crown and a swept fringe
    if (style === 'long') H.push(prep(new THREE.CylinderGeometry(0.105, 0.12, 0.26, 12, 1, false, -Math.PI * 0.62, Math.PI * 1.24).scale(1, 1, 0.9).translate(0, -0.12, 0.02), hair), ball(0.1, 1.1, 0.5, 0.6, 0, -0.24, 0.06, hair));
    if (style === 'bun') H.push(ball(0.055, 1, 1, 1, 0, 0.1, 0.1, hair, 10));
    if (style === 'short') H.push(ball(0.06, 1.2, 0.5, 0.8, -0.03, 0.105, 0.0, hair, 8)); // a bit of volume on top
  }
  mesh(H, head);
  const packMesh = mesh([prep(new THREE.BoxGeometry(0.3, 0.38, 0.13, 2, 2, 2).translate(0, 1.2, 0.165), pack), ball(0.15, 1, 0.35, 0.45, 0, 1.4, 0.165, pack, 10), boxy(0.2, 0.14, 0.03, 0, 1.12, 0.235, pack)]);
  // a limb: upper segment hanging from a pivot, lower segment hanging from the joint below it
  const limb = (x, y, upper, lower, parent = body) => {
    const a = new THREE.Group(), b = new THREE.Group(); a.position.set(x, y, 0); parent.add(a); mesh(upper, a); b.position.set(0, -upper.len, 0); a.add(b); mesh(lower, b);
    return [a, b];
  };
  const up = (r0, r1, len, col) => Object.assign([cyl(r0, r1, len, col), ball(r1, 1, 1, 1, 0, -len, 0, col, 8)], { len });
  const armLow = () => [cyl(0.044, 0.036, 0.25, top), ball(0.04, 1, 1.15, 0.8, 0, -0.285, 0, skin, 8)];
  const legLow = () => [cyl(0.058, 0.046, 0.4, legs), ball(0.062, 0.95, 0.6, 1.9, 0, -0.42, -0.05, shoes, 10), boxy(0.11, 0.025, 0.25, 0, -0.455, -0.045, '#3a3a3c')];
  const [armL, foreL] = limb(-0.222 * w, 1.4, up(0.054, 0.046, 0.28, top), armLow()), [armR, foreR] = limb(0.222 * w, 1.4, up(0.054, 0.046, 0.28, top), armLow());
  const [legL, shinL] = limb(-0.09 * w, 0.9, up(0.078, 0.06, 0.43, legs), legLow()), [legR, shinR] = limb(0.09 * w, 0.9, up(0.078, 0.06, 0.43, legs), legLow());
  const handR = new THREE.Group(); handR.position.set(0, -0.3, -0.03); foreR.add(handR);
  group.add(body); const shadow = contactShadow(); group.add(shadow);
  return { group, body, head, shadow, pack: packMesh, handR, limbs: { armL, armR, legL, legR, foreL, foreR, shinL, shinR } };
}

// A looping curve through [time 0..1, value] keys (Catmull-Rom, so it passes through every key without stopping at it).
const loop = keys => { const n = keys.length; return u => {
  let i = n - 1; for (let j = 0; j < n; j++) if (keys[j][0] > u) { i = j - 1; break; }
  const at = j => keys[(j % n + n) % n][0] + Math.floor(j / n), val = j => keys[(j % n + n) % n][1]; if (i < 0) { i = n - 1; u += 1; }
  const t0 = at(i), t1 = at(i + 1), d = t1 - t0, x = (u - t0) / d, m0 = (val(i + 1) - val(i - 1)) / (t1 - at(i - 1)) * d, m1 = (val(i + 2) - val(i)) / (at(i + 2) - t0) * d;
  return (2 * x * x * x - 3 * x * x + 1) * val(i) + (x * x * x - 2 * x * x + x) * m0 + (-2 * x * x * x + 3 * x * x) * val(i + 1) + (x * x * x - x * x) * m1;
}; };
const OFF = 0.38; // where in its cycle a running foot leaves the ground
const HIP_W = loop([[0, 0.5], [0.6, -0.36], [0.88, 0.56]]), KNEE_W = loop([[0, 0.06], [0.13, 0.28], [0.38, 0.08], [0.6, 0.6], [0.74, 1.05], [0.93, 0.12]]);
const HIP_R = loop([[0, 0.66], [OFF, -0.36], [0.62, 0.6], [0.82, 1.3]]), KNEE_R = loop([[0, 0.3], [0.16, 0.7], [OFF, 0.3], [0.62, 1.95], [0.85, 1.0]]);
let _h = 0, _k = 0;
// one leg at u in its cycle: _h the hip swing (forward positive), _k how far the knee is folded
const stride = (u, r, amp) => { const hw = HIP_W(u), kw = KNEE_W(u); _h = (r ? hw + (HIP_R(u) - hw) * r : hw) * amp; _k = Math.max(0, r ? kw + (KNEE_R(u) - kw) * r : kw) * Math.min(1, amp * 1.4); };
// If the leg in _h, _k would put its shoe through the floor with the hips at height y, fold it (hip and knee together,
// the foot staying where it is over the ground) until the shoe rests on the floor. A few rounds, because folding tilts the shoe.
const THIGH = 0.43, SHIN = 0.4675;
const plant = (lean, y) => {
  const H = 0.9 * Math.cos(lean) + y;
  for (let n = 0; n < 3; n++) {
    const at = _h + lean, as = at - _k, sn = Math.sin(as), f = THIGH * Math.sin(at) + SHIN * sn, sy = H - THIGH * Math.cos(at) - SHIN * Math.cos(as), low = sy + Math.min(0.17 * sn, -0.08 * sn);
    if (low >= 0) return;
    const h0 = _h, k0 = _k, w = Math.min(1, -low / 0.015), ease = w * w * (3 - 2 * w); // it takes hold gradually over the first centimetre and a half, so a knee never jumps as a foot lands or leaves
    const ty = sy - low - H, d = Math.min(THIGH + SHIN - 0.002, Math.max(0.25, Math.hypot(f, ty))); // where the sole's middle should be, from the hip
    const A = Math.acos(Math.max(-1, Math.min(1, (THIGH * THIGH + d * d - SHIN * SHIN) / (2 * THIGH * d)))), K = Math.acos(Math.max(-1, Math.min(1, (THIGH * THIGH + SHIN * SHIN - d * d) / (2 * THIGH * SHIN))));
    _h = h0 + (Math.atan2(f, -ty) + A - lean - h0) * ease; _k = k0 + (Math.PI - K - k0) * ease;
  }
};

// Put a figure in a pose. s: { phase 0..1 of the stride, amp 0..1 how much it is moving, run, air, sit, ride (crank
// angle or null), carry, punch 0..1, sip 0..1, talk, t seconds }
export function pose(fig, s) {
  const L = fig.limbs, B = fig.body, sw = Math.sin(s.phase * Math.PI * 2) * s.amp, cw = Math.cos(s.phase * Math.PI * 2) * s.amp, k = s.run ? 1.3 : 1, t = s.t || 0;
  B.rotation.set(0, 0, 0); B.position.set(0, 0, 0); fig.head.rotation.set(0, 0, 0);
  if (s.ride != null) { // on a bike: hips on the saddle, hands on the bars, legs turning the cranks
    const c = s.ride; B.position.set(0, -0.06, 0.2); B.rotation.x = -0.36; fig.head.rotation.x = 0.3;
    L.legL.rotation.set(1.02 + 0.42 * Math.sin(c), 0, 0.05); L.shinL.rotation.x = -1.25 - 0.5 * Math.sin(c - 0.9);
    L.legR.rotation.set(1.02 - 0.42 * Math.sin(c), 0, -0.05); L.shinR.rotation.x = -1.25 + 0.5 * Math.sin(c - 0.9);
    for (const a of [L.armL, L.armR]) a.rotation.set(1.2, 0, 0); L.armL.rotation.z = 0.12; L.armR.rotation.z = -0.12; L.foreL.rotation.x = L.foreR.rotation.x = 0.25;
    return;
  }
  if (s.scoot) { // standing on a scooter: one foot ahead of the other on the deck, knees soft, leaning a little into the bar, a hand on each grip
    const c = s.scoot, fast = Math.min(1, c.v / 9), th = -(0.1 + 0.07 * fast), DECK = 0.145;
    const kick = c.push ? Math.max(0, Math.sin(t * 8.5)) : 0, bob = Math.sin(t * 11) * 0.004 * fast; // from a standstill the back foot pushes off the ground a few times
    B.position.set(0, DECK - 0.022 - 0.03 * kick + bob, 0.13); B.rotation.set(th, 0, 0); fig.head.rotation.set(-th * 0.9 + 0.04, c.bar * 0.6, c.lean * 0.45); // the head stays level and looks where the scooter is turning
    L.legL.rotation.set(0.3 - th, 0, 0.085); L.shinL.rotation.x = -0.42 - 0.2 * kick;
    L.legR.rotation.set(-0.06 - th - 0.5 * kick, 0, -0.085); L.shinR.rotation.x = -0.3 + 0.22 * kick;
    // each hand goes to its grip: where the grip is (the bar may be turned), seen from the shoulder, and the elbow bent as much as that distance leaves
    const UA = 0.28, FA = 0.285, cy = Math.cos(c.bar), sy = Math.sin(c.bar), cs = Math.cos(th), sn = Math.sin(th);
    for (const [arm, fore, sx] of [[L.armL, L.foreL, -1], [L.armR, L.foreR, 1]]) {
      const gx = sx * 0.2 * cy + 0.06 * sy, gz = -0.36 + 0.06 * cy - sx * 0.2 * sy, gy = 1.05; // the grip, in the scooter's own space
      const shx = sx * 0.222 + B.position.x, shy = 1.4 * cs + B.position.y, shz = 1.4 * sn + B.position.z, dx = gx - shx, wy = gy - shy, wz = gz - shz, dy = wy * cs + wz * sn, dz = -wy * sn + wz * cs; // the same, from the shoulder, in the body's own tilted frame
      const D = Math.min(UA + FA - 0.01, Math.hypot(dx, dy, dz)), K = Math.acos(Math.max(-1, Math.min(1, (UA * UA + FA * FA - D * D) / (2 * UA * FA)))), A = Math.acos(Math.max(-1, Math.min(1, (UA * UA + D * D - FA * FA) / (2 * UA * D))));
      arm.rotation.set(Math.atan2(-dz, -dy) - A, 0, Math.asin(Math.max(-1, Math.min(1, dx / D)))); fore.rotation.x = Math.PI - K;
    }
    return;
  }
  if (s.sit) { // seated: thighs level, shins down, hands in the lap
    B.position.y = -0.38; L.legL.rotation.set(1.5, 0, 0.06); L.legR.rotation.set(1.5, 0, -0.06); L.shinL.rotation.x = L.shinR.rotation.x = -1.5;
    L.armL.rotation.set(0.5, 0, 0); L.armR.rotation.set(0.5 + (s.talk ? Math.sin(t * 3) * 0.12 : 0), 0, 0); L.foreL.rotation.x = L.foreR.rotation.x = 0.8;
    return;
  }
  // Walking and running, from the numbers of real gait (hip about 50 degrees forward at foot strike and 15 behind at
  // toe-off, the knee folding past 110 degrees as the leg recovers, under half the stride on the ground when running).
  // u is each leg's place in its own cycle, 0 at foot strike; r is how much of a run it is, 0 to 1.
  const r = Math.min(1, +s.run || 0), a = s.amp, uL = s.phase % 1, uR = (s.phase + 0.5) % 1;
  const lean = -(0.05 + 0.22 * r) * a; // the trunk tips into the run
  // the hips ride a small smooth wave: highest in the float between steps when running, highest over the standing leg when walking.
  // Each leg then bends just as much as it must for its shoe to stay on the floor, so nothing pounds and nothing sinks in.
  const y = (-(0.018 - 0.014 * Math.cos((uL - 0.3) * Math.PI * 4)) * (1 - r) - (0.034 - 0.024 * Math.cos((uL - 0.44) * Math.PI * 4)) * r) * a;
  stride(uL, r, a); plant(lean, y); const hL = _h, kL = _k; stride(uR, r, a); plant(lean, y); const hR = _h, kR = _k;
  L.legL.rotation.set(hL, 0, 0); L.shinL.rotation.x = -kL; L.legR.rotation.set(hR, 0, 0); L.shinR.rotation.x = -kR;
  const side = Math.cos((uL - 0.2) * Math.PI * 2) * a; // +1 with the weight on the left foot
  B.position.set(-side * 0.018, y + Math.sin(t * 1.6) * 0.004 * (1 - a), 0); B.rotation.set(lean, -sw * (0.06 + 0.05 * r), -side * 0.025); fig.head.rotation.set(-lean * 0.75, sw * (0.05 + 0.04 * r), side * 0.02); // the hips turn with the leading leg; the head stays level and looks where it is going
  // arms opposite the legs: loose and long in a walk; in a run, elbows near a right angle, driving back harder than forward, hands coming a little across the chest
  const aL = Math.sin((uR - (0.63 - 0.05 * r)) * Math.PI * 2) * a, aR = Math.sin((uL - (0.63 - 0.05 * r)) * Math.PI * 2) * a, swingF = 0.42 + 0.4 * r, swingB = 0.42 + 0.55 * r, bend = 0.18 + a * (0.22 + 1.2 * r);
  L.armL.rotation.set(aL * (aL > 0 ? swingF : swingB) - 0.1 * r * a, -0.32 * r * a, -0.07 - 0.05 * r * a); L.armR.rotation.set(aR * (aR > 0 ? swingF : swingB) - 0.1 * r * a, 0.32 * r * a, 0.07 + 0.05 * r * a);
  L.foreL.rotation.x = bend + aL * (0.22 + 0.2 * r); L.foreR.rotation.x = bend + aR * (0.22 + 0.2 * r);
  if (s.talk) { L.armR.rotation.x = 0.35 + Math.sin(t * 3.1) * 0.14; L.foreR.rotation.x = 1.25 + Math.sin(t * 4.3) * 0.2; } // talking with one hand
  if (s.flinch) { const k = Math.min(1, s.flinch); B.rotation.x += 0.16 * k; L.armL.rotation.set(1.25 * k, 0, -0.28 * k); L.armR.rotation.set(1.25 * k, 0, 0.28 * k); L.foreL.rotation.x = L.foreR.rotation.x = 0.18 + 1.6 * k; fig.head.rotation.x = 0.12 * k; } // hands up, weight back
  if (s.greet) { const k = Math.sin(Math.min(1, s.greet) * Math.PI); if (s.wave) { L.armR.rotation.set(2.75 * k, 0, 0.35 * k); L.foreR.rotation.x = 0.35 + Math.sin(t * 13) * 0.3 * k; } else { L.armR.rotation.set(1.5 * k, 0, 0.08 * k); L.foreR.rotation.x = 0.12; B.rotation.y -= 0.18 * k; } } // a wave is a raised hand; a fist bump is a short straight arm
  if (s.reach) { const k = Math.min(1, s.reach); L.armR.rotation.set(1.28 * k, 0, -0.06 * k); L.foreR.rotation.x = 0.18 + 0.28 * k; B.rotation.y -= 0.1 * k; } // holding something out at chest height: a card to a reader
  if (s.punch) { const p = Math.sin(s.punch * Math.PI); L.armR.rotation.x = 1.55 * p + sw * 0.5 * (1 - p); L.foreR.rotation.x = 1.4 * (1 - p) * (s.punch > 0.5 ? 1 : 0.4); B.rotation.y = -0.35 * p; }
  if (s.sip) { const q = Math.min(1.12, s.sip); L.armR.rotation.set(0.75 * q, 0, -0.3 * q); L.foreR.rotation.x = 1.95 * q; fig.head.rotation.x = -0.28 * Math.max(0, s.sip - 0.6) * 2.5; }
  if (s.carry) { for (const a of [L.armL, L.armR]) a.rotation.x = 2.85; L.foreL.rotation.x = L.foreR.rotation.x = 0.25; }
  if (s.air) { L.legL.rotation.x = 0.55; L.shinL.rotation.x = -0.9; L.legR.rotation.x = -0.2; L.shinR.rotation.x = -0.5; if (!s.carry) { L.armL.rotation.set(0.6, 0, -0.5); L.armR.rotation.set(0.6, 0, 0.5); }
    if (s.tuck) { const k = Math.sin(Math.min(1, s.tuck) * Math.PI); L.legL.rotation.x += 0.85 * k; L.shinL.rotation.x -= 0.9 * k; L.legR.rotation.x += 1.45 * k; L.shinR.rotation.x -= 1.3 * k; if (!s.carry) { L.foreL.rotation.x = L.foreR.rotation.x = 0.3 + 1.2 * k; } } } // the second jump: knees up, arms in
  if (s.hang) { const w = Math.sin(t * 2.1) * 0.1; if (!s.carry) { L.armL.rotation.set(2.72, 0, -0.3); L.armR.rotation.set(2.72, 0, 0.3); L.foreL.rotation.x = L.foreR.rotation.x = 0.42; } L.legL.rotation.x = 0.16 + w; L.shinL.rotation.x = -0.3 - w * 0.6; L.legR.rotation.x = 0.1 - w; L.shinR.rotation.x = -0.24 + w * 0.6; } // under a canopy: a hand on each riser, legs hanging and swinging a little
  if (s.flat) { const k = Math.min(1, s.flat); L.armL.rotation.set(3.05 * k, 0, -0.12); L.armR.rotation.set(3.05 * k, 0, 0.12); L.foreL.rotation.x = L.foreR.rotation.x = 0.1; L.legL.rotation.x = 0.06; L.legR.rotation.x = -0.06; L.shinL.rotation.x = L.shinR.rotation.x = -0.08; } // a dive: arms out ahead, legs straight behind, nothing dangling
}
