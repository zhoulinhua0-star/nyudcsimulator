// life.js: what gives the building a day, and you a name in it.
//
//   phone       messages from people in answer to what you do, and the pages for everything below
//   jobs        errands people send you: one at a time, an objective on screen, paid in reputation
//   wanted      write-ups are stars; at two, whoever is in charge on your floor comes for you; stay out of sight and one goes
//   wheels      the Metro sign on L Street (the scooters themselves are in street.js)
//   earbuds     three stations, synthesised (game.js makes the sound)
//   reputation  students, staff and professors each keep a view of you, −5 to +5, and it shows in how they greet you
//   the day     four classes at fixed hours, a bell an hour before, a report card at ten at night
//   pranks      water balloons, a note in the dorm lobby, the room signs swapped
//
// Everything hears about the game through emit(event, ...): main.js, rooms.js and people.js call it when something
// happens (a hit, a class, a pizza), and nothing here reaches into them beyond the handles it is given.
import * as THREE from 'three';
import { clock, paint, solidMaterial } from './look.js';
import { NO_CAST } from './shadows.js';
import { label } from './interior.js';
import { tap } from './tap.js';

const pick = a => a[Math.floor(Math.random() * a.length)], clamp = (v, a, b) => Math.min(b, Math.max(a, v));
// the timetable: who, the hour it starts, what it is, where. The bell goes an hour before; the door shuts an hour after.
const CLASSES = [['cheng', 9.5, 'Global Works', 'the 3rd-floor classroom'], ['rubin', 11, 'Arts and Culture', 'the 3rd-floor classroom'], ['sam', 13.5, 'Writing as Exploration', 'B205'], ['volpe', 15.5, 'International Economics', 'B109']];
const STOPS = ['Franklin Square', 'McPherson Square', 'Thomas Circle', 'Lafayette Square', 'Logan Circle', 'Mount Vernon Square'];
const GROUP = { staff: 'Staff', prof: 'Professors', peer: 'Students' };
const NOTES = ['Quiet hours are a suggestion', 'Free mattress, 9th floor, ask no questions', 'Whoever took my charger: I know'];

export function createLife({ scene, data, people, player, interior, origin, front, audio, toast, bark, tween, hold, release, heat, vend, opts, save, where, rooms, confront, isBusy, isBuilding, skip, snap, openMap, addGrade, ask, staged, choose }) {
  const [ox, oz] = origin, $ = id => document.getElementById(id), esc = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const here = () => { const w = where(); return { inside: w.inside, level: w.level, x: player.pos.x - ox, z: player.pos.z - oz }; };
  const near = (roles, max) => { const h = here(); if (!h.inside) return null; let best = null, bd = max; for (const p of people.people) { if (p.level !== h.level || !roles.includes(p.role) || p.asleep) continue; const dd = Math.hypot(p.g.position.x - h.x, p.g.position.z - h.z); if (dd < bd) { bd = dd; best = p; } } return best; };

  // ---- reputation
  opts.rep = { staff: 0, prof: 0, peer: 0, ...(opts.rep || {}) };
  const group = p => (p.role === 'prof' ? 'prof' : p.role === 'peer' || p.role === 'maker' ? 'peer' : 'staff');
  const rep = {
    get: g => opts.rep[g] || 0,
    set(g, v) { opts.rep[g] = clamp(Math.round(v * 100) / 100, -5, 5); save(); },
    add(g, dv) { const a = this.get(g); this.set(g, a + dv); const b = this.get(g); if (a < 3 && b >= 3) toast(`${GROUP[g]} like you now. It shows.`); else if (a > -3 && b <= -3) toast(`${GROUP[g]} have had enough of you. That shows too.`); },
  };
  people.repOf = p => rep.get(group(p)); // people.js asks this when it chooses how someone greets you

  // ---- messages
  const messages = []; let unread = 0; const told = new Set(), bumped = new Map();
  const msg = (from, text, once) => { if (once) { if (told.has(once)) return; told.add(once); } messages.push({ from, text }); if (messages.length > 30) messages.shift(); unread++; $('t-phone').classList.add('unread'); audio.tick(880); toast(`${from}: ${text.length > 70 ? text.slice(0, 68) + '…' : text}`); if ($('phone').open) render(); };

  // ---- jobs
  const sam = () => people.people.find(p => p.id === 'sam'), spotOf = p => ({ level: p.level, x: p.g.position.x, z: p.g.position.z });
  const DEFS = {
    roommate: () => ({ from: 'Your RLA', text: 'Have you seen your roommate? Find them and tell me they are alive.', steps: [{ say: 'Find your roommate, Kannon (try the 9th floor)', ev: (e, a) => e === 'talk' && a.id === 'ninth', at: () => ({ level: 8, x: 3.6, z: 10.4 }) }, { say: 'Tell an RLA', ev: (e, a) => e === 'talk' && a.role === 'rla' }], pay: () => rep.add('staff', 1), done: 'Your RLA does not ask where. Staff think better of you.' }),
    print: () => ({ from: 'Professor Sam', text: 'Print my handout on B3 and bring it to B205? The printer jams. Hit it.', steps: [{ say: 'Print the handout on B3', ev: e => e === 'printed', at: () => ({ level: -3, x: -7.8, z: -1.7 }) }, { say: 'Bring it to Professor Sam in B205', ev: (e, a) => e === 'talk' && a.id === 'sam', at: () => spotOf(sam()) }], pay: () => rep.add('prof', 1), done: 'Handout delivered. Professors think better of you.' }),
    ninth: () => ({ from: 'Your roommate', text: 'bring a mattress up to 9. do NOT let an RLA see you with it', steps: [{ say: 'Carry a mattress to the 9th floor, unseen', tick: () => player.state.carry && here().inside && here().level === 8, at: () => ({ level: 8, x: 0, z: 9.5 }) }], fail: () => (player.state.carry && near(['rla'], 7) ? 'An RLA saw the mattress. The job is off.' : null), pay: () => rep.add('peer', 1), done: 'One more for the pile. Students think better of you.' }),
    pizza: () => { const who = pick(people.people.filter(p => p.resident)); if (!who) return null; people.bringHome(who); return { who, from: who.name, text: `Bring me a pizza? ${who.room.replace('Dorm room', 'Room')}, floor ${label(who.floor)}. I will owe you.`, steps: [{ say: "Get a pizza (Domino's, or order on your phone)", tick: () => vend.has('pizza'), at: () => null }, { say: `Bring it to ${who.name} while it is hot`, limit: 150, tick: () => vend.has('pizza') && here().inside && here().level === who.floor && Math.hypot(who.g.position.x - here().x, who.g.position.z - here().z) < 2.3, at: () => spotOf(who) }], pay: () => { vend.take('pizza'); rep.add('peer', 1); bark(who.name, pick(['You are a hero. An actual hero.', 'Still hot! I owe you one.', 'Best person on this floor. Do not tell the others.']), who.voice); }, over: () => { who.pinned = false; }, done: 'Pizza delivered. Students think better of you.' }; },
    late: c => ({ from: people.people.find(p => p.id === c[0]).name, text: `${c[2]} in an hour, in ${c[3]}. Be there.`, cls: c[0], steps: [{ say: `Sit in on ${c[2]} · ${c[3]}`, ev: (e, a) => e === 'class' && a.id === c[0], at: () => spotOf(people.people.find(p => p.id === c[0])) }], until: (c[1] + 1) % 24, pay: () => {}, done: `On time for ${c[2]}.` }),
  };
  const jobs = {
    pending: [], active: null, done: new Set(), offerIn: 70,
    offer(id, arg) { if (this.pending.some(j => j.id === id) || (this.active && this.active.id === id)) return false; const j = DEFS[id](arg); if (!j) return false; this.pending.push({ id, step: 0, t: 0, ...j }); if (id !== 'late') msg(j.from, j.text); return true; },
    accept(id) { if (this.active) return false; const k = this.pending.findIndex(j => j.id === id); if (k < 0) return false; this.active = this.pending.splice(k, 1)[0]; this.active.step = 0; this.active.t = 0; audio.tick(660); goal(); return true; },
    drop(why) { const j = this.active; if (!j) return; this.active = null; j.over?.(); if (why) toast(why); goal(); },
    next() { const j = this.active; j.step++; j.t = 0; if (j.step < j.steps.length) { audio.tick(760); return goal(); } this.active = null; this.done.add(j.id); j.pay(); j.over?.(); audio.ding(); toast(`Job done. ${j.done}`); goal(); const k = this.pending.findIndex(p => p.id === 'late'); if (k >= 0) this.accept('late'); },
    on(e, a, b) { const s = this.active && this.active.steps[this.active.step]; if (s && s.ev && s.ev(e, a, b)) this.next(); },
    tick(dt) {
      if ((this.offerIn -= dt) <= 0) { this.offerIn = 95; if (this.pending.length < 2) { const ids = ['roommate', 'print', 'ninth', 'pizza'].filter(id => !this.done.has(id) && !this.pending.some(j => j.id === id) && !(this.active && this.active.id === id)); if (ids.length) this.offer(pick(ids)); } }
      const j = this.active; if (!j) return; const s = j.steps[j.step]; j.t += dt;
      const why = j.fail && j.fail(); if (why) return this.drop(why);
      if (s.limit && j.t > s.limit) return this.drop(j.id === 'pizza' ? 'The pizza went cold. The job is off.' : 'Too slow. The job is off.');
      if (s.tick && s.tick()) this.next(); else goal(); // every frame: the floor arrow and the dot on the map follow you up and down the building, and the person you are looking for
    },
    late(cls) { if (this.active && this.active.id === 'late' && (!cls || this.active.cls === cls)) this.drop(); this.pending = this.pending.filter(j => !(j.id === 'late' && (!cls || j.cls === cls))); }, // the errand of getting to a class (this one, or whichever it is) is over
  };
  let mark = null;
  function goal() { // the one line on screen that says what you are doing, and the dot on the minimap that says where
    const j = jobs.active, el = $('goal'); mark = null; if (!j) return el.classList.remove('on');
    const s = j.steps[j.step], at = s.at && s.at(), h = here(); let hint = '';
    if (at) { if (!h.inside || h.level !== at.level) hint = ` · ${label(at.level)} ${!h.inside || at.level > h.level ? '▲' : '▼'}`; else mark = { x: at.x + ox, z: at.z + oz }; }
    const left = s.limit ? ` · ${Math.max(0, Math.ceil(s.limit - j.t))} s` : '';
    const text = `${s.say}${hint}${left}`; if (el.textContent !== text) el.textContent = text; el.classList.add('on');
  }

  // ---- the school day
  const day = {
    today: {}, now: clock.hour, n: 1, forgiven: false,
    attend(id) { const c = CLASSES.find(k => k[0] === id); if (!c || this.today[id]) return; const d = (this.now - c[1] + 24) % 24; if (d >= 23 || d <= 1) this.today[id] = 'attended'; }, // from the bell to the door shutting
    advance(h0, h1) { // the clock has gone from h0 to h1 (a frame's worth, or a nap's)
      const passed = t => (h0 <= h1 ? t > h0 && t <= h1 : t > h0 || t <= h1); this.now = h1;
      for (const c of CLASSES) {
        if (passed((c[1] + 23) % 24) && !this.today[c[0]]) { audio.ding(); toast(`${c[2]} in an hour, in ${c[3]}.`); jobs.late(); jobs.offer('late', c); jobs.accept('late'); } // the next class's bell takes over from the last one's, if that is still open
        if (passed((c[1] + 1) % 24) && !this.today[c[0]]) { this.today[c[0]] = 'missed'; addGrade(1); jobs.late(c[0]); msg(people.people.find(p => p.id === c[0]).name, pick(['You missed class today. It was a good one.', 'Your seat was empty. I noticed.', `We covered a lot in ${c[2]}. Without you.`])); }
      }
      if (passed(22)) report();
      if (h1 < h0) { this.today = {}; this.forgiven = false; this.n++; } // midnight
    },
  };
  function report() {
    const went = CLASSES.filter(c => day.today[c[0]] === 'attended').length, g = (opts.grades || []), gpa = g.length ? g.reduce((a, b) => a + b, 0) / g.length : 0;
    $('report').innerHTML = `<h2>Day ${day.n}</h2><p class="r-sub">Report card</p><p><b>${went} of ${CLASSES.length}</b> classes</p><p><b>${g.length ? gpa.toFixed(1) : '–'}</b> GPA</p><p><b>${heat.n}</b> write-ups outstanding</p><p class="r-say">${went === CLASSES.length ? 'A model student. Suspicious.' : went ? 'You went to some of it. That is most of the battle.' : 'You did not go to a single class. The building noticed.'}</p>`;
    $('report').classList.add('on'); audio.ding(); tween(9, () => {}).then(() => $('report').classList.remove('on'));
  }

  // ---- the Metro: a sign on L Street, the squares it goes to, and the ride home
  const centre = name => { const a = data.areas.find(k => k.name === name); if (!a) return null; const r = a.rings[0]; let x = 0, z = 0, n = 0; for (let i = 0; i + 1 < r.length; i += 2) { x += r[i]; z += r[i + 1]; n++; } x /= n; z /= n; if (/Circle$/.test(name)) z += 11; /* a circle has a general on a horse in the middle of it: you come up at the edge of his lawn, in front of him */ for (let k = 0; k < 40 && isBuilding(x, z); k++) { x += Math.cos(k * 2.4) * (1 + k * 0.6); z += Math.sin(k * 2.4) * (1 + k * 0.6); } return isBuilding(x, z) ? null : { name, x, z }; };
  const sign = { x: front[0] - 13, z: front[1] + 1.3 }; // west of the door, clear of the scooters
  { const g = new THREE.BoxGeometry(0.34, 2.7, 0.34).translate(sign.x, 1.35, sign.z).toNonIndexed(); g.deleteAttribute('uv'); const m = new THREE.Mesh(paint(g, '#4a3626'), solidMaterial()); m.layers.set(NO_CAST); scene.add(m);
    const t = new THREE.BoxGeometry(0.36, 0.42, 0.36).translate(sign.x, 2.45, sign.z).toNonIndexed(); t.deleteAttribute('uv'); const top = new THREE.Mesh(paint(t, '#f4f3ef'), solidMaterial()); top.layers.set(NO_CAST); scene.add(top); }
  const ride = async (x, z, said) => { if (isBusy()) return false; hold(); document.body.classList.add('ko'); try { await tween(1.1, () => {}); player.go(x, z, 0.6); skip(1 / 6); await tween(0.5, () => {}); } finally { document.body.classList.remove('ko'); release(); } toast(said); return true; };
  const metro = {
    sign, stops: STOPS.map(centre).filter(Boolean),
    go(k) { const s = this.stops[k]; return s ? ride(s.x, s.z, `${s.name}. Doors closing. Ten minutes, door to door.`) : Promise.resolve(false); },
    home() { return ride(front[0], front[1] + 5.5, 'L Street. Mind the gap between you and your reading.'); },
    async open() { if (isBusy()) return; const dlg = $('metro'); $('metro-list').innerHTML = this.stops.map((s, k) => `<button data-v="${k}"><b>M</b><span>${esc(s.name)}</span></button>`).join(''); hold(); const v = await ask(dlg); release(); if (v !== null) await this.go(+v); }, // held while the panel is up, like the elevator's and the vending machines'
  };

  // ---- pranks
  let balloons = 0; const swapped = new Set();
  people.sawSwap = p => { if (!p.resident || !swapped.has(p.floor) || p.sawSwap) return false; p.sawSwap = true; return true; }; // the first time each student there is spoken to
  const caught = (what) => { const a = near(['rla', 'guard', 'director'], 8); if (!a || heat.muted) return false; heat.add(1); bark(a.name, what, a.voice); return true; };
  rooms.addSpot('signs', [3, 4, 5, 6, 7], -4.5, -2.6, 0.9, 'Hallway', 'Swap', 'Swap the room signs', async () => {
    const lvl = here().level; if (swapped.has(lvl)) { swapped.delete(lvl); for (const p of people.people) if (p.floor === lvl) p.sawSwap = false; return toast('You put the signs back the way they were. Probably.'); }
    swapped.add(lvl); audio.tick(300); toast('Room 2 is Room 4 now, and Room 4 is Room 2. Nobody will find their bed tonight.'); rep.add('peer', -0.25);
    caught('Those signs are numbered for a REASON. Write-up.');
  }, { twice: true });
  rooms.addSpot('note', [3, 4, 5, 6, 7], 5.6, 5.0, 0.9, 'Hallway', 'Note', 'Stick a note up by the elevators', async script => {
    const list = NOTES.map(text => ({ label: text.length > 24 ? text.split(' ').slice(0, 3).join(' ') : text, text })), o = script ? list[script[0] || 0] : await staged(null, () => choose(list), list.length); if (!o) return;
    audio.tick(520); toast(`You stick it up: "${o.text}". It will be there for weeks.`);
    const r = people.people.find(p => p.role === 'rla' && p.level === here().level); if (r) tween(25, () => {}).then(() => bark(r.name, pick(['Who keeps putting notes up?', 'I am taking this down. Again.', 'This is not what the board is for. There is no board. That is the point.']), r.voice));
  });
  const ball = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 8), new THREE.MeshBasicMaterial({ color: '#4aa3df' })); ball.layers.set(NO_CAST); ball.visible = false; scene.add(ball);

  // ---- the phone
  let page = 'messages', delivery = 0, driver = false, photo = '', openedAt = 0, station = '';
  const music = k => { station = k || ''; audio.music(k); if ($('phone').open) render(); };
  function render() {
    for (const b of $('phone').querySelectorAll('[data-page]')) b.setAttribute('aria-selected', b.dataset.page === page);
    const body = $('phone-body'), btn = (v, text, on) => `<button data-app="${v}"${on ? ' aria-pressed="true"' : ''}>${text}</button>`;
    if (page === 'messages') body.innerHTML = messages.length ? [...messages].reverse().map(m => `<p class="m"><b>${esc(m.from)}</b>${esc(m.text)}</p>`).join('') : '<p class="note">No messages. Enjoy it.</p>';
    else if (page === 'jobs') { const j = jobs.active; body.innerHTML = (j ? `<p class="m now"><b>Now · ${esc(j.from)}</b>${esc(j.steps[j.step].say)}</p><button data-job="-drop">Give up on it</button>` : '<p class="note">Nothing on. People will ask.</p>') + jobs.pending.map(p => `<p class="m"><b>${esc(p.from)}</b>${esc(p.text)}</p><button data-job="${p.id}"${j ? ' disabled' : ''}>${j ? 'Finish the other one first' : 'Take it'}</button>`).join('') + `<p class="note">${jobs.done.size} done so far.</p>`; }
    else if (page === 'day') body.innerHTML = `<p class="note">Day ${day.n}. The bell goes an hour before each class.</p>` + CLASSES.map(c => { const h = Math.floor(c[1]), s = day.today[c[0]]; return `<p class="m"><b>${String(h).padStart(2, '0')}:${c[1] % 1 ? '30' : '00'} · ${esc(c[2])}</b>${esc(c[3][0].toUpperCase() + c[3].slice(1))}${s ? ` · ${s === 'attended' ? 'there ✓' : 'missed ✗'}` : ''}</p>`; }).join('');
    else if (page === 'people') body.innerHTML = Object.keys(GROUP).map(g => { const v = rep.get(g); return `<p class="m"><b>${GROUP[g]}</b>${v >= 3 ? 'like you' : v <= -3 ? 'have had enough of you' : v > 0.5 ? 'think well of you' : v < -0.5 ? 'are wary of you' : 'have no view of you yet'}<span class="bar"><i style="left:${50 + v * 10}%"></i></span></p>`; }).join('') + '<p class="note">Liked enough, staff let a first write-up go, professors forgive a bad answer, and students never leave you hanging.</p>';
    else body.innerHTML = '<p class="note">Earbuds</p><div class="apps">' + [['lofi', 'Lo-fi'], ['gogo', 'Go-go'], ['strings', 'Strings'], ['', 'Off']].map(([k, n]) => btn(`music:${k}`, n, station === k)).join('') + '</div><p class="note">And</p><div class="apps">' + btn('camera', 'Camera') + btn('pizza', delivery > 0 ? 'Pizza on its way' : driver ? 'Driver in the lobby' : "Order Domino's") + btn('home', 'Metro home') + btn('map', 'Map') + '</div>' + (photo ? `<img alt="Your last photo" src="${photo}">` : '') + `<p class="note">Water balloons: ${balloons}. Fill them at any basin.</p>`;
  }
  const phone = {
    open(p) { if (isBusy() || $('phone').open) return; if (p) page = p; else if (unread) page = 'messages'; /* with something unread, it opens on your messages */ hold(); document.exitPointerLock?.(); openedAt = performance.now(); $('phone').showModal(); unread = 0; $('t-phone').classList.remove('unread'); render(); audio.tick(700); },
    close() { if ($('phone').open) $('phone').close(); },
  };
  $('phone').addEventListener('close', () => release());
  $('phone').addEventListener('click', e => { if (e.target === $('phone') && performance.now() - openedAt > 400) phone.close(); });
  const after = fn => { $('phone').addEventListener('close', fn, { once: true }); phone.close(); }; // put the phone away, and then: once it has let go of you, not on a timer that might come first
  tap($('phone'), (e, b) => {
    if (performance.now() - openedAt < 400) return; // the tap that opened the phone, and the click that trails it, are not also a tap on whatever opened under the finger
    if (b.dataset.page) { page = b.dataset.page; audio.tick(); return render(); }
    if (b.dataset.job) { if (b.dataset.job === '-drop') jobs.drop('You let that one go.'); else jobs.accept(b.dataset.job); return render(); }
    const a = b.dataset.app; audio.tick();
    if (a.startsWith('music:')) return music(a.slice(6) || null);
    if (a === 'camera') { photo = snap(); audio.tick(1200); return render(); }
    if (a === 'pizza') { if (delivery <= 0 && !driver) { delivery = 50; msg("Domino's", 'Order placed: one pepperoni. Meet your driver in the lobby in about a minute.'); } return render(); }
    if (a === 'map') return after(() => openMap());
    if (a === 'home') { if (here().inside) return toast('The Metro does not stop inside the building. Go outside first.'); after(() => metro.home()); }
  }, e => e.target.closest('[data-page], [data-job], [data-app]'));
  tap($('t-phone'), () => phone.open());

  let wantedCool = 0, unseen = 0, lastHour = clock.hour, auto = true; // auto: whether being wanted does anything by itself (the game's own checks switch it off to test write-ups one at a time)
  return {
    messages, jobs, rep, day, metro, phone, music,
    get mark() { return mark; }, get balloons() { return balloons; }, set auto(v) { auto = v; },
    // the clock was moved by hand (the slider in Settings), or ran on while you were at the title screen: that is not a
    // school day you lived through, so no bells, no missed classes and no report card for the hours in between
    sync() { lastHour = day.now = clock.hour; },
    emit(e, a, b) {
      if (e === 'hit') rep.add(group(a), -1);
      else if (e === 'stole') rep.add('peer', -0.5); // somebody's dinner, off the table in the vestibule
      else if (e === 'missed') msg(a.from, a.text); // and they have noticed
      else if (e === 'find') rep.add(a.g, a.n); // a good turn done on the way past: a lost card handed in, a spill mopped
      else if (e === 'greet') { if (b !== 'left' && (bumped.get(a.id) ?? -1e9) < performance.now() - 60000) { bumped.set(a.id, performance.now()); rep.add(group(a), 0.25); } }
      else if (e === 'class') { day.attend(a.id); rep.add('prof', a.grade === 4 ? 0.5 : a.grade === 1 ? -0.25 : 0); const g = opts.grades || [], v = g.reduce((x, y) => x + y, 0) / (g.length || 1); if (g.length >= 3 && v >= 3.5) msg('Mom', 'Your advisor emailed us your grades. So proud. Call me.', 'proud'); else if (g.length >= 3 && v < 2.2) msg('Ms. Drame', 'Come and see me this week. My door is open. Bring nothing but yourself.', 'drame'); }
      else if (e === 'escorted') { rep.add('staff', -1); msg('Your roommate', pick(['heard you got walked out lol', 'the whole floor watched you get escorted. legend', 'did the guard really carry you out'])); }
      else if (e === 'heat') { if (a === 1 && rep.get('staff') >= 3 && !day.forgiven) { day.forgiven = true; heat.reset(); msg('Your RLA', 'I am letting that one go. Once. Because it is you.'); } else if (a === 1) msg('Your RLA', 'We need to talk about what happened on the floor.', 'first'); }
      else if (e === 'popcorn') rep.add('peer', 0.5 * Math.min(a, 2));
      else if (e === 'mattress') { if (a === 3) msg('NYU Housing', 'A reminder that mattresses are university property and are counted. Somebody is counting them.', 'housing'); }
      else if (e === 'nap') msg('Your roommate', 'were you asleep in someone ELSE\'s bed just now', 'nap');
      else if (e === 'water') { balloons = Math.min(3, balloons + 1); toast(`Clean hands, and one water balloon filled while you were there. You have ${balloons}.`); }
      jobs.on(e, a, b);
    },
    // out of doors: the Metro sign
    use(pos, w) { return !w.inside && Math.hypot(pos.x - sign.x, pos.z - sign.z) < 2.0 && pos.y < 1 ? ['Take the Metro', () => metro.open(), false, 'Metro'] : null; },
    // the second button, when there is a balloon in your hand and someone in front of you to wear it
    alt(pos, w) {
      if (!balloons || !w.inside) return null; const h = here(); let t = null, bd = 7.5;
      for (const p of people.people) { if (p.level !== h.level || p.asleep) continue; const dx = p.g.position.x - h.x, dz = p.g.position.z - h.z, dd = Math.hypot(dx, dz); if (dd > 2.1 && dd < bd && (dx * player.fwd.x + dz * player.fwd.z) / dd > 0.6) { bd = dd; t = p; } }
      return t && ['Throw a water balloon at ' + t.name, async () => {
        balloons--; player.state.punch = 1; const from = new THREE.Vector3(player.pos.x, player.pos.y + 1.5, player.pos.z), to = new THREE.Vector3(t.g.position.x + ox, interior.Y(t.level) + 1.5, t.g.position.z + oz); ball.visible = true;
        await tween(0.42, k => { ball.position.lerpVectors(from, to, k); ball.position.y += Math.sin(k * Math.PI) * 0.7; }, false); ball.visible = false; audio.fizz(); t.flinch = 1; people.face(t, player.pos);
        const g = group(t); bark(t.name, g === 'peer' ? pick(['COLD! You are dead. I mean it.', 'Oh it is ON.', 'My HAIR!']) : pick(['I beg your pardon?!', 'This is a dry-clean blazer.', 'In this building. In THIS building.']), t.voice);
        if (g !== 'peer') rep.add(g, -0.5); if (!heat.muted && (['rla', 'guard', 'director'].includes(t.role) || near(['rla', 'guard', 'director'], 8))) heat.add(1);
      }, 'Throw'];
    },
    update(dt) {
      const h = clock.hour; if (h !== lastHour) { day.advance(lastHour, h); lastHour = h; }
      jobs.tick(dt);
      if (delivery > 0 && (delivery -= dt) <= 0) { driver = true; msg("Domino's", 'Your driver is in the lobby. They will not come up. They never come up.'); }
      if (driver && here().inside && here().level === 0) { driver = false; vend.give({ name: 'pepperoni pizza', col: '#c8102e', shape: 'slice', fx: 'pizza' }); audio.ding(); toast('Pizza, handed over in the lobby. Still hot.'); jobs.on('pizza'); }
      // wanted: at two stars whoever is in charge on your floor does not wait to be hit; out of everyone's sight, it fades
      wantedCool = Math.max(0, wantedCool - dt);
      if (auto && !heat.muted && heat.n >= 2 && !isBusy() && wantedCool <= 0) { const a = near(['rla', 'director'], 10); if (a && !a.busy && !a.talking) { wantedCool = 45; confront(a, 'wanted'); } }
      if (auto && heat.n > 0) { unseen = near(['rla', 'guard', 'director'], 14) ? 0 : unseen + dt; if (unseen >= 40) { unseen = 0; heat.cool(); toast('They have stopped looking for you. One star less.'); } } else unseen = 0;
    },
    reset() { messages.length = 0; unread = 0; told.clear(); bumped.clear(); jobs.pending = []; if (jobs.active) jobs.drop(); jobs.done.clear(); jobs.offerIn = 1e9; for (const g of Object.keys(GROUP)) opts.rep[g] = 0; day.today = {}; day.forgiven = false; day.now = clock.hour; lastHour = clock.hour; balloons = 0; swapped.clear(); for (const p of people.people) { p.sawSwap = false; p.pinned = false; } wantedCool = 0; unseen = 0; delivery = 0; driver = false; music(null); $('t-phone').classList.remove('unread'); $('report').classList.remove('on'); goal(); },
  };
}
