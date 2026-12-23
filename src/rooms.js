// rooms.js: something to do in every room.
//
// The rule (Linhua's): every room in the building has at least one thing you can do in it, and that goes for rooms
// added later. So this file is a table. Each row is a spot: which floors, where, which room, the word on the Use
// button, and what happens. tools/checks.js fails if a named room has no row here, so a new room cannot be forgotten.
//
// Almost everything is made of five small mechanics:
//   quip    a line of your own, and often a remark from whoever is nearest
//   ask     a professor's question, three answers, a grade (your GPA is kept)
//   timing  stop the dot in the bar: ping-pong, the piano, the Switch
//   gather  people on the floor walk over, say something, and go home again
//   state   a thing that remembers: the wash that is running, the printer that is jammed, the fort
// Coordinates are the building's own (see interior.js): +x east, +z toward L Street.
import * as THREE from 'three';
import { paint, solidMaterial, clock } from './look.js';
import { NO_CAST } from './shadows.js';
import { ALUMNI } from './alumni.js';

const pick = a => a[Math.floor(Math.random() * a.length)];
const XI = 8.68, ZN = 15.48, CORE = 6.4;

// what each professor asks: [question, [button, what you say, what they say back, grade] x 3]
const CLASS = {
  cheng: [
    ['Week nine. Where are we in Global Works?', [['Antiquity', 'Still Antiquity, Professor.', 'Correct. And next week?', 4], ['Somewhere old', 'Somewhere with columns?', 'Technically true. Read the syllabus.', 3], ['The present', 'We made it to the present?', 'We will not make it to the present.', 1]]],
    ['What do Gilgamesh and a first-year have in common?', [['A roommate', 'They both learn everything from a roommate.', 'Enkidu would be honoured. Good.', 4], ['No sleep', 'Neither of them sleeps.', 'He failed that test too. Partial credit.', 3], ["Domino's", "They both live near a Domino's.", "Uruk had no Domino's. I checked.", 1]]],
    ['Why do we read texts this old?', [['The questions', "Because the questions haven't changed.", 'Exactly that.', 4], ['Required', "Because it's required.", 'Honest. Not what I hoped for.', 3], ['No idea', 'Nobody told me.', 'I told you. In week one. And week two.', 1]]],
  ],
  rubin: [
    ['Look at the painting on the slide. What do you see first?', [['The light', 'Where the light is coming from.', 'Good. Start there, always.', 4], ['A feeling', 'It makes me a little sad, honestly.', 'Then it is working. Say why, next time.', 3], ['The price', 'How much it would sell for.', 'That is a different department.', 1]]],
    ['Is a mattress on a ninth floor art?', [['Depends', 'Depends who put it there, and why.', 'That is the whole course in one sentence.', 4], ['Yes', 'Yes. Obviously.', 'Confident. Defend it in five pages.', 3], ['Not me', 'I had nothing to do with that.', 'I did not ask who did it.', 1]]],
    ['What is the difference between looking and seeing?', [['A minute', 'About a minute of patience.', 'Lovely. Yes.', 4], ['Glasses', 'Glasses.', '...I set that one up myself.', 3], ['None', "They're the same thing.", 'They are not. Sit closer.', 1]]],
  ],
  sam: [
    ['Give me your opening sentence. Go.', [['Something real', '"The elevator stopped at nine, and nobody had pressed it."', 'Now THAT I want to keep reading.', 4], ['The truth', '"I started this essay at 2 a.m."', 'True, at least. Now make it about something.', 3], ['A dictionary', '"Webster\'s dictionary defines exploration as..."', 'No. We talked about this.', 1]]],
    ['What is draft three for?', [['Cutting', 'Cutting everything I loved in draft two.', 'Painful, and correct.', 4], ['Spelling', 'Fixing the spelling.', 'That is draft nine.', 3], ['Draft three?', "There's a draft three?", 'There is. It is due.', 1]]],
    ['Who are you writing for?', [['A reader', "One curious person who isn't me.", 'Yes. Keep them in the room.', 4], ['You', 'You. For the grade.', 'Honest. I am a tired reader, though.', 3], ['The word count', 'The word count.', 'The word count has never read anything.', 1]]],
  ],
  volpe: [
    ['A slice across the street costs $7.99. Why?', [['Demand', 'Because we keep paying it.', 'Demand. Inelastic at 1 a.m. Very good.', 4], ['Greed', 'Greed?', 'Economists say "incentives". Same thing, better suit.', 3], ['Cheese', 'Cheese is expensive.', 'Cheese is an input, not an answer.', 1]]],
    ['Two roommates. One cooks, one does laundry. What is this?', [['Comparative advantage', 'Comparative advantage.', 'Specialise and trade. Yes!', 4], ['Unfair', "Unfair, if you're the laundry one.", 'Distribution is next month. But noted.', 3], ['A marriage', 'A marriage?', '...Not incorrect. Not the answer.', 1]]],
    ['The vending machine raises its prices. What happens to demand?', [['It falls a bit', "It falls, unless it's 2 a.m.", 'Elasticity, with a time of day. Excellent.', 4], ['People hit it', 'People hit the machine.', 'Empirically true, in this building.', 3], ['Nothing', "Nothing. It's a machine.", 'The machine has no feelings. The curve does.', 1]]],
  ],
};
const BOARD = [['Antiquity', 'Week 9: still Antiquity'], ['Free pizza', 'Free pizza in B109 (not true)'], ['My mattress', 'Who took my mattress?'], ['The 9th floor', 'The 9th floor is open (it is not)']]; // [the short word on the button, what gets written]
// The pictures over the beds: six paintings everyone knows, each long out of copyright (the files in assets/art are
// small copies from Wikimedia Commons, marked public domain there). What the label says is what a museum label would.
const ART = [
  { file: 'mona-lisa', title: 'Mona Lisa', artist: 'Leonardo da Vinci', when: 'about 1503 to 1519', what: 'oil on a poplar panel, 77 × 53 cm', where: 'the Louvre, Paris', quip: 'She is smaller than you expected. Everyone says that.' },
  { file: 'starry-night', title: 'The Starry Night', artist: 'Vincent van Gogh', when: 'June 1889', what: 'oil on canvas, 74 × 92 cm', where: 'the Museum of Modern Art, New York', quip: 'Painted from memory, by day. The village was made up.' },
  { file: 'great-wave', title: 'The Great Wave off Kanagawa', artist: 'Katsushika Hokusai', when: 'about 1831', what: 'a colour woodblock print, 26 × 38 cm', where: 'many museums: it is a print, and thousands were pulled', quip: 'Mount Fuji is the small thing in the middle. Look again.' },
  { file: 'pearl-earring', title: 'Girl with a Pearl Earring', artist: 'Johannes Vermeer', when: 'about 1665', what: 'oil on canvas, 44 × 39 cm', where: 'the Mauritshuis, The Hague', quip: 'Nobody knows who she was. The pearl may be tin.' },
  { file: 'the-scream', title: 'The Scream', artist: 'Edvard Munch', when: '1893', what: 'tempera and crayon on cardboard, 91 × 74 cm', where: 'the National Museum, Oslo', quip: 'Draft three is due. You understand this painting now.' },
  { file: 'sunday-afternoon', title: 'A Sunday on La Grande Jatte', artist: 'Georges Seurat', when: '1884 to 1886', what: 'oil on canvas, about 2 × 3 m, all of it dots', where: 'the Art Institute of Chicago', quip: 'Two years of dots. Your essay can survive one more draft.' },
];
const FLYERS = ['Open mic, 3rd floor, Thursday. Bring a poem or a grievance.', 'LOST: one sock, grey. Last seen in the laundry room. Reward: the other sock.', 'Study group for Global Works. We are also still in Antiquity.', 'Floor event: snacks. That is the whole event.', 'Housing reminder: mattresses are counted. Somebody is counting them.', 'For sale: one textbook, never opened, spiritually used.'];

export function createRooms({ interior, people, player, origin, audio, toast, bark, tween, say, choose, staged, hold, release, heat, vend, opts, save, onGpa, where, skip, keys, emit = () => {}, grade = g => g }) {
  const [ox, oz] = origin, state = { jam: false, wash: 0, washed: false, rings: 0, ringAt: 0, booked: false, fort: false, parcel: -1, signed: 0, board: '' };
  const mat = solidMaterial(), bags = {};
  const from = (key, lines) => { let b = bags[key]; if (!b || !b.length) b = bags[key] = [...lines].sort(() => Math.random() - 0.5); return b.pop(); }; // nothing repeats until the bag is empty
  const level = () => where().level, feet = () => ({ x: player.pos.x - ox, z: player.pos.z - oz });
  // a prop: a painted box on a floor (never solid: nothing here may get in anyone's way)
  const box = (i, x0, y0, z0, x1, y1, z1, col, k = 1) => { const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0).translate((x0 + x1) / 2, interior.Y(i) + (y0 + y1) / 2, (z0 + z1) / 2).toNonIndexed(); g.deleteAttribute('uv'); const m = new THREE.Mesh(paint(g, col, k), mat); m.layers.set(NO_CAST); interior.levels[i].group.add(m); return m; };
  const corkboard = (i, x, z, alongX) => { const a = alongX ? [x - 0.6, z - 0.02, x + 0.6, z + 0.02] : [x - 0.02, z - 0.6, x + 0.02, z + 0.6]; box(i, a[0], 1.05, a[1], a[2], 1.85, a[3], '#b08a5a'); for (let k = 0; k < 4; k++) { const u = -0.42 + k * 0.28, c = ['#f4f3ef', '#f2c40f', '#9db4d1', '#e9a0b0'][k]; if (alongX) box(i, x + u, 1.25 + (k % 2) * 0.22, z - 0.03, x + u + 0.2, 1.52 + (k % 2) * 0.22, z + 0.03, c); else box(i, x - 0.03, 1.25 + (k % 2) * 0.22, z + u, x + 0.03, 1.52 + (k % 2) * 0.22, z + u + 0.2, c); } };
  // ---- people nearby (positions are the building's own)
  const others = (i, x, z, max = 30) => people.people.filter(p => p.level === i && !p.busy && !p.talking && !p.asleep).map(p => [p, Math.hypot(p.g.position.x - x, p.g.position.z - z)]).filter(([, d]) => d < max).sort((a, b) => a[1] - b[1]);
  const react = (lines, max = 14, delay = 0.7) => { const f = feet(), hit = others(level(), f.x, f.z, max)[0]; if (!hit) return null; const p = hit[0], line = typeof lines === 'function' ? lines(p) : pick(lines); tween(delay, () => {}).then(() => bark(p.name, line, p.voice)); return p; };
  // People on the floor walk over to where you are, each by a route given for them (`via(p)`: along the corridor and
  // through the doorway), say something when they get there, and go home by themselves. Professors are never called:
  // they are found in their classrooms and nowhere else. Returns { done: a promise of how many arrived, n: how many so far }.
  const gather = (n, lines, { max = 26, via = () => [] } = {}) => {
    const f = feet(), at = { x: player.pos.x, z: player.pos.z }, g = { n: 0, done: null };
    const who = others(level(), f.x, f.z, max).map(([p]) => p).filter(p => !p.seated && !p.wheelchair && p.role !== 'prof' && !p.resident).slice(0, n); // (and nobody is fetched out of their own room)
    g.done = Promise.all(who.map(p => people.approach(p, at, via(p)).then(ok => { if (ok) { g.n++; bark(p.name, pick(lines), p.voice); } }))).then(() => g.n);
    return g;
  };
  // the way from anywhere on a dorm floor to its common room: round the lounge by the nearer corridor, down the west one, in at the door
  const toCommon = p => { const x = p.g.position.x, z = p.g.position.z, s = z >= 0 ? 1 : -1, way = []; if (x > -3.5 && x < 2.8 && Math.abs(z) < 4.5) way.push([1.6, 3.9], [1.6, 5.4]); else if (x >= 2.8 && Math.abs(z) < 5) way.push([3.6, s * 5.4]); if (way.length || Math.abs(z) > 4.4) way.push([-4.5, way.length === 2 ? 5.4 : s * 5.4]); way.push([-4.5, 0], [-6.1, 0.2]); return way; };
  // ---- the timing game: a dot crosses a bar, stop it in the lit part. Any button, any tap, Space, E or F.
  const el = id => document.getElementById(id);
  let press = null;
  addEventListener('pointerdown', e => { if (press) { e.preventDefault(); press(); } }, true);
  addEventListener('keydown', e => { if (!press) return; const k = keys(); if (![k.jump, k.use, k.hit, 'Space', 'Enter'].includes(e.code)) return; e.preventDefault(); e.stopImmediatePropagation(); if (!e.repeat) press(); }, true); // (a key held down from before is not a press)
  async function timing({ title, hint, rounds = 5, tones = [523, 587, 659, 784, 880, 1046], untilMiss = false, onBeat, onTick, onServe }, script) { // onServe(k, c, dur): a round begins; onTick(t, c, k): every frame of it (c is where the green is) // untilMiss: a streak, over at the first miss
    hold(); el('game-title').textContent = title; el('game-hint').textContent = hint; el('game').hidden = false; let hits = 0;
    try {
      for (let k = 0; k < rounds; k++) {
        const c = 0.3 + Math.random() * 0.5, w = Math.max(0.1, 0.22 - k * 0.015), dur = Math.max(0.75, 1.5 - k * 0.1); let at = null, pos = 0;
        el('game-zone').style.left = `${(c - w / 2) * 100}%`; el('game-zone').style.width = `${w * 100}%`; el('game-dot').className = ''; el('game-dot').style.left = '0%';
        await new Promise(res => { // the round ends the moment you press, or when the dot runs out of bar
          press = () => { if (at === null) { at = pos; res(); } };
          onServe?.(k, c, dur); tween(dur, t => { if (at !== null) return; pos = t; el('game-dot').style.left = `${t * 100}%`; onTick?.(t, c, k); if (script && script[k] && t >= c) { at = c; res(); } }, false).then(res);
        });
        press = null; const ok = at !== null && Math.abs(at - c) <= w / 2; if (ok) { hits++; audio.tick(tones[k % tones.length]); } else audio.tick(180);
        el('game-dot').className = ok ? 'hit' : 'miss'; onBeat?.(ok, k); await tween(0.34, () => {}); if (untilMiss && !ok) break;
      }
    } finally { press = null; el('game').hidden = true; release(); }
    return hits;
  }
  // ---- a class: the professor asks, you answer, they grade it
  const gpa = () => { const g = opts.grades || []; return { n: g.length, value: g.length ? g.reduce((a, b) => a + b, 0) / g.length : 0 }; };
  const showGpa = () => onGpa(gpa()), addGrade = g => { opts.grades = [...(opts.grades || []), g].slice(-12); save(); showGpa(); };
  async function ask(id, script) {
    const p = people.people.find(q => q.id === id), [q, answers] = from(`class-${id}`, CLASS[id]);
    return staged(p, async () => {
      await say(p.name, q, p.voice);
      const list = answers.map(([label, text, back, grade]) => ({ label, text, back, grade })), o = script ? list[Math.min(script[0] ?? 0, list.length - 1)] : await choose(list);
      await say('You', o.text, 0, 0.5); await say(p.name, o.back, p.voice, 1.0);
      const got = grade(o.grade); addGrade(got); // (a professor who likes you may let a bad answer go)
      toast(`${got === 4 ? 'A' : got === 3 ? 'B' : 'D'} in ${p.subject}${got !== o.grade ? ', and that was generous' : ''}. GPA ${gpa().value.toFixed(1)}.`); emit('class', { id, grade: got });
      return got;
    }, 3);
  }
  // ---- props that were not in the building yet
  box(0, 4.18, 1.13, 10.62, 4.42, 1.2, 10.86, '#c9a227'); box(0, 4.27, 1.2, 10.71, 4.33, 1.25, 10.77, '#8a6f1c');                              // the bell on the guard's desk
  box(-2, -6.35, 0.85, -15.33, -5.85, 1.35, -14.95, '#2b2d33'); box(-2, -6.25, 0.9, -14.95, -5.95, 1.05, -14.9, '#c9ccd1'); box(-2, -6.18, 0.85, -14.93, -6.02, 0.97, -14.82, '#f4f3ef'); // the staff coffee machine, and a cup
  for (let i = 3; i <= 7; i++) { box(i, -7.5, 0.74, 2.35, -7.0, 1.04, 2.75, '#eceff1'); box(i, -7.01, 0.79, 2.4, -7.0, 0.99, 2.62, '#2b2d33'); corkboard(i, 6.38, -5.0, false); } // a microwave in each common room, and the floor's notice board
  corkboard(-3, 2.69, -10.2, false); corkboard(-2, 6.38, 8.3, false); corkboard(-1, 2.69, -7.5, false); corkboard(2, 3.29, -10, false); corkboard(2, -3.5, 3.71, true);
  // ---- the paintings in the dorm rooms: a real picture in a dark frame, hung a finger's width clear of the fabric panel
  const art = [], loader = new THREE.TextureLoader();
  for (let i = 3; i <= 7; i++) interior.levels[i].posters.forEach((spot, j) => {
    const work = ART[(i * 2 + j) % ART.length], y = interior.Y(i) + 1.72, mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ color: '#d8d4cc' })), frame = box(i, spot.x - 0.016, -0.5, spot.z - 0.5, spot.x, 0.5, spot.z + 0.5, '#3b2a1e');
    mesh.position.set(spot.x - 0.02, y, spot.z); mesh.rotation.y = -Math.PI / 2; mesh.layers.set(NO_CAST); interior.levels[i].group.add(mesh);
    // the frame's box was made a metre square about the floor's own height: move its middle to the picture's, then size both to the painting's proportions
    frame.geometry.translate(0, -interior.Y(i), -spot.z); frame.position.set(0, y, spot.z);
    const size = aspect => { const h = Math.min(0.62, 0.7 / aspect), w = h * aspect; mesh.scale.set(w, h, 1); frame.scale.set(1, h + 0.07, w + 0.07); }; size(0.75);
    loader.load(`assets/art/${work.file}.jpg`, tex => { tex.colorSpace = THREE.SRGBColorSpace; mesh.material.map = tex; mesh.material.color.set('#f2efe9'); mesh.material.needsUpdate = true; size(tex.image.width / tex.image.height); });
    art.push({ level: i, x: spot.x, z: spot.z, panelX: spot.x, work, mesh });
  });
  // ---- the alumni portraits in the corridors: a real photograph of a real NYU graduate in each frame, with their name
  // and degree on a plate under it, drawn large enough to read from across the corridor on a phone
  const faces = [], NORMAL = { e: [1, 0, Math.PI / 2], w: [-1, 0, -Math.PI / 2], s: [0, 1, 0], n: [0, -1, Math.PI] };
  { let k = 0; const maxAniso = 8;
    for (const i of [1, -2]) for (const spot of interior.levels[i]?.portraits || []) {
      const who = ALUMNI[k++ % ALUMNI.length], [nx, nz, ry] = NORMAL[spot.face], cv = document.createElement('canvas'); cv.width = 384; cv.height = 512;
      const x = cv.getContext('2d'), tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = maxAniso;
      const draw = img => {
        x.fillStyle = '#cfc8bb'; x.fillRect(0, 0, 384, 512);
        if (img) { const s = Math.max(384 / img.width, 404 / img.height), w = 384 / s, h = 404 / s; x.drawImage(img, (img.width - w) / 2, (img.height - h) * 0.16, w, h, 0, 0, 384, 404); } // fill the frame, keeping the top of the picture: that is where the face is
        x.fillStyle = '#f4f0e6'; x.fillRect(0, 404, 384, 108); x.fillStyle = '#57068c'; x.fillRect(0, 404, 384, 5);
        x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#1d1a22'; let size = 40; do { x.font = `700 ${size}px "Avenir Next", "Helvetica Neue", Arial, sans-serif`; size -= 2; } while (x.measureText(who.name).width > 360 && size > 22);
        x.fillText(who.name, 192, 447); x.fillStyle = '#57068c'; x.font = '600 25px "Avenir Next", "Helvetica Neue", Arial, sans-serif'; if ('letterSpacing' in x) x.letterSpacing = '3px'; x.fillText(`${who.degree} · NYU`, 192, 486); if ('letterSpacing' in x) x.letterSpacing = '0px';
        tex.needsUpdate = true;
      }; draw(null);
      const im = new Image(); im.onload = () => draw(im); im.src = `assets/alumni/${who.file}.jpg`;
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(0.63, 0.84), new THREE.MeshBasicMaterial({ map: tex, color: '#f2efe9' }));
      mesh.position.set(spot.x + nx * 0.024, interior.Y(i) + 1.63, spot.z + nz * 0.024); mesh.rotation.y = ry; mesh.layers.set(NO_CAST); interior.levels[i].group.add(mesh);
      faces.push({ level: i, x: spot.x, z: spot.z, nx, nz, who, mesh });
    } }
  let looking = null, facing = null;
  const fort = new THREE.Group(); interior.levels[8].group.add(fort); fort.visible = false; // four mattresses on edge and one on top, by the pile
  { const add = (x0, y0, z0, x1, y1, z1) => { const m = box(8, x0, y0, z0, x1, y1, z1, '#2c3d63'); interior.levels[8].group.remove(m); fort.add(m); };
    add(-1.8, 0, 6.6, -1.6, 0.95, 8.6); add(0.0, 0, 6.6, 0.2, 0.95, 8.6); add(-1.8, 0, 6.6, 0.2, 0.95, 6.8); add(-1.8, 0.95, 6.6, 0.2, 1.15, 8.6); add(-1.8, 0, 8.4, -1.1, 0.95, 8.6); }
  const FORT = [-1.8, 6.6, 0.2, 8.6], fortWall = on => { const w = interior.levels[8].walls, k = w.indexOf(FORT); if (on && k < 0) w.push(FORT); else if (!on && k >= 0) w.splice(k, 1); }; // once it is up it is in the way, like anything else: you hide in it, you do not walk through it

  // ---- the table. S(id, floors, x, z, reach, room, verb, label, run). verb and label may be functions of the moment.
  const spots = [];
  const S = (id, levels, x, z, r, room, verb, label, run, more = {}) => spots.push({ id, levels: [].concat(levels), x, z, r, room, get verb() { return this.verbNow(); }, verbNow: () => (typeof verb === 'function' ? verb() : verb), label: () => (typeof label === 'function' ? label() : label), run, ...more });
  const beside = (s, max = 2.2) => { const hit = others(level(), s.x, s.z, max)[0]; return hit ? hit[0] : null; };
  const DORMS = [3, 4, 5, 6, 7], WELLED = [-2, -1, 0, 1];
  const notice = (id, lvls, x, z, room) => S(id, lvls, x, z, 1.0, room, 'Read', 'Read the notice board', async () => { audio.tick(420); toast(from('flyers', FLYERS)); });
  const basin = (id, lvl, x, z, room) => S(id, lvl, x, z, 1.0, room, 'Wash', 'Wash your hands', async () => { audio.fizz(); document.body.classList.remove('woozy'); toast(from('basin', ['Clean hands. A fresh start.', 'The soap is out. It has been out since September.', 'You wash your hands like someone being watched.', 'The dryer is very loud and does nothing.'])); emit('water'); });

  // B3
  // ping-pong. On your own: pick up a paddle and keep the ball up for as long as you can. With someone: ask them
  // (it is a line in the conversation when you are both in this room) and main.js calls match().
  const paddle = new THREE.Group(); { const red = new THREE.MeshBasicMaterial({ color: '#c0392b' }), wood = new THREE.MeshBasicMaterial({ color: '#b79d77' }), face = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.014, 14).rotateZ(Math.PI / 2), red), grip = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.1, 0.026), wood); face.position.set(0, -0.13, 0); grip.position.set(0, -0.02, 0); paddle.add(face, grip); paddle.traverse(o => o.layers.set(NO_CAST)); }
  // The table is real: x -0.76..0.76, z 3.6..6.34, top at 0.76, the net across the middle. In a match you stand at one end
  // and they at the other, a paddle each, and the ball does what a ball does: off their paddle, over the net, one bounce
  // on your side, and it reaches you exactly as the dot reaches the green. Hit it and it goes back the same way.
  const TB = { y: 0.775, z0: 3.6, z1: 6.34, net: 4.97, me: [0, 7.0], them: [0, 2.94] }, ballMat = new THREE.MeshBasicMaterial({ color: '#f6f1e3' }), ball = new THREE.Mesh(new THREE.SphereGeometry(0.03, 12, 9), ballMat); ball.layers.set(NO_CAST);
  const paddle2 = paddle.clone(); paddle2.traverse(o => { if (o.material) { o.material = o.material.clone(); if (o.geometry.type === 'CylinderGeometry') o.material.color.set('#23323f'); } });
  // one shot: from a (x, y, z) to b, bouncing once on the table at `bz` (or not at all, for a ball knocked up off a paddle)
  const flight = (a, b, bz, u) => { const ub = bz == null ? 1 : (bz - a[2]) / (b[2] - a[2]), x = a[0] + (b[0] - a[0]) * u, z = a[2] + (b[2] - a[2]) * u;
    if (u < ub) { const q = u / ub; return [x, a[1] + (TB.y - a[1]) * q + 0.3 * 4 * q * (1 - q) * (bz == null ? 0 : 1) + (bz == null ? 0 : 0), z]; } const q = (u - ub) / (1 - ub || 1); return [x, TB.y + (b[1] - TB.y) * q + 0.16 * 4 * q * (1 - q), z]; };
  const putBall = p => ball.position.set(p[0], interior.Y(-3) + p[1], p[2]);
  async function rally(p, title, script) {
    const L3 = interior.levels[-3].group, was = { x: p.g.position.x, z: p.g.position.z, ry: p.g.rotation.y, talking: p.talking }, Y3 = interior.Y(-3);
    player.go(ox + TB.me[0], oz + TB.me[1], Y3 + 0.1); player.state.yaw = 0; player.look?.(0.5, -0.42); // you at the near end, seen from over your right shoulder and a little above, so the whole table is in the picture
    p.playing = true; p.talking = true; p.g.position.set(TB.them[0], p.g.position.y, TB.them[1]); people.face(p, player.pos); p.fig.handR.add(paddle2); L3.add(ball);
    let shot = null, lastX = 0; const mine = () => [0.22 + lastX * 0.5, 1.0, TB.z1 + 0.28], theirs = x => [x, 1.02, TB.z0 - 0.26];
    try {
      const n = await timing({ title, hint: 'Hit it as it reaches you: stop the ball in the green',
        onServe: (k) => { people.face(p, player.pos); p.swing = 1; audio.tick(1250); lastX = (Math.random() - 0.5) * 0.7; shot = { a: theirs(-lastX * 0.6), b: mine(), bz: TB.net + 0.75 + Math.random() * 0.35 }; }, // they hit: it is on its way
        onTick: (t, c) => { if (!shot) return; const u = t / c; if (u <= 1) { putBall(flight(shot.a, shot.b, shot.bz, u)); if (u > 0.999 - 0.02 && !shot.tocked) shot.tocked = true; } else { const q = Math.min(1, (u - 1) * c / (1 - c || 1)); putBall([shot.b[0], Math.max(0.02, shot.b[1] - 1.6 * q * q - 0.3 * q), shot.b[2] + 1.6 * q]); } }, // and if you let it go by, it goes by, and down
        onBeat: ok => { player.state.punch = 0.7; if (!ok) { const from = [ball.position.x, ball.position.y - Y3, ball.position.z]; tween(0.34, q => putBall([from[0] + 0.5 * q, Math.max(0.02, from[1] + 0.5 * q - 3.2 * q * q), from[2] + 1.2 * q]), false); return; } // a miss: off the edge of the paddle and away
          const a = [ball.position.x, ball.position.y - Y3, ball.position.z], b = theirs((Math.random() - 0.5) * 0.7), bz = TB.net - 0.7 - Math.random() * 0.4; tween(0.34, q => putBall(flight(a, b, bz, q)), false); } }, script); // a hit: back over the net, one bounce on their side
      return n;
    } finally { paddle2.removeFromParent(); L3.remove(ball); p.playing = false; p.talking = was.talking; p.swing = 0; p.g.position.x = was.x; p.g.position.z = was.z; p.g.rotation.y = was.ry; }
  }
  const withPaddle = async fn => { player.limbs.hand.add(paddle); try { return await fn(); } finally { paddle.removeFromParent(); } }, swing = () => { player.state.punch = 0.7; };
  S('pingpong', -3, 1.5, 5.0, 1.3, 'Entertainment room', 'Pick up', 'Pick up a paddle', script => withPaddle(async () => {
    const best = opts.keepup || 0, n = await timing({ title: 'Ping-pong, on your own', hint: 'Stop on the green to keep the ball in the air', rounds: 40, untilMiss: true, onServe: () => { if (!ball.parent) interior.levels[-3].group.add(ball); }, onTick: (t, c) => { const u = t / c, f = feet(), fx = f.x - Math.sin(player.state.yaw) * 0.38 + 0.2 * Math.cos(player.state.yaw), fz = f.z - Math.cos(player.state.yaw) * 0.38 - 0.2 * Math.sin(player.state.yaw); putBall([fx, Math.max(0.02, 1.02 + 0.75 * 4 * u * (1 - u)), fz]); }, onBeat: ok => { swing(); if (ok) audio.tick(1250); } }, script); ball.removeFromParent();
    if (n > best) { opts.keepup = n; save(); }
    toast(n === 0 ? 'The ball goes under the couch. It lives there now.' : `${n} in a row${n > best && best ? ', a personal best' : ''}. ${n >= 8 ? 'People have gone pro with less.' : n >= 4 ? 'The ball is under the couch now.' : 'It is harder than it looks.'}`);
    react(n >= 6 ? ['Okay, show-off.', 'Play someone real!'] : ['Nice try.', 'The wall is undefeated.'], 9); return n;
  }));
  S('printer', -3, -7.8, -1.7, 1.2, 'Entertainment room', 'Print', 'Print something', async () => {
    if (state.jam) return toast('It is still jammed. It responds to one thing.');
    audio.hum(1.2); hold(); await tween(1.3, () => {}); release();
    if (Math.random() < 0.5) { state.jam = true; audio.clatter(); toast('PAPER JAM. The printer on B3 works about half the time. Hit it.'); }
    else { audio.ding(); emit('printed'); toast(from('print', ['It prints your essay. Draft 2. Draft 3 is still due.', 'It prints 40 pages of someone else\'s reading. Yours now.', 'It prints a single page that says "LOW TONER".'])); }
  });
  // ---- the laundry room. A wash you start and come back for; and the doors. The door of a washer (below) or a dryer
  // (above) can be torn clean off, the way it really happened. It ends up on the floor. Then it is your problem: call
  // maintenance, or try to put it back yourself.
  const FRONT = -ZN + 0.9, doors = { w: [true, true, true], d: [true, true, true] }, doorMesh = { w: [], d: [] };
  for (const [type, y0, y1, col] of [['w', 0.25, 0.8, '#aeb6be'], ['d', 1.2, 1.75, '#9aa2aa']]) for (let k = 0; k < 3; k++) {
    const g = new THREE.Group(), mk = (w, h, d, c, z) => { const geo = new THREE.BoxGeometry(w, h, d).toNonIndexed(); geo.deleteAttribute('uv'); const m = new THREE.Mesh(paint(geo, c), mat); m.position.z = z; m.layers.set(NO_CAST); g.add(m); };
    mk(0.66, y1 - y0 + 0.06, 0.05, col, 0); mk(0.5, y1 - y0 - 0.1, 0.02, '#27303a', 0.03); mk(0.05, 0.16, 0.05, '#6f757c', 0.05); g.children[2].position.x = 0.27; // the frame, the dark glass, the handle
    g.userData.home = new THREE.Vector3(4.7 + k * 1.25 + 0.55, interior.Y(-3) + (y0 + y1) / 2, FRONT + 0.045); g.userData.floor = new THREE.Vector3(4.7 + k * 1.25 + 0.55 + (type === 'd' ? 0.25 : -0.2), interior.Y(-3) + 0.04, FRONT + (type === 'd' ? 1.25 : 0.7));
    g.position.copy(g.userData.home); interior.levels[-3].group.add(g); doorMesh[type][k] = g;
  }
  const puddle = box(-3, 4.6, 0.004, FRONT + 0.05, 8.4, 0.012, FRONT + 1.5, '#7fb2d6'); puddle.visible = false;
  const anyOff = () => ['w', 'd'].some(t => doors[t].includes(false)), offList = () => ['w', 'd'].flatMap(t => doors[t].map((on, k) => (on ? null : [t, k])).filter(Boolean));
  const nearestDoor = type => { const f = feet(); let best = -1, bd = 1e9; doors[type].forEach((on, k) => { const d = Math.abs(4.7 + k * 1.25 + 0.55 - f.x); if (on && d < bd) { bd = d; best = k; } }); return best; };
  const putBack = async (type, k, quick = false) => { const g = doorMesh[type][k], from = g.position.clone(), rx = g.rotation.x; if (!quick) await tween(0.45, t => { g.position.lerpVectors(from, g.userData.home, t); g.rotation.x = rx * (1 - t); }); g.position.copy(g.userData.home); g.rotation.set(0, 0, 0); doors[type][k] = true; if (!quick) audio.thud(); if (!doors.w.includes(false)) puddle.visible = false; };
  const laundry = {
    doors, mesh: (type, k) => doorMesh[type][k],
    // tear one off: three pulls, and it is in your hands, and then on the floor
    async tear(type, k = nearestDoor(type)) {
      if (k < 0 || !doors[type][k]) return false; const g = doorMesh[type][k], home = g.userData.home; hold();
      try {
        for (let n = 0; n < 3; n++) { player.state.punch = 1; audio.thud(); await tween(0.24, t => { g.rotation.y = Math.sin(t * Math.PI) * 0.16 * (n + 1) / 3; g.position.z = home.z + Math.sin(t * Math.PI) * 0.03 * (n + 1); }, false); }
        doors[type][k] = false; audio.clatter(); await tween(0.5, t => { g.position.lerpVectors(home, g.userData.floor, t); g.position.y += Math.sin(t * Math.PI) * 0.35; g.rotation.set(t * Math.PI / 2, t * 0.6, 0); }, false); audio.thud();
      } finally { release(); }
      if (type === 'w' && state.wash > 0) { state.wash = 0; state.washed = false; state.late = 0; puddle.visible = true; toast('Your wash is now a floor event. Water everywhere. One sock makes a break for it.'); }
      else toast(from('tear', [`The ${type === 'w' ? 'washer' : 'dryer'} door comes off in your hands. It was not supposed to do that.`, 'It was held on by one screw and a lot of hope.', 'Somewhere, a maintenance ticket writes itself.', `One ${type === 'w' ? 'washer' : 'dryer'} door, liberated. The laundry room will remember this.`]));
      const f = feet(), saw = heat.muted ? null : others(-3, f.x, f.z, 12).map(([p]) => p).find(p => p.role !== 'peer' && p.role !== 'maker');
      if (saw) { heat.add(1); bark(saw.name, pick(['Did you just RIP the door off? Write-up.', 'That is a four-hundred-dollar door. Write-up.', 'I watched you do that. Write-up.']), saw.voice); }
      else react(p => pick(['...Did you just take the door off?', 'I have clothes in there!', 'Okay, that was kind of impressive.']), 10, 0.9);
      return true;
    },
    // try to put one back: line the hinge up twice out of three and it holds
    async fix(script) {
      const off = offList()[0]; if (!off) return null;
      const n = await timing({ title: `Putting the ${off[0] === 'w' ? 'washer' : 'dryer'} door back`, hint: 'Stop on the green to line up the hinge', rounds: 3, tones: [330, 392, 494] }, script);
      if (n >= 2) { await putBack(off[0], off[1]); toast(from('fixed', ['It holds. Probably. Do not slam it.', 'Good as new, if nobody looks closely.', 'You fixed it with your hands and no tools. Facilities must never know how.'])); return true; }
      audio.clatter(); toast(from('unfixed', ['It falls off again. It is in two pieces now.', 'Almost. The hinge has other ideas.', 'It stays on for one second, which is not the same as fixed.'])); return false;
    },
    // call maintenance: if Facilities is on the floor today they come over and put every door back; if not, it is a ticket
    async call() {
      if (!anyOff()) return null;
      const who = people.people.find(p => p.level === -3 && /^Facilities/.test(p.name) && !p.busy && !p.talking);
      if (!who) { audio.tick(300); toast('Maintenance ticket #4,812 filed. Estimated time: two to six weeks. The door stays where it is.'); return false; }
      bark(who.name, pick(['On my way. Do not touch anything.', 'Again? I am coming.', 'Step away from the machine.']), who.voice);
      await people.approach(who, { x: player.pos.x, z: player.pos.z }, who.g.position.x < 4.2 ? [[3.4, -12.4], [4.9, -12.4]] : []);
      for (const [t, k] of offList()) await putBack(t, k);
      bark(who.name, pick(['Third one this month.', 'Who does this? Do not answer.', 'Fixed. It will hold until somebody like you comes along.']), who.voice); return true;
    },
  };
  S('laundry', -3, 5.3, -13.6, 1.3, 'Laundry room', () => (state.wash > 0 ? 'Wait' : state.washed ? 'Collect' : 'Laundry'), () => (state.wash > 0 ? `Your wash: ${Math.ceil(state.wash)} s left` : state.washed ? 'Collect your laundry' : 'Use the laundry room'), async script => {
    const list = [{ v: 'wash', label: state.wash > 0 ? 'Check the wash' : state.washed ? 'Collect your laundry' : 'Start a wash' }];
    if (doors.w.includes(true)) list.push({ v: 'tw', label: 'Tear off the washer door' }); if (doors.d.includes(true)) list.push({ v: 'td', label: 'Tear off the dryer door' });
    if (anyOff()) list.push({ v: 'fix', label: 'Fix it yourself' }, { v: 'call', label: 'Call maintenance' });
    list.push({ v: 'no', label: 'Leave', topic: 'bye' });
    const o = script ? list[Math.min(script[0] || 0, list.length - 1)] : await staged(null, () => choose(list), list.length); if (!o || o.v === 'no') return;
    if (o.v === 'fix') return laundry.fix(script && script.slice(1)); if (o.v === 'call') return laundry.call();
    if (o.v === 'tw' || o.v === 'td') { // and once it is off: what now?
      if (!(await laundry.tear(o.v === 'tw' ? 'w' : 'd'))) return; if (script) return;
      const next = [{ v: 'call', label: 'Call maintenance' }, { v: 'fix', label: 'Fix it yourself' }, { v: 'no', label: 'Walk away', topic: 'bye' }], n = await staged(null, () => choose(next), next.length);
      return n && n.v === 'fix' ? laundry.fix() : n && n.v === 'call' ? laundry.call() : undefined;
    }
    if (state.wash > 0) return toast(`${Math.ceil(state.wash)} seconds left. Staring at it does not help.`);
    if (state.washed) { const late = state.late > 60; state.washed = false; state.late = 0; return toast(late ? 'Someone moved your clothes onto the table. One sock is gone. It is always one sock.' : 'Warm, clean, and all there. Savour it.'); }
    if (!doors.w.includes(true)) return toast('Every washer is missing its door. You know why.');
    state.wash = 60; state.late = 0; audio.hum(2); toast('Wash started. Come back in a minute, before somebody moves it.');
  });
  S('mailroom', -3, -0.6, -8.1, 1.3, 'Mailroom (a.k.a. the condom room)', 'Take', 'Take something from the free shelf', async () => {
    audio.tick(300); toast(from('free', ['You take a pen. It does not work. You keep it.', 'You take three highlighters you will never use.', 'You take one from the bowl. Nobody saw. Everybody knows.', 'You take a stapler with no staples. Free is free.', 'You take a roll of tape. The good kind.']));
    react(p => (p.role === 'peer' ? pick(['Get me one.', 'Free stuff hours. Respect.']) : pick(['I see nothing.', 'Those are for everyone. Technically.'])), 9);
  });
  S('stinky', -3, 1.0, -1.9, 1.1, 'The stinky corner', 'Sniff', 'Sniff the stinky corner', async () => {
    woozy(4); audio.gulp(false);
    toast(from('stink', ['Why. Why did you do that.', 'It is worse up close. Science confirms.', 'Nobody knows what it is. Everybody knows where it is.', 'You will smell this in your dreams.']));
    react(p => (p.role === 'peer' ? pick(['Did you just SNIFF it?', 'We do not go near the corner.']) : pick(['Facilities has been told. Twice.', 'Please do not encourage it.'])), 10);
  }, { strict: false });
  notice('board-b3', -3, 3.4, -10.2, 'Hallway'); basin('basin-b3m', -3, 5.3, -4.7, "Men's room"); basin('basin-b3w', -3, 5.3, -7.5, "Women's room");

  // B2
  S('class-sam', -2, -1.0, 0, 1.6, 'B205 · Writing as Exploration', 'Sit in', 'Sit in on Writing as Exploration', script => ask('sam', script));
  const board = (id, x, z, room) => S(id, -2, x, z, 1.2, room, 'Write', 'Write on the whiteboard', async script => {
    const list = BOARD.map(([label, text]) => ({ label, text })), o = script ? list[script[0] || 0] : await staged(null, () => choose(list), list.length); if (!o) return;
    state.board = o.text; audio.tick(700); toast(`The board now says: "${o.text}"`);
    react(p => (/pizza/i.test(o.text) ? 'Wait, is there actually pizza?' : /mattress/i.test(o.text) ? 'It was not me. This time.' : /9th/i.test(o.text) ? 'It is NOT open. Who wrote that?' : 'It has said that since September.'), 40, 1.4);
  });
  board('board-b206', -7.0, -6.4, 'B206'); board('board-b201', -7.0, 12.94, 'B201'); board('board-b202', 7.0, 12.94, 'B202');
  S('piano', -2, -1.8, 5.8, 1.2, 'Piano hall', 'Play', 'Play the piano', async script => {
    toast('You fold back the cover. It is in tune, somehow.'); const came = gather(2, ['Is someone playing?', 'Oh, it works?', 'Play the one from the ad.'], { max: 9 });
    const n = await timing({ title: 'The piano on B2', hint: 'Stop on the green to hit the note' }, script);
    toast(n >= 4 ? 'A small crowd. A real ending. You put the cover back like a professional.' : n >= 2 ? 'Recognisable. Barely. You put the cover back.' : 'That was not music. The cover goes back on.');
    react(n >= 4 ? ['*claps*', 'Okay, Mozart.', 'Play at the open mic!'] : ['*winces*', 'It is covered for a reason.', 'Maybe stick to Writing as Exploration.'], 8, 0.4); return n;
  }, { strict: false });
  S('coffee', -2, -6.1, -13.9, 1.2, 'Staff room', 'Coffee', 'Take a staff coffee', async () => {
    audio.fizz(); vend.give({ name: 'Staff coffee', col: '#5a3b24', shape: 'can', fx: 'energy' }); toast('One staff coffee. It is much better than yours. That is the point of it.');
    const seen = others(-2, -6.1, -13.9, 60).map(([p]) => p).find(p => p.role !== 'peer' && p.role !== 'maker'); // anyone on the floor who is not a student: they can smell it from down the hall
    if (seen && Math.random() < 0.35) { heat.add(1); bark(seen.name, pick(['That is the STAFF coffee.', 'Students have a machine. It is on the 1st floor. It is worse.']), seen.voice); }
  });
  S('fountain', -2, 7.4, 4.9, 1.1, 'Water fountain', () => (beside(spots.find(s => s.id === 'fountain')) ? 'Splash' : 'Drink'), () => { const p = beside(spots.find(s => s.id === 'fountain')); return p ? `Splash ${p.name}` : 'Drink from the fountain'; }, async () => {
    const p = beside(spots.find(s => s.id === 'fountain')); audio.fizz();
    if (!p) return toast(from('drink', ['Cold. Metallic. Free.', 'The pressure is either nothing or everything.', 'You drink like you have been in Global Works for three hours.']));
    p.flinch = 1; people.face(p, player.pos); bark(p.name, p.role === 'peer' || p.role === 'maker' ? pick(['HEY! Okay, it is ON.', 'Cold! COLD!', 'That is war.']) : pick(['Excuse me!', 'This is a dry-clean blazer.', 'We are adults. One of us is.']), p.voice);
  });
  notice('board-b2', -2, 5.5, 8.3, 'Hallway');

  // B1
  S('class-volpe', -1, 5.0, -13.0, 1.6, 'B109', 'Sit in', 'Sit in on International Economics', script => ask('volpe', script));
  S('stage', -1, -6.2, -9.0, 1.2, 'Auditorium', 'Speak', 'Take the stage', async script => {
    const lines = [['Promise pizza', 'If elected to anything, I promise free pizza.', 1], ['Read a poem', 'Roses are red, the 9th floor is closed, I went there anyway.', 1], ['Complain', 'The printer on B3 has been jammed since I enrolled.', 1], ['Mic check', 'Is this on?', 0]].map(([label, text, good]) => ({ label, text, good }));
    const o = script ? lines[script[0] || 0] : await staged(null, () => choose(lines), lines.length); if (!o) return;
    audio.ding(); bark('You, into the microphone', o.text); toast('Your voice goes out over the empty seats. Somebody, somewhere, heard that.');
    const n = await gather(3, o.good ? ['WOOO!', 'Speech! Speech!', 'I would vote for that.'] : ['...', 'We can hear you.', 'Is this an event? Is there food?'], { via: p => (p.g.position.z > -3.8 ? [[-7, -3.0], [-7, -4.8]] : []) }).done; // in through the auditorium's own door
    toast(n ? (o.good ? `The auditorium, all ${n} of it, is with you.` : 'A tough room.') : 'You gave it to an empty auditorium. It was your best work.');
  }, { strict: false });
  S('study', -1, 1.8, 1.7, 1.2, 'Open space', 'Study', 'Start a study group', async () => {
    hold(); const g = gather(2, ['Are we studying? I can pretend.', 'I brought nothing. I am ready.', 'What class is this for?'], { max: 12 }); // held from the first moment: nothing else can start while people are on their way
    try { await Promise.race([g.done, tween(2.8, () => {})]); document.body.classList.add('ko'); await tween(1.1, () => {}); skip(1); await tween(0.5, () => {}); } finally { document.body.classList.remove('ko'); release(); }
    toast(g.n ? 'An hour passes. You studied for eleven minutes of it, which is a group record.' : 'An hour passes. You studied alone, which is to say you actually studied.');
  });
  notice('board-b1', -1, 3.4, -7.5, 'Hallway'); basin('basin-b1m', -1, 5.3, -4.7, "Men's room"); basin('basin-b1w', -1, 5.3, -8.1, "Women's room");

  // 1st floor
  S('bell', 0, 4.6, 11.7, 1.2, 'Guard station', 'Ring', 'Ring the desk bell', async () => {
    const g = people.people.find(p => p.role === 'guard'); if (performance.now() - state.ringAt > 60000) state.rings = 0; state.ringAt = performance.now(); state.rings++; audio.ding();
    const line = state.rings === 1 ? 'Yes?' : state.rings === 2 ? 'I am right here. You can see me.' : state.rings === 3 ? 'Ring it again. I dare you.' : 'That is a write-up. For the bell.';
    if (state.rings >= 4) { heat.add(1); state.rings = 0; } if (g) { g.flinch = state.rings === 0 ? 0.6 : 0; bark(g.name, line, g.voice); }
  }, { strict: false });
  S('parcel', 0, -3.0, -7.3, 1.1, 'Mail desk', 'Package', 'Ask for your package', async () => {
    const day = Math.floor(performance.now() / 1200000); if (state.parcel === day) return toast('Nothing else for you today. You checked. You will check again.');
    state.parcel = day; audio.thud(); const it = pick([{ name: "Mom's cookies", col: '#b5651d', shape: 'bag', fx: 'snack' }, { name: 'Instant noodles', col: '#e0a63c', shape: 'bag', fx: 'snack' }, null]);
    if (it) { vend.give(it); toast(`A care package from home: ${it.name}. There is a note. You will read it later, alone.`); } else toast('A care package from home: a sweater. You will wear it exactly once, on a video call.');
    react(['Sign here. Anywhere. It does not matter.', 'That one has been here since Tuesday.'], 6);
  }, { strict: false });
  S('bench', 0, -7.2, 0, 1.2, 'Lobby', 'Sit', 'Sit and watch the lobby', async () => {
    hold(); await tween(1.4, () => {}); release(); toast(from('lobby', ['Someone swipes in four times before it works. You feel seen.', 'A delivery arrives. Nobody claims it. Everybody wants it.', 'The guard has not blinked. You checked.', 'Two people say "we should get lunch" and both know they will not.']));
  }, { strict: false });

  // 2nd floor
  for (const [k, z] of [-7, -3.5, 0, 3.5].entries()) S(`knock-${k}`, 1, -3.9, z, 0.9, 'Staff offices', 'Knock', 'Knock on the office door', async () => {
    audio.thud(); tween(0.25, () => {}).then(() => audio.thud()); tween(1.0, () => {}).then(() => bark('A voice behind the door', from('knock', ['In a meeting!', 'Office hours are Tuesdays. It is not Tuesday.', 'Is this about the budget? Then no.', 'One moment! ...It will be more than one moment.', 'Email me!', '*typing intensifies*'])));
  });
  S('meeting', 1, -6.5, 13, 1.3, 'Meeting room', () => (state.booked ? 'Spin' : 'Book'), () => (state.booked ? 'Spin on a chair' : 'Book the meeting room'), async () => {
    if (!state.booked) { state.booked = true; audio.ding(); return toast('Booked: Tuesday, 3 a.m. It was the only slot. The room is yours now.'); }
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return toast('You spin the chair with one finger and watch it go. This is what the room is for.'); // no spinning the whole view for someone who has asked for less motion
    const y0 = player.state.camYaw; hold(); try { await tween(2.2, t => { player.state.camYaw = y0 + t * Math.PI * 4; player.state.yaw = player.state.camYaw; }); } finally { player.state.camYaw = y0; release(); }
    woozy(2.5); toast('Two full turns. This is what the room is for.');
  }, { twice: true });

  // 3rd floor
  let turn = 0;
  S('class-3', 2, -2.74, -9.5, 1.6, 'Classroom · Global Works / Arts and Culture', 'Sit in', () => `Sit in on ${turn % 2 ? 'Arts and Culture' : 'Global Works'}`, script => ask(turn++ % 2 ? 'rubin' : 'cheng', script), { twice: true });
  S('read', 2, 4.6, 9.5, 1.2, 'Reading room', 'Read', 'Read for a while', async () => {
    hold(); document.body.classList.add('ko'); try { await tween(1.0, () => {}); skip(0.5); await tween(0.4, () => {}); } finally { document.body.classList.remove('ko'); release(); } toast(from('books', ['Half an hour with a book you chose yourself. Nobody will test you on it.', 'You read the same paragraph four times. It was a good paragraph.', 'A library book, due in 2019. You put it back carefully.']));
  });
  S('mic', 2, -6.0, 9.5, 1.0, 'Reading room', 'Mic', 'Test the microphone', async () => {
    audio.ding(); bark('You, into the microphone', pick(['Testing. Testing.', 'Is this thing on?', 'Hello, reading room!'])); react(['Shh!', 'This is the READING room.', 'Some of us have draft three due.'], 30, 1.2);
  });
  S('flyers', 2, -3.5, 3.0, 1.1, '3rd floor landing', 'Sign up', 'Sign up for an event', async () => {
    state.signed++; audio.tick(660); toast(`You sign up for "${pick(['Open mic', 'Resume workshop', 'Mattress safety training', 'Trivia night'])}". You are number ${state.signed} on the list. The list is one page.`);
    tween(45, () => {}).then(() => toast('The event you signed up for is starting on the 3rd floor. Nobody else came. There are a lot of snacks.'));
  });
  notice('board-3', 2, 4.1, -10, 'Hallway'); basin('basin-3m', 2, 6.1, -4.7, "Men's room"); basin('basin-3w', 2, 6.1, -9.5, "Women's room");
  for (const i of WELLED) S(`echo-${i}`, i, -4.2, 8.3, 0.9, 'Stairs', 'Shout', 'Shout down the stairs', async () => { bark('You', pick(['HELLO?', 'ECHO!', 'IS IT STILL ANTIQUITY?'])); tween(1.1, () => {}).then(() => bark('The stairs', pick(['...ello?', '...cho.', '...tiquity.']))); }, { strict: false });

  // dorm floors
  S('popcorn', DORMS, -5.9, 2.9, 1.1, 'Common room', 'Popcorn', 'Microwave some popcorn', async () => {
    audio.hum(2.2); hold(); try { await tween(2.3, () => {}); } finally { release(); } audio.ding(); vend.give({ name: 'Popcorn', col: '#f1e3a0', shape: 'bag', fx: 'snack' }); toast('Popcorn. You have about ten seconds before the floor knows.');
    const n = await gather(4, ['Is that popcorn?', 'I smelled it from my room.', 'Sharing is a floor value.', 'Who burnt it? Oh. Nobody. Carry on.'], { via: toCommon }).done;
    if (n) emit('popcorn', n);
    toast(n ? `Popcorn. ${n} ${n === 1 ? 'person appears' : 'people appear'} within seconds, as they always do.` : 'Popcorn, and nobody came. A rare and precious thing.'); return n;
  });
  S('switch', DORMS, -2.2, -0.6, 1.1, 'Lounge', 'Play', 'Play the Switch', async script => {
    const rival = others(level(), -2.2, -0.6, 14).map(([p]) => p).find(p => p.role === 'peer' || p.role === 'maker'), n = await timing({ title: rival ? `The lounge Switch · you against ${rival.name}` : 'The lounge Switch · you against the CPU', hint: 'Stop on the green' }, script);
    toast(n >= 3 ? `You win, ${n} to ${5 - n}. Be kind and take turns.` : `You lose, ${n} to ${5 - n}. The controller was drifting. Everyone says that.`);
    if (rival) tween(0.6, () => {}).then(() => bark(rival.name, n >= 3 ? pick(['Rematch. Now.', 'I was using the bad controller.']) : pick(['Ez.', 'Go do your reading.', 'Winner stays on.']), rival.voice)); return n;
  });
  S('rla-door', DORMS, -1.8, 5.5, 0.9, 'RLA room', 'Knock', "Knock on the RLA's door", async () => {
    const r = people.people.find(p => p.role === 'rla' && p.level === level()); audio.thud(); tween(0.25, () => {}).then(() => audio.thud());
    if (r) tween(0.9, () => {}).then(() => bark(r.name, pick(['I am on rounds! What is it?', 'Are you locked out again?', 'If this is about a mattress, I do not want to know.', 'Quiet hours start at eleven!']), r.voice));
  }, { strict: false });
  notice('board-dorm', DORMS, 5.6, -5.0, 'Hallway');

  // the 9th floor
  S('fort', 8, -0.8, 9.5, 1.0, 'The 9th floor', () => (state.fort ? 'Hide' : 'Build'), () => (state.fort ? 'Hide in the fort' : 'Build a mattress fort'), async () => {
    if (!state.fort) { hold(); for (let k = 0; k < 5; k++) { audio.thud(); await tween(0.32, () => {}); } state.fort = true; fort.visible = true; fortWall(true); release(); return toast('Four walls and a roof, all mattress. Housing must never know.'); }
    hold(); document.body.classList.add('ko'); await tween(1.6, () => {}); document.body.classList.remove('ko'); release(); toast(from('fort', ['It is quiet in here. It smells like a mattress. You understand your roommate now.', 'Nobody can find you. Nobody is looking. Still.', 'You could live here. People have.']));
  }, { twice: true });

  let woozyNo = 0; const woozy = secs => { const no = ++woozyNo; document.body.classList.add('woozy'); tween(secs, () => {}).then(() => { if (no === woozyNo) document.body.classList.remove('woozy'); }); }; // the latest one decides when it wears off
  const running = new Set();
  const reset = () => { for (const h of [...live]) clearOne(h); happenLevel = null; Object.assign(state, { jam: false, wash: 0, washed: false, late: 0, rings: 0, ringAt: 0, booked: false, fort: false, parcel: -1, signed: 0, board: '' }); fort.visible = false; fortWall(false); turn = 0; for (const t of ['w', 'd']) for (let k = 0; k < 3; k++) putBack(t, k, true); puddle.visible = false; document.body.classList.remove('woozy'); };
  showGpa();
  // ---- happenings: small things that turn up by chance, wherever you are in the building, so that every room and every
  // hallway always has something you could do. None of it has to be done: walk past and it moves on by itself. Two are out
  // on your floor at a time, one in the room you are standing in and one somewhere else (a hallway, when the floor has
  // one); use one, or leave it long enough, and another turns up a few seconds later in a different place.
  const pickOf = async (list, script) => (script ? list[Math.min(script[0] || 0, list.length - 1)] : staged(null, () => choose(list), list.length));
  const busyFor = async (sec, fn) => { hold(); try { await tween(sec, fn || (() => {})); } finally { release(); } };
  const FLYERS = ['"ROOMMATE WANTED. Must not microwave fish. This is not negotiable."', '"LOST: one left AirPod. Sentimental value. Also monetary value."', '"Free couch, 6th floor. You carry. It is heavier than it looks. It looks heavy."', '"A cappella auditions tonight. We know. We are sorry."',
    '"Study group for International Economics. Bring snacks, or supply and demand will be explained to you."', '"Whoever keeps ringing the guard\'s bell: we have cameras."', '"Intramural ping-pong, B3. Losers do the winner\'s laundry."', '"Missing: my will to finish this paper. Reward offered."'];
  const FREE = ['a single glove', 'a calculus textbook, 4th edition, annotated in despair', 'a lava lamp that still works', 'three hangers and a phone charger for a phone nobody has made since 2014', 'a mug that says WORLD\'S OKAYEST INTERN', 'half a deck of cards. The good half.', 'a framed photo of someone else\'s dog'];
  const HAPPEN = [
    { id: 'idcard', verb: 'Pick up', label: 'Pick up the lost NYU ID', prop: [[-0.09, 0.01, -0.06, 0.09, 0.02, 0.06, '#f4f3ef'], [-0.09, 0.02, 0.02, 0.09, 0.025, 0.06, '#57068c']], run: async sc => {
      const o = await pickOf([{ v: 'desk', label: 'Hand it to security', text: 'Somebody dropped this. Can you get it back to them?' }, { v: 'chat', label: 'Post it in the floor chat', text: 'Found an ID in the hallway. Describe your photo and it is yours.' }, { v: 'no', label: 'Leave it there', text: 'Not my circus.', topic: 'bye' }], sc);
      if (!o || o.v === 'no') return false; audio.ding(); emit('find', { g: o.v === 'desk' ? 'staff' : 'peer', n: 0.5 }); toast(o.v === 'desk' ? 'Security will get it home. The photo on it was, respectfully, a crime.' : 'Three people claim it. Only one of them describes the haircut.'); } },
    { id: 'wet', verb: 'Slide', label: 'Slide across the wet floor', hall: true, prop: [[-0.22, 0, -0.03, 0.22, 0.62, 0.03, '#f2c40f'], [-0.2, 0.3, -0.035, 0.2, 0.42, 0.035, '#2b2d33'], [-0.5, 0.003, -0.45, 0.5, 0.008, 0.45, '#9db4d1']], run: async sc => {
      const n = await timing({ title: 'Wet floor', hint: 'Stop in the green to stay on your feet', rounds: 3, onBeat: ok => { if (!ok) player.state.dip = 1; } }, sc); toast(n === 3 ? 'Six metres, arms out, perfect landing. Nobody saw. Tragic.' : n ? `You slide, wobble ${3 - n === 1 ? 'once' : 'twice'}, and style it out.` : 'You go down like a folding chair. The sign did warn you.'); react(n === 3 ? ['Okay, that was clean.', 'Ten out of ten.'] : ['Wet floor.', 'The sign. It is right there.'], 10); } },
    { id: 'ball', verb: 'Dribble', label: 'Dribble the stray basketball', ballish: '#d9742b', run: async sc => {
      const n = await timing({ title: 'Hallway handles', hint: 'Keep it going: stop in the green', rounds: 8, untilMiss: true, onBeat: () => { player.state.punch = 0.6; audio.thud(); } }, sc); toast(n >= 6 ? `${n} in a row. The floor below files a noise complaint.` : n ? `${n} bounces, then it gets away from you.` : 'It bounces off your shoe and rolls under something forever.'); if (n >= 6) emit('find', { g: 'peer', n: 0.25 }); } },
    { id: 'pizza', verb: 'Eat', label: 'Eat a slice of the abandoned pizza', prop: [[-0.24, 0, -0.24, 0.24, 0.05, 0.24, '#c9a27a'], [-0.2, 0.05, -0.2, 0.2, 0.06, 0.2, '#d3202f']], run: async () => {
      audio.gulp(); await busyFor(0.9, t => { player.state.sip = Math.sin(t * Math.PI); }); player.state.sip = 0; toast(pick(['Cold. Slightly stale. Free. Ten out of ten.', 'Whose was it? Yours now.', 'Pineapple. You make your peace with it.'])); react(['That was mine.', 'I was saving that.', 'Bold.'], 8, 1.1); } },
    { id: 'speaker', verb: 'Dance', label: 'Dance to the speaker somebody left on', prop: [[-0.12, 0, -0.1, 0.12, 0.3, 0.1, '#23252c'], [-0.07, 0.16, -0.105, 0.07, 0.27, -0.1, '#7fd1ff'], [-0.05, 0.04, -0.105, 0.05, 0.12, -0.1, '#7fd1ff']], run: async () => {
      await busyFor(2.4, t => { player.state.greet = 0.5; player.state.wave = true; player.state.yaw += Math.sin(t * Math.PI * 6) * 0.06; if (Math.floor(t * 8) !== Math.floor((t - 0.02) * 8)) audio.tick(330 + 110 * (Math.floor(t * 8) % 4)); }); player.state.greet = 0;
      const who = react(['Go off.', 'No. Keep going. I am filming.', 'This is what tuition is for.'], 12, 0.2); toast(who ? 'You dance. You are seen. There is no taking it back.' : 'You dance like nobody is watching, because nobody is.'); if (who) emit('find', { g: 'peer', n: 0.25 }); } },
    { id: 'coffee', verb: 'Mop', label: 'Mop up the spilled coffee', prop: [[-0.42, 0.003, -0.3, 0.42, 0.009, 0.3, '#5a3b22'], [0.3, 0, 0.2, 0.42, 0.14, 0.32, '#f4f3ef']], run: async () => {
      await busyFor(1.6, t => { player.state.punch = 0.4 + 0.3 * Math.sin(t * Math.PI * 6); }); audio.fizz(); emit('find', { g: 'staff', n: 0.5 }); toast('Spotless. Somewhere, Mr. Charles Anderson feels a weight lift and does not know why.'); } },
    { id: 'flyer', verb: 'Read', label: 'Read the flyer that fell off the board', prop: [[-0.11, 0.003, -0.15, 0.11, 0.008, 0.15, '#f2c40f']], run: async () => { audio.tick(700); toast(from('flyer', FLYERS)); } },
    { id: 'coin', verb: 'Pick up', label: 'Pick up the coin', prop: [[-0.03, 0.003, -0.03, 0.03, 0.012, 0.03, '#e0b23c']], run: async () => { audio.tick(1500); toast(pick(['A quarter, 1998. You are rich in the way that matters.', 'Heads. Today will be fine.', 'Tails. Today will also be fine.', 'A Metro token from a city that is not this one.'])); } },
    { id: 'plane', verb: 'Throw', label: 'Throw the paper plane', prop: [[-0.04, 0.003, -0.16, 0.04, 0.03, 0.16, '#f4f3ef'], [-0.14, 0.02, -0.02, 0.14, 0.026, 0.14, '#e4e2dc']], run: async () => {
      player.state.punch = 1; audio.tick(900); await busyFor(0.7); const m = 2 + Math.floor(Math.random() * 14); toast(m > 12 ? `${m} metres, a clean loop, and it lands in somebody's hood.` : m > 5 ? `${m} metres. Respectable.` : 'It turns left immediately and attacks the wall.'); if (m > 12) react(['Hey!', 'Who threw that?', 'Is this yours?'], 14, 0.4); } },
    { id: 'pod', verb: 'Pick up', label: 'Pick up the lost earbud', prop: [[-0.025, 0.003, -0.02, 0.025, 0.03, 0.02, '#f4f3ef']], run: async sc => {
      const o = await pickOf([{ v: 'post', label: 'Find the owner', text: 'Found one earbud. It is still playing. I am sorry about your taste.' }, { v: 'listen', label: 'Listen first', text: 'Just a second. For science.' }, { v: 'no', label: 'Put it back', text: 'Never mind.', topic: 'bye' }], sc);
      if (!o || o.v === 'no') return false; if (o.v === 'post') { emit('find', { g: 'peer', n: 0.5 }); toast('Returned within the hour. They hug you. It is a lot.'); } else toast(pick(['A podcast about medieval bread. Forty minutes in. You understand everything now.', 'One song, on repeat. You know which one.', 'Whale sounds. At this hour?'])); } },
    { id: 'books', verb: 'Shelve', label: 'Shelve the cart of books', prop: [[-0.3, 0, -0.2, 0.3, 0.06, 0.2, '#6f7480'], [-0.3, 0.5, -0.2, 0.3, 0.56, 0.2, '#6f7480'], [-0.26, 0.56, -0.16, -0.14, 0.82, 0.16, '#b8493f'], [-0.12, 0.56, -0.16, -0.02, 0.78, 0.16, '#3f6fb8'], [0.0, 0.56, -0.16, 0.12, 0.84, 0.16, '#e0b23c'], [-0.28, 0.06, -0.18, -0.24, 0.5, -0.14, '#6f7480'], [0.24, 0.06, 0.14, 0.28, 0.5, 0.18, '#6f7480']], run: async sc => {
      const n = await timing({ title: 'Shelving', hint: 'Right book, right shelf: stop in the green', rounds: 4 }, sc); if (n >= 3) emit('find', { g: 'prof', n: 0.25 }); toast(n >= 3 ? 'All in order. A professor somewhere senses a student who alphabetises.' : n ? 'Mostly right. Poetry is now under Tax Law. Close enough.' : 'You have invented a new filing system. It has no rules.'); } },
    { id: 'note', verb: 'Read', label: 'Read the sticky note', prop: [[-0.05, 0.003, -0.05, 0.05, 0.008, 0.05, '#e9a0b0']], run: async () => { audio.tick(800); toast(pick(['"You have got this. Probably." Unsigned.', '"Whoever took my oat milk: I hope it was worth it."', '"Meeting moved to never." Finally, good news.', '"Call your mom." You consider it.', '"The wifi password is still the old one. Do not tell them."'])); } },
    { id: 'box', verb: 'Dig', label: 'Dig through the FREE STUFF box', prop: [[-0.26, 0, -0.2, 0.26, 0.3, 0.2, '#b08a5a'], [-0.2, 0.3, -0.14, -0.02, 0.38, 0.04, '#4d5d53'], [0.02, 0.3, -0.1, 0.18, 0.42, 0.1, '#a05a4a'], [-0.2, 0.1, -0.205, 0.2, 0.22, -0.2, '#f4f3ef']], run: async () => { audio.clatter?.(); await busyFor(0.9, t => { player.state.punch = 0.5 * Math.sin(t * Math.PI * 4) ** 2; }); toast(`You find ${from('free', FREE)}. You leave it for the next person. Mostly.`); } },
    { id: 'balloon', verb: 'Pop', label: 'Pop the balloon', ballish: '#d3202f', float: 0.9, run: async () => { player.state.punch = 1; await busyFor(0.25); audio.thud(); audio.tick(2200); const who = react(['WHO did that?', 'My heart. My actual heart.', 'I am too tired for this.'], 12, 0.3); toast(who ? 'BANG. The whole floor flinches.' : 'BANG. It echoes down an empty hallway.'); } },
    { id: 'plant', verb: 'Water', label: "Water somebody's abandoned plant", prop: [[-0.12, 0, -0.12, 0.12, 0.2, 0.12, '#a05a4a'], [-0.03, 0.2, -0.03, 0.03, 0.5, 0.03, '#4d7a53'], [-0.16, 0.36, -0.05, 0.0, 0.42, 0.05, '#5a9a62'], [0.0, 0.44, -0.05, 0.16, 0.5, 0.05, '#5a9a62'], [-0.1, 0.5, -0.1, 0.1, 0.58, 0.1, '#5a9a62']], run: async () => { audio.fizz(); await busyFor(1.1); toast(pick(['It perks up. It has a name now. The name is Gerald.', 'You have kept one thing alive today. Count it.', 'It was plastic. You watered a plastic plant. Nobody saw.'])); } },
    { id: 'hop', verb: 'Hop', label: 'Hop the chalk hopscotch', hall: true, prop: [[-0.25, 0.003, -0.9, 0.25, 0.007, -0.4, '#e9a0b0'], [-0.25, 0.003, -0.35, 0.25, 0.007, 0.15, '#9db4d1'], [-0.25, 0.003, 0.2, 0.25, 0.007, 0.7, '#f2c40f']], run: async sc => {
      const n = await timing({ title: 'Hopscotch', hint: 'Land each square: stop in the green', rounds: 3, onBeat: ok => { if (ok) { player.state.hop = 1; audio.tick(660); } } }, sc); toast(n === 3 ? 'Three for three. You have peaked. It was in a hallway.' : 'You step on a line. The chalk judges you.'); } },
  ];
  const ringMat = new THREE.MeshBasicMaterial({ color: '#8f3df0', transparent: true, opacity: 0.8, depthWrite: false }), ringGeo = new THREE.RingGeometry(0.47, 0.62, 32).rotateX(-Math.PI / 2), gemMat = new THREE.MeshBasicMaterial({ color: '#b98cff' }), gemGeo = new THREE.OctahedronGeometry(0.09).scale(1, 1.5, 1); // a ring on the floor and a small gem turning above it: seen from across a room, and over a table
  const live = []; let happenIn = 1.2, happenLevel = null, happenT = 0;
  const clearOne = h => { const g = interior.levels[h.level].group; for (const m of h.meshes) { g.remove(m); if (m.geometry !== ringGeo && m.geometry !== gemGeo) m.geometry.dispose(); } const k = spots.indexOf(h.spot); if (k >= 0) spots.splice(k, 1); const j = live.indexOf(h); if (j >= 0) live.splice(j, 1); };
  const freeAt = (i, x, z) => { const y = interior.Y(i), P = interior.plan; if (P.welled(i) && Math.hypot(x - P.WELL.x, z - P.WELL.z) < 2.9) return false; if ((x > P.CORE - 3.4 && Math.abs(z) < 4.6) || x > P.CORE - 1.2 || Math.abs(x) > P.XI - 0.6 || Math.abs(z) > P.ZN - 0.6) return false; // not in front of the elevators, where Use means the elevator
    if (i === 0 && ((z > P.ZN - 3 && Math.abs(x) < 3.2) || z < -9.2)) return false; // nor in the front doorway, nor among the vending machines
    for (const [dx, dz] of [[0, 0], [0.55, 0], [-0.55, 0], [0, 0.55], [0, -0.55], [0.4, 0.4], [-0.4, -0.4], [0.4, -0.4], [-0.4, 0.4]]) if (interior.solid(x + dx + ox, y + 0.9, z + dz + oz, y)) return false;
    if (spots.some(q => q.levels.includes(i) && Math.hypot(q.x - x, q.z - z) < q.r + 1.0)) return false; if (interior.beds.some(b => b.level === i && Math.hypot(b.x - x, b.z - z) < 2.0)) return false;
    return !people.people.some(q => q.level === i && Math.hypot(q.g.position.x - x, q.g.position.z - z) < 1.3); };
  const placeIn = (i, r, f) => { for (let n = 0; n < 26; n++) { const x = r.x0 + 0.7 + Math.random() * Math.max(0.01, r.x1 - r.x0 - 1.4), z = r.z0 + 0.7 + Math.random() * Math.max(0.01, r.z1 - r.z0 - 1.4), d = Math.hypot(x - f.x, z - f.z); if (d > 2.2 && d < 16 && freeAt(i, x, z)) return [x, z]; } return null; };
  function happen(i, kindId = null, at = null) {
    const L = interior.levels[i], f = feet(), here = L.rooms.filter(r => f.x >= r.x0 && f.x <= r.x1 && f.z >= r.z0 && f.z <= r.z1).sort((p, q) => (p.x1 - p.x0) * (p.z1 - p.z0) - (q.x1 - q.x0) * (q.z1 - q.z0))[0];
    const inHere = h => here && h.spot.x >= here.x0 && h.spot.x <= here.x1 && h.spot.z >= here.z0 && h.spot.z <= here.z1, halls = L.rooms.filter(r => /hall|landing|lobby|open space/i.test(r.name) && r !== here);
    // one where you are, one somewhere else: whichever of the two is missing
    const order = here && !live.some(inHere) ? [here, ...halls, ...L.rooms] : [...halls.sort(() => Math.random() - 0.5), ...L.rooms.filter(r => r !== here).sort(() => Math.random() - 0.5), ...(here ? [here] : [])];
    let room = null, xz = at; if (!xz) for (const r of order) { xz = placeIn(i, r, f); if (xz) { room = r; break; } } if (!xz) return null;
    const isHall = room && /^hallway$|landing/i.test(room.name), pool = HAPPEN.filter(k => (kindId ? k.id === kindId : !live.some(h => h.kind === k) && (!k.hall || isHall || !room)));
    const kind = kindId ? pool[0] : pick(pool.length ? pool : HAPPEN.filter(k => !k.hall || isHall)); if (!kind) return null; // (chosen afresh each time from what fits this place: a wet floor belongs in a hallway)
    const [x, z] = xz, meshes = [];
    if (kind.ballish) { const g = new THREE.SphereGeometry(0.15, 12, 9).translate(x, interior.Y(i) + (kind.float || 0.15), z).toNonIndexed(); g.deleteAttribute('uv'); const m = new THREE.Mesh(paint(g, kind.ballish), mat); m.layers.set(NO_CAST); L.group.add(m); meshes.push(m); if (kind.float) meshes.push(box(i, x - 0.004, 0, z - 0.004, x + 0.004, kind.float - 0.14, z + 0.004, '#e4e2dc')); }
    for (const [x0, y0, z0, x1, y1, z1, col] of kind.prop || []) meshes.push(box(i, x + x0, y0, z + z0, x + x1, y1, z + z1, col));
    const ring = new THREE.Mesh(ringGeo, ringMat); ring.position.set(x, interior.Y(i) + 0.03, z); ring.layers.set(NO_CAST); ring.renderOrder = 2; L.group.add(ring); meshes.push(ring);
    const gem = new THREE.Mesh(gemGeo, gemMat); gem.position.set(x, interior.Y(i) + 1.25, z); gem.layers.set(NO_CAST); L.group.add(gem); meshes.push(gem);
    const h = { kind, level: i, ttl: 70 + Math.random() * 50, meshes, ring, gem, y: interior.Y(i), spot: null };
    S(`happen-${kind.id}-${++happenT}`, i, x, z, 1.15, room ? room.name : 'Hallway', kind.verb, kind.label, async sc => { const kept = await kind.run(sc); if (kept !== false) { clearOne(h); happenIn = 3 + Math.random() * 5; emit('happened', kind.id); } }, { happening: kind.id });
    h.spot = spots.at(-1); live.push(h); return h;
  }
  const happenings = dt => {
    const w = where(), i = w.inside ? w.level : null;
    if (i !== happenLevel) { for (const h of [...live]) if (!running.has(h.spot.id)) clearOne(h); happenLevel = i; happenIn = 1.2; } // another floor, or outside: what was out is put away, and this floor gets its own
    if (i === null || !happenOn) return;
    const t = performance.now() / 1000; ringMat.opacity = 0.62 + 0.28 * Math.sin(t * 3.2); for (const h of live) { const k = 1 + 0.1 * Math.sin(t * 3.2); h.ring.scale.set(k, 1, k); h.gem.position.y = h.y + 1.25 + 0.07 * Math.sin(t * 2.1 + h.spot.x); h.gem.rotation.y = t * 1.6; }
    for (const h of [...live]) { h.ttl -= dt; if (h.ttl <= 0 && !running.has(h.spot.id) && Math.hypot(h.spot.x - feet().x, h.spot.z - feet().z) > 4) { clearOne(h); happenIn = Math.min(happenIn, 2); } }
    if (live.length < 2) { happenIn -= dt; if (happenIn <= 0) { const h = happen(i); happenIn = h ? 4 + Math.random() * 6 : 1.5; if (h && !opts.seenRing) { opts.seenRing = true; save(); toast('A violet ring on the floor means there is something to do there. Or not. Up to you.'); } } }
  };
  let happenOn = true;
  return {
    spots, state, gpa, reset, laundry, art, faces, addGrade, happen, live, kinds: HAPPEN, set happenings(v) { happenOn = v; if (!v) for (const h of [...live]) clearOne(h); }, get happenings() { return happenOn; },
    addSpot: (...a) => S(...a), // other parts of the game (the pranks in life.js) put their own rows in the table
    // a game of ping-pong against someone who has just said yes
    match: (p, script) => withPaddle(async () => {
      const n = await rally(p, `Ping-pong · you against ${p.name}`, script);
      toast(n >= 3 ? `You win, ${n} to ${5 - n}. They want a rematch.` : `You lose, ${n} to ${5 - n}. They were barely trying.`);
      tween(0.6, () => {}).then(() => bark(p.name, n >= 3 ? pick(['Okay, okay. Again.', 'Lucky. Best of three.', 'I let you have that.']) : pick(['Too easy.', 'Go back to Antiquity.', 'Do you want me to play left-handed?']), p.voice)); return n;
    }),
    // the spot you are standing at, if any: the nearest whose reach you are inside
    near(pos, w) { if (!w.inside) return null; const x = pos.x - ox, z = pos.z - oz; let best = null; for (const s of spots) { if (!s.levels.includes(w.level)) continue; const d = Math.hypot(s.x - x, s.z - z); if (d < s.r && (!best || d < best.d)) best = { spot: s, d }; } return best; },
    // one at a time: a second press on the same thing while it is still going does nothing
    async run(s, script) { if (running.has(s.id)) return undefined; running.add(s.id); try { return await s.run(script); } finally { running.delete(s.id); } },
    // the second button: a nap on any bed that still has its mattress
    alt(pos, w) {
      if (!w.inside) return null; const x = pos.x - ox, z = pos.z - oz, b = interior.beds.filter(q => q.level === w.level).map(q => [q, Math.hypot(q.x - x, q.z - z)]).filter(([, d]) => d < 1.6).sort((p, q) => p[1] - q[1])[0]?.[0]; // the bed you are standing at, which is the nearest one: never the one behind it on the far side of a wall
      if (!b || !b.m || b.sleeper) return null; // nothing here, or bare, or somebody is in it
      return ['Nap on the bed', async () => { const h0 = clock.hour; hold(); document.body.classList.add('ko'); try { await tween(1.3, () => {}); skip(3); await tween(0.6, () => {}); } finally { document.body.classList.remove('ko'); release(); } const h = Math.floor(clock.hour), m = Math.floor((clock.hour - h) * 60); emit('nap'); const now = `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`; toast(Math.abs(clock.hour - h0) > 0.5 ? `You slept three hours. It is ${now}. Whose bed was that?` : `A power nap. It is ${now} in DC, same as outside your screen. Whose bed was that?`); }, 'Nap'];
    },
    // a swing at something of the building's that answers to one: the jammed printer
    canHit(pos, w) { return w.inside && w.level === -3 && state.jam && Math.hypot(pos.x - ox + 7.8, pos.z - oz + 3.05) < 2.0; },
    hit(pos, w) { if (!this.canHit(pos, w)) return false; state.jam = false; audio.clatter(); emit('printed'); toast('It shudders, thinks about it, and prints. Percussive maintenance: the oldest skill.'); return true; },
    update(dt) {
      if (dt < 5) happenings(dt); // (a nap passes hours in one call: that is not time for things to turn up in)
      // stand in front of a painting and look at it, and you are told what it is, once, as a label on the wall would
      const w = where(), f = feet(), seen = w.inside ? art.find(a => a.level === w.level && Math.hypot(a.x - f.x, a.z - f.z) < 2.3 && a.x - f.x > 0.4 && -Math.sin(player.state.camYaw) > 0.55) : null;
      if (seen !== looking) { looking = seen; if (seen) toast(`${seen.work.title} · ${seen.work.artist}, ${seen.work.when}. ${seen.work.what[0].toUpperCase() + seen.work.what.slice(1)}. The real one is in ${seen.work.where}. ${seen.work.quip}`); }
      { let best = null, bd = 2.4; const vx = -Math.sin(player.state.camYaw), vz = -Math.cos(player.state.camYaw); // an alumni portrait you are standing in front of and looking at: who it is, and whose photograph
        if (w.inside) for (const a of faces) { if (a.level !== w.level) continue; const dx = f.x - a.x, dz = f.z - a.z, d = Math.hypot(dx, dz); if (d < bd && dx * a.nx + dz * a.nz > 0.35 && -(vx * a.nx + vz * a.nz) > 0.5 && Math.abs(dx * a.nz - dz * a.nx) < 0.6) { bd = d; best = a; } }
        if (best !== facing) { facing = best; if (best) toast(`${best.who.name} · ${best.who.degree}, New York University. ${best.who.what}. Photo: ${best.who.by}.`); } }
      if (state.wash > 0) { state.wash -= dt; if (state.wash <= 0) { state.late = -state.wash; state.wash = 0; state.washed = true; toast('Your wash is done. On B3. Go, before somebody moves it.'); } } else if (state.washed) state.late = (state.late || 0) + dt; },
  };
}
