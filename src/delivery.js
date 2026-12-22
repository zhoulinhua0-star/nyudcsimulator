// delivery.js: the table in the vestibule where food deliveries are left, the courier who leaves them, and the
// question the table asks of everyone who walks past it: that is not yours. Are you going to take it?
// You can. Sometimes the guard sees. The owner always notices.
import * as THREE from 'three';
import { paint, solidMaterial } from './look.js';
import { makePerson, pose } from './figure.js';
import { VEST } from './nyu.js';

const pick = a => a[Math.floor(Math.random() * a.length)];
const APPS = [['DoorDash', '#eb1700'], ['Uber Eats', '#06c167'], ['Grubhub', '#f63440']];
const FOOD = ['pad thai', 'burrito bowl', 'chicken over rice', 'poke bowl', 'spicy tuna roll', 'bacon cheeseburger', 'pho', 'butter chicken', 'falafel wrap', 'boba and a single dumpling', 'Caesar salad (why)', 'twelve wings'];
const OWNERS = ['Maya R.', 'Dev P.', 'Kannon Davis', 'Sofia L.', 'Jordan T.', 'Aiden K.', 'Priya S.', 'Noah B.', 'the RLA on 5', 'somebody called "Big Mike"'];
const MISSED = [(f, a) => `Who took my ${f} off the table?? ${a} says DELIVERED. I am looking at an empty table.`, f => `To whoever stole my ${f}: I hope it was cold.`, f => `My ${f} has been taken. I have not eaten since 11. I will find you.`, (f, a) => `${a} left my ${f} downstairs and now it is gone. This building has a thief.`];

export function createDelivery({ scene, interior, nyu, rooms, people, player, vend, audio, toast, bark, tween, hold, release, choose, staged, heat, emit, where, groundAt, openDoor }) {
  const [ox, oz] = nyu.centre, L0 = interior.levels[0], T = L0.table, mat = solidMaterial(), bags = [], SLOTS = [-0.34, 0, 0.34];
  const part = (w, h, d, x, y, z, col) => { const g = new THREE.BoxGeometry(w, h, d).translate(x, y, z).toNonIndexed(); g.deleteAttribute('uv'); return new THREE.Mesh(paint(g, col), mat); };
  const bagMesh = col => { const g = new THREE.Group(); g.add(part(0.2, 0.26, 0.14, 0, 0.13, 0, '#c9a27a'), part(0.21, 0.08, 0.15, 0, 0.15, 0, col), part(0.12, 0.05, 0.012, 0, 0.285, 0.03, '#a8845c'), part(0.12, 0.05, 0.012, 0, 0.285, -0.03, '#a8845c'), part(0.09, 0.06, 0.005, 0.02, 0.07, 0.073, '#f4f3ef')); g.traverse(n => n.layers.set(1)); return g; };
  const order = () => { const [app, col] = pick(APPS); return { app, col, food: pick(FOOD), owner: pick(OWNERS.filter(o => !bags.some(b => b.owner === o))) }; };
  function put(o = order()) { // a bag on the first empty place on the table
    const k = SLOTS.findIndex((_, i) => !bags.some(b => b.slot === i)); if (k < 0) return null;
    const b = { ...o, slot: k, mesh: bagMesh(o.col) }; b.mesh.position.set(T.x - 0.05, interior.Y(0) + T.y, T.z + SLOTS[k]); b.mesh.rotation.y = Math.PI / 2 + (Math.random() - 0.5) * 0.5; L0.group.add(b.mesh); bags.push(b); return b;
  }
  const drop = b => { L0.group.remove(b.mesh); b.mesh.traverse(n => n.geometry?.dispose()); bags.splice(bags.indexOf(b), 1); };
  let taken = 0, auto = true;
  async function steal(b) {
    hold(); try { await tween(0.35, t => { player.state.reach = t; }); audio.tick(420); drop(b); await tween(0.3, t => { player.state.reach = 1 - t; }); } finally { player.state.reach = 0; release(); }
    vend.give({ name: `stolen ${b.food.replace(/ \(.*\)/, '')}`, col: b.col, shape: 'slice', fx: 'food' }); taken++; emit('stole', b);
    const guard = people.people.find(p => p.role === 'guard'), seen = guard && guard.level === 0 && !guard.asleep && Math.random() < 0.45;
    if (seen) { heat.add(1); bark(guard.name, pick(['That had a name on it. It was not your name.', 'I saw that. I see everything. Mostly.', `That was for ${b.owner}. Write-up.`]), guard.voice); }
    else if (courier.on && Math.hypot(courier.g.position.x - player.pos.x, courier.g.position.z - player.pos.z) < 7) bark('Courier', pick(['Hey, that is not... you know what, I get paid either way.', 'Not my problem. Marked as delivered.']), 0.2);
    else toast(taken === 1 ? `You take ${b.owner}'s ${b.food}. The guard was looking at his phone. It is in your hands now: eat it.` : pick([`${b.owner}'s ${b.food} is yours. That is ${taken} now. You have a problem.`, `Another one. ${b.owner} will be eating cereal tonight.`, `${taken} stolen dinners. The group chat is forming a task force.`]));
    setTimeout(() => emit('missed', { from: b.owner, text: pick(MISSED)(b.food, b.app) }), 9000 + Math.random() * 16000); // they come down for it a little later
  }
  // the table: every bag is an option, and so is leaving
  async function look(script) {
    if (!bags.length) { toast(pick(['The delivery table is empty. Somebody got here first.', 'Nothing on the table but a receipt and a single sad fork.'])); return; }
    const list = [...bags.map(b => ({ v: b, label: `Steal the ${b.app} · ${b.owner}`, text: pick([`"${b.food}, for ${b.owner}." ${b.owner} will understand.`, `${b.food}. It has been sitting here a while. I am rescuing it.`, `For ${b.owner}. Finders keepers.`]) })), { v: null, label: 'Leave them alone', text: pick(['Not mine. I have morals. Today.', 'I am better than this. Barely.']), topic: 'bye' }];
    const o = script ? list[Math.min(script[0] || 0, list.length - 1)] : await staged(null, () => choose(list), list.length);
    if (!o) return; if (!o.v) { toast(pick(['You walk away. Somewhere, a stranger gets to eat dinner.', 'The right thing. It smells incredible, though.'])); return; }
    if (bags.includes(o.v)) await steal(o.v);
  }
  rooms.addSpot('delivery', 0, T.x + 0.85, T.z, 1.05, 'Vestibule', () => (bags.length ? 'Steal' : 'Look'), () => (bags.length ? `Look over the delivery table (${bags.length} bag${bags.length > 1 ? 's' : ''})` : 'Look at the empty delivery table'), look);

  // ---- the courier: comes down the pavement with a bag, is let in, leaves it on the table, goes
  const courier = { on: false, g: new THREE.Group(), fig: null, bag: null, path: [], k: 0, phase: 0, amp: 0, wait: 0, order: null, in: 18 + Math.random() * 14 };
  const fx = nyu.front[0], fz = nyu.front[1], stand = [ox + T.x + 1.0, oz + T.z];
  const ROUTE = [[fx + 22, fz + 3.4], [fx + 1.2, fz + 3.0], [fx + 0.35, fz + 1.1], [fx + 0.3, fz - 0.9], stand];
  function send() {
    if (courier.on || bags.length >= SLOTS.length) return false;
    const o = order(), look = { top: o.col, legs: '#23252c', skin: pick(['#d9a784', '#a5704a', '#7a4f33', '#e8c4a0']), hair: '#1e1a18', style: pick(['short', 'bun', 'bald']), hood: false, pack: o.col };
    if (courier.fig) { courier.g.remove(courier.fig.group); courier.fig.group.traverse(n => { if (n.geometry && !n.geometry.userData.shared) n.geometry.dispose(); }); } courier.fig = makePerson(look); courier.g.add(courier.fig.group); courier.bag = bagMesh(o.col); courier.bag.scale.setScalar(0.9); courier.bag.position.set(0, -0.3, 0); courier.fig.handR.add(courier.bag);
    courier.order = o; courier.path = [...ROUTE, 'drop', ...[...ROUTE].reverse().slice(1)]; courier.k = 1; courier.g.position.set(ROUTE[0][0], groundAt(ROUTE[0][0], ROUTE[0][1]), ROUTE[0][1]); courier.g.visible = true; courier.on = true; courier.wait = 0; return true;
  }
  scene.add(courier.g); courier.g.visible = false;
  return {
    bags, put, send, courier, look, get taken() { return taken; }, set auto(v) { auto = v; }, // auto: whether couriers come by themselves
    // is the courier in the doorway (the doors must not shut on them)
    atDoor: () => courier.on && Math.abs(courier.g.position.x - fx) < 1.6 && Math.abs(courier.g.position.z - fz) < 2.6,
    reset() { for (const b of [...bags]) drop(b); taken = 0; courier.on = false; courier.g.visible = false; courier.in = 20; put(); put(); },
    update(dt, t) {
      const p = player.pos, near = Math.hypot(p.x - fx, p.z - fz) < 55 && (!where.inside || where.level === 0);
      if (!courier.on) { if (auto && near && bags.length < SLOTS.length && (courier.in -= dt) <= 0) { send(); courier.in = 45 + Math.random() * 60; } return; }
      const c = courier, g = c.g, goal = c.path[c.k];
      if (goal === 'drop') { // at the table: the bag goes from the hand to the table
        c.amp += (0 - c.amp) * Math.min(1, dt * 8); c.wait += dt; g.rotation.y += (Math.PI / 2 - g.rotation.y) * Math.min(1, dt * 8);
        if (c.bag && c.wait > 0.6) { c.fig.handR.remove(c.bag); c.bag = null; const b = put(c.order); audio.tick(300); if (b && Math.hypot(p.x - g.position.x, p.z - g.position.z) < 9) bark('Courier', pick([`${c.order.app} for ${c.order.owner}. Table. Bye.`, 'Left at the table, as requested. Probably.', `Somebody tell ${c.order.owner} their food is here.`]), 0.2); }
        if (c.wait > 1.3) c.k++;
      } else {
        const dx = goal[0] - g.position.x, dz = goal[1] - g.position.z, d = Math.hypot(dx, dz) || 1e-3, blocked = Math.abs(g.position.z - fz) < 1.5 && Math.abs(dz) > 0.2 && !openDoor(); // waits at the glass until it has slid
        const v = blocked ? 0 : 1.55, step = Math.min(d, v * dt); g.position.x += dx / d * step; g.position.z += dz / d * step; g.position.y = groundAt(g.position.x, g.position.z);
        if (v) { let a = Math.atan2(-dx, -dz) - g.rotation.y; a = Math.atan2(Math.sin(a), Math.cos(a)); g.rotation.y += a * Math.min(1, dt * 9); }
        c.phase = (c.phase + step / 2.9) % 1; c.amp += ((v ? 0.8 : 0) - c.amp) * Math.min(1, dt * 8);
        if (d < 0.12) { c.k++; if (c.k >= c.path.length) { c.on = false; g.visible = false; } }
      }
      pose(c.fig, { phase: c.phase, amp: c.amp, reach: c.bag ? 0.35 : 0, t });
    },
  };
}
