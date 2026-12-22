// honey.js: there is a dog in 702. Officially there is not. Her name is Honey: red-gold with a white muzzle, a white
// stripe up between the eyes, a white chest and collar, white socks, big upright ears and a tail that curls over her
// back. She hides somewhere in the room, a different place each time, and gives herself away with an ear or the tip of
// that tail. Find her and she is yours for as long as you stay on the floor: pet her, throw something, ask for a trick,
// have her follow you. She does not do elevators. Nothing on the map says she is there.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { paint, solidMaterial } from './look.js';

const pick = a => a[Math.floor(Math.random() * a.length)];
const TAN = '#c0722f', TAN_D = '#a85f24', CHEEK = '#cb8646', WHITE = '#f6f1e7', CREAM = '#dca66e', RIM = '#5a3417', EYE = '#3b2212', DARK = '#1d1714';
const prep = (g, col) => { if (g.index) g = g.toNonIndexed(); g.deleteAttribute('uv'); return paint(g, col); };
const ball = (r, sx, sy, sz, x, y, z, col, seg = 10) => prep(new THREE.SphereGeometry(r, seg, Math.max(6, seg - 3)).scale(sx, sy, sz).translate(x, y, z), col);
const tube = (r0, r1, len, col) => prep(new THREE.CylinderGeometry(r1, r0, len, 8).translate(0, -len / 2, 0), col); // hangs down from its top

// Forward is -z. About 43 cm at the shoulder: lean, deep in the chest, tucked at the waist, long in the leg.
// From the photograph: a rich red-gold coat, lighter on the cheeks; a long fine muzzle, white, with a thin white stripe
// running up between the eyes to the forehead; dark almond eyes with darker rims; very large upright ears, cream inside;
// a wide white collar right round the neck that runs down into a white chest; white paws.
function makeDog() {
  const mat = solidMaterial(), root = new THREE.Group(), mesh = (list, parent) => { const m = new THREE.Mesh(mergeGeometries(list), mat); m.layers.set(1); parent.add(m); return m; };
  const body = new THREE.Group(); body.position.set(0, 0.34, 0.2); root.add(body); // pivots at the hips, so she can sit
  mesh([ball(1, 0.092, 0.102, 0.2, 0, 0.012, -0.24, TAN, 12), ball(1, 0.08, 0.082, 0.16, 0, 0.012, -0.06, TAN, 12), ball(1, 0.085, 0.09, 0.1, 0, 0.0, 0.02, TAN_D), // deep ribs, a tucked waist, the quarters
    ball(1, 0.07, 0.03, 0.2, 0, 0.1, -0.18, TAN_D), // the darker line along her back
    ball(1, 0.09, 0.105, 0.1, 0, -0.03, -0.41, WHITE, 12), ball(1, 0.06, 0.05, 0.16, 0, -0.085, -0.27, WHITE), // the white chest, and on under the ribs
    prep(new THREE.CylinderGeometry(0.06, 0.084, 0.12, 12).rotateX(-0.8).translate(0, 0.075, -0.415), WHITE), // the white collar, all the way round
    ball(1, 0.05, 0.03, 0.06, 0, 0.14, -0.4, TAN)], body); // red-gold again at the back of the neck, behind the ears
  const head = new THREE.Group(); head.position.set(0, 0.15, -0.475); body.add(head);
  mesh([ball(1, 0.076, 0.07, 0.088, 0, 0, 0.005, TAN, 12), ball(1, 0.03, 0.035, 0.05, -0.052, -0.018, -0.03, CHEEK, 8), ball(1, 0.03, 0.035, 0.05, 0.052, -0.018, -0.03, CHEEK, 8), // skull; lighter cheeks
    prep(new THREE.CylinderGeometry(0.027, 0.047, 0.15, 10).rotateX(Math.PI / 2).translate(0, -0.02, -0.135), WHITE), ball(0.018, 1.1, 0.8, 1, 0, -0.008, -0.212, DARK, 8), // the long fine muzzle, the nose
    ball(1, 0.0085, 0.012, 0.03, 0, 0.012, -0.088, WHITE, 8), ball(1, 0.009, 0.02, 0.024, 0, 0.04, -0.066, WHITE, 8), ball(1, 0.014, 0.012, 0.03, 0, 0.064, -0.03, WHITE, 8), // the stripe from the muzzle up between the eyes, widening to a patch on the top of her head
    ball(0.0162, 1.22, 0.98, 0.5, -0.045, 0.019, -0.0665, RIM, 8), ball(0.0162, 1.22, 0.98, 0.5, 0.045, 0.019, -0.0665, RIM, 8)], head); // the dark rims that make the eyes almond
  // eyes that blink, each with a point of light in it; a lower jaw that drops when she pants, and the tongue that comes out with it
  const eyes = new THREE.Group(); head.add(eyes); mesh([ball(0.0135, 1.15, 0.95, 0.7, -0.045, 0.019, -0.071, EYE, 8), ball(0.0135, 1.15, 0.95, 0.7, 0.045, 0.019, -0.071, EYE, 8), ball(0.007, 1, 1, 0.7, -0.045, 0.019, -0.0775, DARK, 6), ball(0.007, 1, 1, 0.7, 0.045, 0.019, -0.0775, DARK, 6), /* warm brown eyes, dark pupils */ ball(0.0038, 1, 1, 1, -0.042, 0.024, -0.081, '#ffffff', 5), ball(0.0038, 1, 1, 1, 0.048, 0.024, -0.081, '#ffffff', 5)], eyes);
  const jaw = new THREE.Group(); jaw.position.set(0, -0.04, -0.07); head.add(jaw); mesh([prep(new THREE.BoxGeometry(0.046, 0.014, 0.115).translate(0, -0.006, -0.058), WHITE)], jaw);
  const tongue = mesh([prep(new THREE.BoxGeometry(0.028, 0.008, 0.08).translate(0, 0.004, -0.07), '#e8788a'), ball(0.015, 1, 0.45, 1, 0, 0.0, -0.112, '#e8788a', 6)], jaw); tongue.visible = false;
  const ears = [-1, 1].map(s => { const e = new THREE.Group(); e.position.set(s * 0.05, 0.05, 0.02); e.rotation.z = -s * 0.36; head.add(e); // very large, upright, set wide
    mesh([prep(new THREE.ConeGeometry(0.056, 0.168, 6).scale(1, 1, 0.42).translate(0, 0.084, 0), TAN), prep(new THREE.ConeGeometry(0.036, 0.125, 6).scale(1, 1, 0.3).translate(0, 0.074, -0.013), CREAM)], e); return e; });
  const tail = new THREE.Group(); tail.position.set(0, 0.075, 0.09); body.add(tail); // curls up and over her back
  mesh([prep(new THREE.TorusGeometry(0.066, 0.02, 6, 12, Math.PI * 1.35).rotateY(Math.PI / 2).rotateX(-0.5).translate(0, 0.07, 0.0), TAN_D), ball(0.024, 1, 1, 1, 0, 0.1, -0.083, WHITE, 8)], tail);
  // legs: red-gold, with white wrists and paws in front and white toes behind
  const leg = (x, z, sock) => { const g = new THREE.Group(); g.position.set(x, 0.31, z); root.add(g); mesh(sock ? [tube(0.034, 0.025, 0.215, TAN), prep(new THREE.CylinderGeometry(0.025, 0.024, 0.075, 8).translate(0, -0.25, 0), WHITE), ball(0.031, 1, 0.6, 1.3, 0, -0.297, -0.012, WHITE, 8)]
    : [tube(0.04, 0.026, 0.24, TAN), prep(new THREE.CylinderGeometry(0.026, 0.024, 0.05, 8).translate(0, -0.265, 0), WHITE), ball(0.031, 1, 0.6, 1.3, 0, -0.297, -0.012, WHITE, 8)], g); return g; };
  const legs = { fl: leg(-0.062, -0.2, true), fr: leg(0.062, -0.2, true), hl: leg(-0.068, 0.2, false), hr: leg(0.068, 0.2, false) };
  return { root, body, head, ears, tail, legs, eyes, jaw, tongue };
}
// how she holds herself: sit 0..1, lie 0..1, run phase and how hard, wag speed, head tilt
function poseDog(d, s, t) {
  const sit = s.sit || 0, lie = s.lie || 0, run = s.run || 0, sw = Math.sin((s.phase || 0) * Math.PI * 2) * run;
  d.body.position.set(0, 0.34 - 0.1 * sit - 0.2 * lie + Math.abs(sw) * 0.02, 0.2 - 0.02 * sit); d.body.rotation.set(0.62 * sit + (s.rear || 0), 0, s.roll || 0);
  d.head.rotation.set(-0.5 * sit - 0.12 + 0.2 * lie + Math.sin(t * 1.3) * 0.03, s.look || 0, (s.tilt || 0) + Math.sin(t * 0.7) * 0.02);
  const wag = s.wag || 4, hard = Math.min(1, wag / 12), pant = s.pant || 0, hop = s.hop || 0, crouch = s.crouch || 0; // hop: 0..1, how far into the air part of a jump the legs are tucked; crouch: gathering before it, and taking the landing
  d.tail.rotation.set(-0.25 * sit, 0, Math.sin(t * wag) * (0.3 + 0.45 * hard)); d.body.rotation.y = Math.sin(t * wag) * 0.07 * hard; // when she really means it the whole back half goes
  d.jaw.rotation.x = -pant * (0.4 + 0.08 * Math.sin(t * 21)); d.tongue.visible = pant > 0.25; d.tongue.rotation.x = -0.3 * pant - 0.06 * Math.sin(t * 21); /* (the jaw drops: it opens downward) */ d.body.position.y += Math.sin(t * 21) * 0.004 * pant - 0.04 * crouch; d.head.rotation.x += Math.sin(t * 21) * 0.02 * pant; // panting: mouth open, tongue out, the quick little breaths
  d.eyes.scale.y = Math.sin(t * 0.83 + 1.3) > 0.988 || Math.sin(t * 2.9) > 0.997 ? 0.12 : 1; // a blink
  d.ears.forEach((e, i) => { e.rotation.x = Math.sin(t * 2.1 + i * 2) > 0.96 ? -0.25 : (s.earsBack || 0) * 0.5; });
  const fy = 0.31 + 0.07 * sit - 0.2 * lie, f = -0.2 + 0.13 * sit;
  d.legs.fl.position.set(-0.062, fy, f); d.legs.fr.position.set(0.062, fy, f); d.legs.fl.rotation.x = sw * 0.9 - 1.3 * lie + (s.paw || 0) * -1.3 - 0.7 * hop + 0.25 * crouch; d.legs.fr.rotation.x = -sw * 0.9 - 1.3 * lie - 0.7 * hop + 0.25 * crouch; d.body.rotation.x -= 0.16 * hop; // (in the air the front paws tuck and the nose comes up a little)
  for (const [k, sg] of [['hl', -1], ['hr', 1]]) { const g = d.legs[k]; g.position.set(sg * 0.068, 0.31 - 0.17 * sit - 0.2 * lie, 0.2 - 0.05 * sit); g.rotation.x = sg * sw * 0.9 * (1 - sit) - 1.35 * sit + 1.3 * lie + 0.5 * hop - 0.3 * crouch; g.scale.y = 1 - 0.25 * sit; } // a trot: each front leg moves with the hind leg on the other side
}

export function createHoney({ interior, rooms, player, people, vend, audio, toast, bark, tween, hold, release, choose, staged, where, opts, save, emit, origin, camera, dom, isBusy = () => false }) {
  const [ox, oz] = origin, FLOOR = 6, L = interior.levels[FLOOR], Y = interior.Y(FLOOR), ZN = interior.plan.ZN, XI = interior.plan.XI, dog = makeDog();
  L.group.add(dog.root);
  // where she hides: [her x, z, which way she faces, how she lies, where you stand to look, what you are looking at]
  const HIDES = [
    { x: 1.2, z: ZN - 1.2, yaw: Math.PI / 2, lie: 1, at: [2.05, ZN - 1.2], out: [2.4, ZN - 2.15], what: 'under the bed' },
    { x: 0.95, z: ZN - 3.45, yaw: -Math.PI / 2, lie: 0.75, at: [1.75, ZN - 3.45], out: [2.5, ZN - 2.9], what: 'under the desk' },
    { x: XI - 1.2, z: ZN - 1.2, yaw: -Math.PI / 2, lie: 1, at: [XI - 2.05, ZN - 1.2], out: [XI - 2.4, ZN - 2.15], what: 'under the other bed' },
    { x: 2.55, z: ZN - 0.5, yaw: 0, lie: 0.55, at: [2.55, ZN - 1.35], out: [1.9, ZN - 2.2], what: 'behind the nightstands' },
  ];
  const st = { mode: 'hide', k: 0, x: 0, z: 0, yaw: 0, sit: 0, lie: 1, run: 0, phase: 0, wag: 3, tilt: 0, look: 0, rear: 0, roll: 0, paw: 0, follow: false, lost: 0, whine: 4, told: false, rla: false, fetches: 0, busy: false, misses: 0, earsBack: 0, pant: 0, pantT: 0, hop: 0, crouch: 0, hopT: -1, hops: 0, air: false, v: 0 };
  const hideAt = k => { const h = HIDES[k]; Object.assign(st, { mode: 'hide', k, x: h.x, z: h.z, yaw: h.yaw, sit: 0, lie: h.lie, run: 0, follow: false, wag: 2.5, tilt: 0, rear: 0, roll: 0, paw: 0 }); st.misses = 0; const j = rooms.spots.indexOf(spot); if (j >= 0) rooms.spots.splice(j, 1); for (const q of looks) q.r = 0.95; }; // (while she hides there is nothing of hers in the table: only the four places to look)
  const solid = (x, z) => interior.solid(x + ox, Y + 0.3, z + oz, Y);
  const feet = () => ({ x: player.pos.x - ox, z: player.pos.z - oz }), here = () => where.inside && where.level === FLOOR;
  const woof = (n = 1) => { for (let i = 0; i < n; i++) setTimeout(() => { audio.tick(430); audio.tick(610); }, i * 190); };
  const say = lines => toast(pick(lines)), inRoom = () => interior.roomAt(player.pos) === 'Dorm room 2';
  // tap her, and that is the same as walking up and pressing the button: she is small, and a thumb is not
  if (dom && camera) { let down = null; const v = new THREE.Vector3();
    dom.addEventListener('pointerdown', e => { down = { x: e.clientX, y: e.clientY, t: performance.now(), id: e.pointerId }; });
    dom.addEventListener('pointerup', e => { const d0 = down; down = null; if (!d0 || d0.id !== e.pointerId || performance.now() - d0.t > 400 || Math.hypot(e.clientX - d0.x, e.clientY - d0.y) > 14) return; if (st.mode === 'hide' || st.busy || isBusy() || !here()) return;
      const far = Math.hypot(player.pos.x - ox - st.x, player.pos.z - oz - st.z); if (far > 6) return; v.set(st.x + ox, Y + 0.32, st.z + oz); const dist = camera.position.distanceTo(v); v.project(camera); if (v.z > 1) return;
      const r = dom.getBoundingClientRect(), sx = r.left + (v.x + 1) / 2 * r.width, sy = r.top + (1 - v.y) / 2 * r.height, reach = Math.max(46, 0.42 / dist * r.height / (2 * Math.tan(camera.fov * Math.PI / 360)));
      if (Math.hypot(e.clientX - sx, e.clientY - sy) <= reach) rooms.run(spot); }); }
  // ---- what you can do with her
  async function found() {
    const h = HIDES[st.k]; hold(); st.busy = true;
    try { woof(2); await tween(0.5, t => { st.lie = h.lie * (1 - t); st.x = h.x + (h.out[0] - h.x) * t; st.z = h.z + (h.out[1] - h.z) * t; st.yaw = Math.atan2(-(h.out[0] - h.x), -(h.out[1] - h.z)); st.run = 1; st.phase = t * 3; }); st.mode = 'out'; if (!rooms.spots.includes(spot)) rooms.spots.push(spot); for (const q of looks) q.r = 0; /* once she is out, nothing in the room competes with her for the button */ st.run = 0; st.wag = 18; st.hops = 1; await tween(0.8, () => {}); await tween(0.45, t => { st.sit = t; }); st.pantT = 6; }
    finally { st.busy = false; release(); }
    opts.honey = (opts.honey || 0) + 1; save();
    if (opts.honey === 1) { toast(`You look ${h.what}, and something looks back. Her name is Honey. Officially, 702 does not have a dog.`); setTimeout(() => emit('missed', { from: 'Room 702', text: 'you did not see a dog. there is no dog. (she likes cheese and being told she is a good girl)' }), 6000); }
    else say([`${h.what[0].toUpperCase() + h.what.slice(1)}. Of course. Honey is delighted you found her. Again.`, 'There she is. The tail gave it away.', `Found her, ${h.what}. She thinks she won.`]);
  }
  async function trick() {
    const k = pick(['spin', 'dead', 'paw', 'beg', 'jump', 'jump']); hold(); st.busy = true;
    try {
      if (k === 'spin') { const y0 = st.yaw; await tween(0.4, t => { st.sit = 1 - t; }); await tween(1.5, t => { st.yaw = y0 + t * Math.PI * 4; st.run = 0.8; st.phase = t * 5; }); st.yaw = y0; st.run = 0; await tween(0.45, t => { st.sit = t; }); toast('Two full spins and a sit. She did not need to be asked twice.'); }
      else if (k === 'dead') { await tween(0.3, t => { st.sit = 1 - t; st.lie = t; }); await tween(0.35, t => { st.roll = t * 1.5; }); st.wag = 0.01; await tween(1.2, () => {}); st.wag = 15; await tween(0.3, t => { st.roll = 1.5 * (1 - t); }); await tween(0.3, t => { st.lie = 1 - t; st.sit = t; }); toast('Bang. She drops, one eye open, tail going the whole time. Nobody is fooled.'); }
      else if (k === 'jump') { await tween(0.2, t => { st.sit = 1 - t; }); st.wag = 18; st.hops = 2; woof(); await tween(1.7, () => {}); await tween(0.45, t => { st.sit = t; }); st.pantT = 5; toast('She gathers herself, and jumps: twice, clean off the floor, ears flying. She lands, sits, and looks very pleased with herself.'); }
      else if (k === 'paw') { await tween(0.3, t => { st.paw = t; }); player.state.greet = 1; player.state.wave = false; await tween(0.7, () => {}); await tween(0.25, t => { st.paw = 1 - t; }); toast('A paw, placed in your hand with great seriousness. You have been approved.'); }
      else { await tween(0.35, t => { st.rear = -0.45 * t; }); await tween(0.9, t => { st.tilt = Math.sin(t * Math.PI * 4) * 0.25; }); await tween(0.3, t => { st.rear = -0.45 * (1 - t); }); st.tilt = 0; toast('She sits up tall, paws together, and looks at you like a small polite person.'); }
      const food = ['food', 'pizza'].map(f => vend.has(f) && vend.take(f)).find(Boolean); // a trick is paid for, if you are carrying anything worth being paid in
      if (food) { audio.gulp?.(); await tween(0.6, () => {}); toast(`She did the trick, so she gets the ${food.name}. It is gone in four seconds. She looks for more.`); }
    } finally { st.busy = false; release(); }
  }
  async function fetchIt() {
    hold(); st.busy = true;
    try {
      const f = feet(), d0 = { x: player.fwd.x, z: player.fwd.z }; let far = 0; for (let d = 0.6; d <= 5; d += 0.3) { if (solid(f.x + d0.x * d, f.z + d0.z * d)) break; far = d; } far = Math.max(0.8, far - 0.3);
      const tx = f.x + d0.x * far, tz = f.z + d0.z * far, ball = new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 8), new THREE.MeshBasicMaterial({ color: '#c8e63c' })); ball.layers.set(1); L.group.add(ball);
      player.state.punch = 1; audio.tick(900); const sx = st.x, sz = st.z;
      await tween(0.25, t => { st.sit = 1 - t; });
      await tween(0.55, t => { ball.position.set(f.x + (tx - f.x) * t, Y + 1.2 + Math.sin(t * Math.PI) * 0.6 - 1.15 * t, f.z + (tz - f.z) * t); st.x = sx + (tx - sx) * t * 0.5; st.z = sz + (tz - sz) * t * 0.5; st.yaw = Math.atan2(-(tx - sx), -(tz - sz)); st.run = 1; st.phase = t * 3; });
      await tween(0.4, t => { st.x = sx + (tx - sx) * (0.5 + 0.5 * t); st.z = sz + (tz - sz) * (0.5 + 0.5 * t); st.phase = 3 + t * 2; }); L.group.remove(ball); ball.geometry.dispose(); ball.material.dispose(); woof();
      const bx = f.x + d0.x * 0.9, bz = f.z + d0.z * 0.9, how = ++st.fetches % 4 === 0 ? 'keeps' : pick(['back', 'back', 'sock']);
      if (how !== 'keeps') await tween(0.7, t => { st.x = tx + (bx - tx) * t; st.z = tz + (bz - tz) * t; st.yaw = Math.atan2(-(bx - tx), -(bz - tz)); st.phase = t * 4; });
      st.run = 0; st.pantT = 7; st.yaw = Math.atan2(-(f.x - st.x), -(f.z - st.z)); await tween(0.3, t => { if (how === 'keeps') st.lie = t; else st.sit = t; });
      toast(how === 'back' ? pick(['She brings it straight back and drops it on your foot. Again. Again. Again.', 'Back in three seconds, tail going like a metronome.']) : how === 'sock' ? 'She comes back with a sock instead. It is not your sock. It is nobody\'s sock now.' : 'She lies down on the ball and looks at you. The game is over. She won.');
      if (how === 'keeps') { await tween(1.0, () => {}); await tween(0.3, t => { st.lie = 1 - t; st.sit = t; }); }
    } finally { st.busy = false; release(); }
  }
  // You talk; she answers the only way she can. Nothing she does is words.
  const SAY = [
    { label: 'Tell her about your day', text: 'So. Today. Where do I even start.', act: async () => { await tween(0.9, t => { st.tilt = 0.35 * Math.sin(t * Math.PI); }); await tween(0.9, t => { st.tilt = -0.35 * Math.sin(t * Math.PI); }); await tween(0.4, t => { st.sit = 1 - t; st.lie = t; }); st.wag = 5; await tween(1.1, () => {}); await tween(0.3, t => { st.lie = 1 - t; st.sit = t; });
      toast('She listens to all of it: head one way, then the other. At the bad part she lies down and puts her chin on your shoe. It helps more than it should.'); } },
    { label: 'Tell her you have an exam', text: 'I have an exam tomorrow and I have not started.', act: async () => { st.earsBack = 1; await tween(0.6, t => { st.rear = -0.2 * Math.sin(t * Math.PI); }); audio.tick(380); await tween(0.4, t => { st.sit = 1 - t; st.lie = t; }); st.wag = 1.5; await tween(1.2, () => {}); st.earsBack = 0; await tween(0.3, t => { st.lie = 1 - t; st.sit = t; });
      toast('An enormous yawn, a long sigh through the nose, and she lies down facing the door. Her advice is clear: nap first.'); } },
    { label: 'Ask who is a good girl', text: 'Who is a good girl? Who is it? Is it Honey?', act: async () => { st.wag = 22; const y0 = st.yaw; await tween(0.35, t => { st.sit = 1 - t; }); await tween(1.4, t => { st.yaw = y0 + t * Math.PI * 4; st.run = 0.8; st.phase = t * 5; }); st.yaw = y0; st.run = 0; woof(2); await tween(0.3, t => { st.rear = 0.35 * Math.sin(t * Math.PI); }); await tween(0.25, t => { st.sit = t; }); st.wag = 12;
      toast('She knows this one. Two spins, a bow with her elbows on the floor, and the whole back half of her wagging. It is her. It was always her.'); } },
    { label: 'Tell her a secret', text: 'Come here. Closer. You cannot tell anyone this.', act: async () => { await tween(0.5, t => { st.tilt = 0.3 * t; st.rear = -0.15 * t; }); await tween(0.9, () => {}); audio.tick(1500); await tween(0.2, t => { st.rear = -0.15 + 0.4 * Math.sin(t * Math.PI); }); await tween(0.3, t => { st.tilt = 0.3 * (1 - t); st.rear = -0.15 * (1 - t); });
      toast('She leans in until her nose is on your ear, holds very still, and then sneezes. Your secret is safe. She has already forgotten it.'); } },
    { label: 'Say the word "walk"', text: 'Do you want to go for a... walk?', act: async () => { st.wag = 26; woof(3); await tween(0.15, t => { st.sit = 1 - t; }); const cx = st.x, cz = st.z, a0 = Math.random() * 6.28; await tween(2.8, t => { const a = a0 + t * Math.PI * 4, x = cx + Math.cos(a) * 1.05 * Math.sin(t * Math.PI), z = cz + Math.sin(a) * 1.05 * Math.sin(t * Math.PI); if (!solid(x, z)) { st.yaw = Math.atan2(-(x - st.x), -(z - st.z)) || st.yaw; st.x = x; st.z = z; } st.run = 1; st.phase = t * 14; }); st.x = cx; st.z = cz; st.run = 0; st.hops = 1; st.pantT = 9; await tween(0.9, () => {}); await tween(0.25, t => { st.sit = t; }); st.wag = 14;
      toast('You should not have said it. Two laps of the room at full speed, claws going like rain, and then she sits at the door and stares at the handle.'); } },
    { label: 'Tell her you have to go', text: 'I have to go soon. I am sorry. I will come back.', act: async () => { st.earsBack = 1; st.wag = 1; audio.tick(1250); await tween(0.4, t => { st.paw = t; }); await tween(1.2, t => { st.tilt = -0.2 * Math.sin(t * Math.PI); }); await tween(0.3, t => { st.paw = 1 - t; }); st.earsBack = 0; st.wag = 6;
      toast('Ears flat. One very small sound. She puts a paw on your shoe and leaves it there, in case that settles the matter.'); } },
  ];
  async function talkTo(script) {
    const list = [...SAY].sort(() => Math.random() - 0.5).slice(0, 4), o = script ? SAY[Math.min(script[0] || 0, SAY.length - 1)] : await staged(null, () => choose(list), list.length); if (!o) return;
    hold(); st.busy = true; try { await o.act(); } finally { st.busy = false; st.tilt = 0; st.rear = 0; st.paw = 0; st.earsBack = 0; st.run = 0; release(); }
  }
  // before anything is said, you turn to her and the camera comes round to one side, so she is in the picture and not behind your own back
  const frame = async () => { const f = feet(), d = Math.hypot(st.x - f.x, st.z - f.z), a = Math.atan2(-(st.x - f.x), -(st.z - f.z)), close = !(player.state.boom > 1); let c0 = player.state.camYaw, dc = a + (close ? 0 : 0.32) - c0; dc = Math.atan2(Math.sin(dc), Math.cos(dc)); const p0 = player.state.camPitch, p1 = close ? -(Math.atan2(1.3, Math.max(0.6, d)) + 0.14) : -0.5; player.state.yaw = a; await tween(0.35, t => { const e = t * t * (3 - 2 * t); player.state.camYaw = c0 + dc * e; player.state.camPitch = p0 + (p1 - p0) * e; }); }; // (seen through your own eyes she is dead ahead and a little above the middle, clear of the choices; from behind your shoulder she is just to one side of you)
  async function menu(script) {
    if (!script) { hold(); try { await frame(); } finally { release(); } }
    const list = [{ v: 'pet', label: 'Pet her', text: 'Who is a good girl? It is you. It was always you.' }, { v: 'fetch', label: 'Throw the ball', text: 'Ready? Ready? Go get it!' }, { v: 'trick', label: 'Ask for a trick', text: 'Honey. Show me what you can do.' },
      { v: 'talk', label: 'Talk to her', text: 'Honey. Can I tell you something?' }, st.follow ? { v: 'stay', label: 'Tell her to stay', text: 'Stay. Staaay. Good.' } : { v: 'come', label: 'Come on, Honey', text: 'Come on. Quietly. We were never here.' }, { v: 'bye', label: 'Say goodbye', text: 'Go on. Go and hide. I never saw you.', topic: 'bye' }];
    const o = script ? list[Math.min(script[0] || 0, list.length - 1)] : await staged(null, () => choose(list), list.length); if (!o) return;
    if (o.v === 'pet') { st.wag = 22; st.tilt = 0.3; st.pantT = 5; if (Math.random() < 0.5) st.hops = 1; audio.tick(520); setTimeout(() => { st.tilt = 0; st.wag = 9; }, 1600); say(['She leans her whole weight into your hand. You are not going anywhere for a while.', 'Ears back, eyes shut, tail a blur. Best part of your day, and hers.', 'She rolls over. This was the plan all along.', 'You scratch behind the big ears. A back leg starts going by itself.']); }
    else if (o.v === 'talk') await talkTo(script && script.slice(1));
    else if (o.v === 'fetch') await fetchIt();
    else if (o.v === 'trick') await trick();
    else if (o.v === 'come') { st.follow = true; st.mode = 'out'; st.lost = 0; toast('Honey falls in behind you. She does not do elevators, and she is not supposed to be in the hallway. Neither has ever stopped her.'); }
    else if (o.v === 'stay') { st.follow = false; toast('She sits. She will hold this for about a minute, which for her is a personal best.'); }
    else home(true);
  }
  // back to 702 and into a new hiding place (said: whether to say so)
  function home(said) { const k = (st.k + 1 + Math.floor(Math.random() * (HIDES.length - 1))) % HIDES.length; hideAt(k); if (said) toast('She trots off to find somewhere new to hide. You hear claws on the floor, then nothing. She is very good at this.'); }
  // Four places to look, always. She is in one of them. The others have what is usually under a bed.
  const EMPTY = ['Nothing. One sock, and a charger nobody will ever claim.', 'Dust, a hair tie, and a single dry noodle. No dog.', 'Just a shoe. It has been chewed, a little, a while ago. Interesting.', 'Empty. But the carpet here is warm.'];
  const looks = []; HIDES.forEach((h, k) => { rooms.addSpot(`look-${k}`, FLOOR, h.at[0], h.at[1], 0.95, 'Dorm room 2', 'Look', `Look ${h.what}`, async () => {
    if (st.busy) return; if (st.mode === 'hide' && st.k === k) return found(); audio.tick(300);
    if (st.mode !== 'hide') return toast(pick(['Nothing under here now. She is watching you look, with great interest.', 'Empty. The thing you are looking for is standing right behind you.']));
    st.misses++; toast(st.misses >= 2 ? pick(['Nothing here either. Somewhere else in the room, a tail thumps twice against the floor.', 'No. But you are fairly sure something just sneezed.']) : pick(EMPTY));
  }, { secret: true }); looks.push(rooms.spots.at(-1)); });
  rooms.addSpot('honey', FLOOR, 0, 0, 2.1, 'Dorm room 2', 'Honey', 'Honey', async script => { if (st.busy || st.mode === 'hide') return; await menu(script); }, { secret: true });
  const spot = rooms.spots.at(-1); hideAt(Math.floor(Math.random() * HIDES.length));
  return {
    state: st, dog, spot, hides: HIDES, hideAt, menu, found,
    reset() { hideAt(0); st.fetches = 0; st.rla = false; },
    update(dt, t) {
      if (!L.group.visible) { if (st.mode !== 'hide' && !st.busy) { const was = st.follow; home(false); if (was) toast('Honey does not do elevators. She has gone home to 702 to hide.'); } return; } // you have left the 7th floor: she is nowhere else in the building
      const f = feet(), dx = f.x - st.x, dz = f.z - st.z, d = Math.hypot(dx, dz);
      if (st.mode === 'hide') { // a give-away now and then, when you are close enough to notice
        st.wag = d < 2.2 ? 7 : 2; if (here() && d < 5 && (st.whine -= dt) <= 0) { st.whine = 9 + Math.random() * 12; audio.tick(1250); } // (a very small noise, not often: the only clue she gives for nothing)
      } else if (!st.busy) {
        if (st.follow && here()) { // behind you, at whatever pace you set
          const aim = d > 1.5 ? Math.min(7, (d - 1.2) * 3.5) : 0; st.v += Math.max(-14 * dt, Math.min(aim - st.v, 9 * dt)); const want = st.v, step = want * dt, ux = dx / (d || 1), uz = dz / (d || 1); // she gets up to speed and slows down like anything with weight does
          if (want > 0.05) { const nx = st.x + ux * step, nz = st.z + uz * step; if (!solid(nx, st.z)) st.x = nx; if (!solid(st.x, nz)) st.z = nz; let a = Math.atan2(-ux, -uz) - st.yaw; a = Math.atan2(Math.sin(a), Math.cos(a)); st.yaw += a * Math.min(1, dt * 10); st.phase = (st.phase + step * 1.6) % 1; }
          st.run += ((want > 0.05 ? 1 : 0) - st.run) * Math.min(1, dt * 10); st.sit += ((want > 0.05 ? 0 : 1) - st.sit) * Math.min(1, dt * 6); st.wag = 9;
          st.lost = d > 5.5 ? st.lost + dt : 0; if (st.lost > 2.2) { for (const [bx, bz] of [[-1, 0], [1, 0], [0, 1], [0, -1]]) { const x = f.x + bx * 1.1, z = f.z + bz * 1.1; if (!solid(x, z)) { st.x = x; st.z = z; break; } } st.lost = 0; } // a wall got between you: she finds her own way round
          if (!st.rla) { const r = people.people.find(p => p.role === 'rla' && p.level === FLOOR && !p.asleep && Math.hypot(p.g.position.x - st.x, p.g.position.z - st.z) < 4.5); if (r) { st.rla = true; bark(r.name, pick(['Is that a dog? That is a dog. I did not see a dog.', 'No pets on the floor. ...Can I pet her? Just once.', 'I am going to walk away, and when I come back there will be no dog. Hi, Honey.']), r.voice); } }
        } else if (here() && d > 1.7 && d < 9 && inRoom()) { // you are in her room and not beside her: she comes over
          st.v += Math.max(-14 * dt, Math.min(Math.min(3.2, (d - 1.2) * 2.5) - st.v, 7 * dt)); const step = st.v * dt, ux = dx / d, uz = dz / d, nx = st.x + ux * step, nz = st.z + uz * step; if (!solid(nx, st.z)) st.x = nx; if (!solid(st.x, nz)) st.z = nz;
          let a = Math.atan2(-ux, -uz) - st.yaw; a = Math.atan2(Math.sin(a), Math.cos(a)); st.yaw += a * Math.min(1, dt * 9); st.phase = (st.phase + step * 1.6) % 1; st.run += (0.7 - st.run) * Math.min(1, dt * 10); st.sit += (0 - st.sit) * Math.min(1, dt * 6); st.wag = 11;
        } else { // waiting where she is, watching you
          st.v = 0; st.run += (0 - st.run) * Math.min(1, dt * 10); st.sit += (1 - st.sit) * Math.min(1, dt * 6); if (d > 0.4) { let a = Math.atan2(-dx, -dz) - st.yaw; a = Math.atan2(Math.sin(a), Math.cos(a)); st.yaw += a * Math.min(1, dt * 5); }
        }
        spot.x = st.x; spot.z = st.z; spot.r = 2.1;
      }
      // she pants when she has been running and when she is simply pleased to see you, which is most of the time; she jumps
      // when she is excited, and when you jump beside her she jumps too
      if (st.mode !== 'hide') { if (st.run > 0.5) st.pantT = Math.max(st.pantT, 4.5); if (st.pantT <= -3) st.pantT = 4 + Math.random() * 3; st.pantT -= dt; const up = !player.state.ground; if (up && !st.air && d < 4 && !st.busy && st.hopT < 0 && Math.random() < 0.6) st.hops = Math.max(st.hops, 1); st.air = up; } else st.pantT = 0;
      st.pant += ((st.pantT > 0 && st.lie < 0.5 ? 1 : 0) - st.pant) * Math.min(1, dt * 5);
      // a jump is a real one: she gathers (0.14 s), leaves the floor and comes down again on the arc gravity gives her
      // (0.22 m up, so 0.42 s in the air), and takes the landing in her legs (0.16 s)
      const UP = 0.22, AIR = 2 * Math.sqrt(2 * UP / 9.81), PRE = 0.14, POST = 0.16; let jy = 0;
      if (st.hopT < 0 && st.hops > 0 && st.mode !== 'hide' && st.lie < 0.3) { st.hops--; st.hopT = 0; }
      if (st.hopT >= 0) { st.hopT += dt; const a = st.hopT - PRE;
        if (a < 0) { st.crouch = st.hopT / PRE; st.hop = 0; } else if (a < AIR) { const u = a / AIR; jy = 4 * UP * u * (1 - u); st.crouch = 0; st.hop = Math.sin(u * Math.PI); } else if (a < AIR + POST) { const u = (a - AIR) / POST; st.crouch = Math.sin(u * Math.PI) * 0.8; st.hop = 0; } else { st.hopT = -1; st.crouch = 0; st.hop = 0; } }
      dog.root.position.set(st.x, Y + jy, st.z); dog.root.rotation.y = st.yaw; poseDog(dog, st, t);
    },
  };
}
