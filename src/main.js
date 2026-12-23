// main.js: load the baked downtown (data/nyudc.json), build the world in stages while the loading bar moves, show
// the title over a slow flyover of 1307 L Street, then hand the camera to the player.
import * as THREE from 'three';
import { makeHeightField, buildTerrain } from './terrain.js';
import { paintGround } from './ground.js';
import { buildBuildings } from './buildings.js';
import { buildTrees } from './trees.js';
import { buildSky } from './sky.js';
import { buildLamps } from './lamps.js';
import { createShadows } from './shadows.js';
import { createPlayer } from './player.js';
import { createPeople, LABEL } from './people.js';
import { buildInterior, FLOOR_LIST, label } from './interior.js';
import { createVending } from './vending.js';
import { createStreet } from './street.js';
import { buildCars } from './cars.js';
import { buildTraffic } from './traffic.js';
import { createMinimap } from './minimap.js';
import { createOnline, cleanLook, speechTag, dropTag } from './online.js';
import { makePerson, pose } from './figure.js';
import { createWorld, createAudio, createGlass } from './game.js';
import { buildNYU, buildDominos, NYU_ID, DOMINOS_ID } from './nyu.js';
import { installDebug } from './debug.js';
import { createHeat } from './heat.js';
import { tap } from './tap.js';
import { createDelivery } from './delivery.js';
import { buildLandmarks } from './landmarks.js';
import { createHoney } from './honey.js';
import { createCarjack } from './carjack.js';
import { createRooms } from './rooms.js';
import { createLife } from './life.js';
import { makeCanopy } from './chute.js';
import { clock, setTime, tickLook, interiorMaterial } from './look.js';
import { dcHour } from './clocks.js';
import { toPts, inside, area } from './geom.js';

const $ = id => document.getElementById(id);
const bar = (p, text) => { $('bar').style.transform = `scaleX(${p})`; if (text) $('status').textContent = text; };
const tick = () => new Promise(r => setTimeout(r, 0));
const fail = msg => { $('status').textContent = msg; document.body.classList.add('error'); throw new Error(msg); };
const ease = t => t * t * (3 - 2 * t);
const coarse = matchMedia('(pointer: coarse)').matches;
if (coarse) document.body.classList.add('touch'); // the phone layout hangs off this class, so it can be checked on a desktop too

const saved = (() => { try { return JSON.parse(localStorage.getItem('nyudc') || '{}'); } catch { return {}; } })();
const opts = { camera: 'auto', shadows: true, sound: true, street: true, flow: true, real: true, mini: true, ...saved };
if (coarse && saved.shadows === false && !saved.shadowsSet && !saved.shadowsAuto) opts.shadows = true; /* phones used to start without the sun's shadows; nobody who has that saved chose it */
if (opts.real) setTime(dcHour()); /* the day outside is the real one in Washington, from the first frame of the title screen */
opts.keys = { fwd: 'KeyW', back: 'KeyS', left: 'KeyA', right: 'KeyD', run: 'ShiftLeft', jump: 'Space', use: 'KeyE', hit: 'KeyF', alt: 'KeyG', phone: 'KeyX', drink: 'KeyQ', drop: 'KeyR', cam: 'KeyV', map: 'KeyM', chat: 'Enter', ...(saved.keys || {}) };
if (saved.keys && !saved.keys.alt) opts.keys.alt = ['KeyG', 'KeyB', 'KeyH', 'KeyT', 'KeyY'].find(c => !Object.values(saved.keys).includes(c)) || 'KeyG';
if (saved.keys && !saved.keys.phone) opts.keys.phone = ['KeyX', 'KeyC', 'KeyZ', 'KeyN', 'KeyU'].find(c => !Object.values(opts.keys).filter((v, i) => Object.keys(opts.keys)[i] !== 'phone').includes(c)) || 'KeyX'; // keys chosen before this one existed keep their meaning: the new one takes a free key
const save = () => { try { localStorage.setItem('nyudc', JSON.stringify(opts)); } catch { /* private mode */ } };

async function load(name) {
  const res = await fetch(`data/${encodeURIComponent(name)}.json`).catch(() => null);
  if (!res || !res.ok) fail(`Could not load the map (data/${name}.json).`);
  const total = +res.headers.get('Content-Length') || 0, reader = res.body.getReader(), parts = [];
  for (let got = 0; ;) {
    const { done, value } = await reader.read();
    if (done) break;
    parts.push(value); got += value.length;
    if (total) bar(0.4 * Math.min(1, got / total));
  }
  return JSON.parse(await new Blob(parts).text());
}

async function main() {
  const canvas = $('view');
  if (!canvas.getContext('webgl2')) fail('This needs WebGL 2. Try a recent Chrome, Firefox or Safari.');
  bar(0.03, 'Downloading downtown');
  const data = await load(new URLSearchParams(location.search).get('data') || 'nyudc');
  data.terrain.h = data.terrain.h.map(() => 0); // downtown DC is close to level, and the free elevation data reads rooftops as hills
  const slow = setTimeout(() => bar(0.6, 'Still building the city'), 12000);

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  // Sharpness. A phone's screen has two or three device pixels to every CSS pixel, and drawing fewer than that is what
  // makes a picture look soft. So: start at 2 (or the screen's own figure if it is lower), and then let the frame rate
  // decide. If frames come slowly the resolution steps down, and if there is time to spare it steps back up, to as
  // much as 2.5 on a phone. Desktops start at 1.5 or more, so edges stay clean on ordinary monitors too.
  const dprMax = coarse ? Math.min(devicePixelRatio, 2.5) : Math.min(Math.max(devicePixelRatio, 1.5), 2), dprMin = Math.min(dprMax, coarse ? 1.25 : 1.25);
  let dpr = coarse ? Math.min(devicePixelRatio, 2) : dprMax, slowFor = 0, fastFor = 0;
  renderer.setPixelRatio(dpr);
  const pace = ms => { // called once a real frame with how long it took; changes resolution only after a steady run either way
    if (ms > 26) { slowFor += ms; fastFor = 0; } else if (ms < 14) { fastFor += ms; slowFor = 0; } else { slowFor = Math.max(0, slowFor - ms); fastFor = Math.max(0, fastFor - ms); }
    if (slowFor > 1500 && coarse && shadows.on && !opts.shadowsSet) { shadows.on = opts.shadows = false; opts.shadowsAuto = 'off'; save(); $('m-shadows').checked = false; slowFor = 0; return; } // a phone that cannot keep up gives the sun's shadows back first, once and for good, and only then any sharpness
    const to = slowFor > 1500 ? Math.max(dprMin, dpr - 0.25) : fastFor > 6000 ? Math.min(dprMax, dpr + 0.25) : dpr;
    if (to !== dpr || slowFor > 1500 || fastFor > 6000) { slowFor = fastFor = 0; if (to !== dpr) { dpr = to; renderer.setPixelRatio(dpr); renderer.setSize(canvas.clientWidth || innerWidth || 1280, canvas.clientHeight || innerHeight || 800, false); } }
  };
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(56, 1, 0.12, 9000);
  camera.layers.enable(1);

  bar(0.45, 'Laying streets'); await tick();
  const field = makeHeightField(data.terrain), { heightAt } = field;
  const rings = data.buildings.map(b => ({ rings: b.rings.map(toPts) }));
  const ground = paintGround(data, field, renderer, (x, z) => rings.some(b => inside(b.rings, x, z)));

  bar(0.6, 'Raising buildings'); await tick();
  const buildings = buildBuildings(data, heightAt, new Set([NYU_ID]));
  const rec = id => buildings.records.find(r => r.id === id);
  const panes = [];
  const nyu = buildNYU(rec(NYU_ID), panes), dominos = rec(DOMINOS_ID) ? buildDominos(rec(DOMINOS_ID), panes, nyu.centre[0]) : null;
  const interior = buildInterior({ nyu, panes });
  interiorMaterial().uniforms.uO.value.set(nyu.centre[0], nyu.centre[1]); // the indoor surface shader lines its tiles and light pools up with the building
  scene.add(buildings.group, nyu.group, nyu.panes, interior.group, buildTerrain(field, ground.texture, ground.lampTexture, interior.hole));
  const people = createPeople({ interior, origin: nyu.centre });
  if (dominos) scene.add(dominos.group);

  bar(0.8, 'Trees, lamps and sky'); await tick();
  const trees = buildTrees(data, heightAt, buildings, ground), sky = buildSky();
  scene.add(trees.group, sky.mesh, buildLamps(ground.lamps));
  const shadows = createShadows(renderer, scene);
  shadows.on = opts.shadows;

  const shop = dominos?.shop || null, street = createStreet({ scene, nyu, shopFront: shop ? shop.zf : nyu.front[1] + 28 });
  if (shop) { // open the wall where the shop is, and put someone behind the counter
    buildings.material.uniforms.uCut.value.set(...shop.cut);
    const clerk = makePerson({ top: '#0b5fa5', legs: '#23252c', skin: '#c98f66', hair: '#3b2a1e', style: 'short', hood: false }); clerk.pack.visible = false;
    clerk.group.position.set(shop.staff[0], 0, shop.staff[1]); pose(clerk, { phase: 0, amp: 0, t: 0 }); dominos.group.add(clerk.group);
  }
  const landmarks = buildLandmarks({ data, field, heightAt }); scene.add(landmarks.group); // the generals in the circles, and the Mall to the south
  const islands = ['Thomas Circle', 'Logan Circle', 'Scott Circle'].map(n => landmarks.spots[n]).filter(Boolean); // nothing parks on a statue's island, and through traffic goes under it
  const cars = buildCars(data, (x, z) => rings.some(b => inside(b.rings, x, z)), [[nyu.front[0] - 3, nyu.front[1], nyu.front[0] + 3, nyu.front[1] + 12], ...islands.map(c => [c.x - 17, c.z - 17, c.x + 17, c.z + 17])], nyu.centre);
  scene.add(cars.mesh);
  const world = createWorld({ heightAt, buildings, blockers: [...street.blockers, ...cars.blockers, ...landmarks.blockers], interior, skipId: NYU_ID, shop, canopy: [nyu.front[0] - 1.9, nyu.front[1], nyu.front[0] + 1.9, nyu.front[1] + 1.1, 2.7, 2.8] });
  const player = createPlayer({ camera, dom: canvas, world, look: saved.look, keymap: () => opts.keys });
  const traffic = buildTraffic(data, nyu.centre); scene.add(traffic.group); traffic.tunnels = islands.map(c => [c.x, c.z, 15]);
  scene.add(player.rig);
  world.focus = player.pos;
  const audio = createAudio(); audio.on = opts.sound; audio.street = opts.street;
  const spawn = () => { player.go(nyu.front[0], nyu.front[1] + 5.5, 0.6); player.look(0, -0.02); player.state.yaw = 0; };
  spawn();
  player.state.mode = opts.camera;

  // ---- HUD
  let toastAt = 0, toastFor = 3200;
  const toast = text => { $('toast').textContent = text; $('toast').classList.add('on'); toastAt = performance.now(); toastFor = Math.max(3200, text.length * 55); }; // a long one (a painting's label) stays long enough to read
  const glass = createGlass({ scene, panes, player, audio, world, interior, onBreak: (g, n) => { $('stat-glass').textContent = n; $('stats').classList.add('on'); toast(n === 1 ? `First window down at ${g.place}.` : `${n} windows. The maintenance group will be aware of this, and Mr. Charles Anderson will fix you good 😆`); glassSeen(); } });

  world.crash = (pos, z0) => glass.crash(pos, z0); world.slot = (pos, want) => glass.slot(pos, want);
  // ---- things to do with E: the front door, the elevators, mattresses
  const doors = panes.filter(g => g.door && !g.inner), inner = panes.filter(g => g.inner), loose = new THREE.Group(), tmp = new THREE.Vector3();
  scene.add(loose);
  let dropFn = null, stashTold = false, held = null, stolen = 0, where = { inside: false, level: 0 }, busy = false;
  const atDoor = () => { const p = player.pos; return doors.some(g => !g.broken) && Math.abs(p.x - nyu.front[0]) < 1.6 && Math.abs(p.z - nyu.front[1]) < 2.0 && p.y < 1; };
  const nearMattress = () => {
    let best = null, bd = 1.8;
    for (const m of interior.mattresses) { if (m.held || !m.mesh.parent?.visible) continue; m.mesh.getWorldPosition(tmp); const dy = tmp.y - player.pos.y, d = Math.hypot(tmp.x - player.pos.x, tmp.z - player.pos.z) - dy * 0.25; if (d < bd && dy > -0.6 && dy < 2.8) { bd = d; best = m; } } // the top of a pile comes off first: height above your feet, not above the street
    return best;
  };
  const action = () => { // what E would do right now: [label, function]
    if (busy) return null;
    if (player.state.ride) return [`Get off the ${player.state.ride.kind || 'bike'}`, () => { street.dismount(player); audio.tick(300); }, false, 'Get off'];
    const bike = !held && !where.inside && street.nearBike(player.pos);
    if (bike && bike.kind === 'scooter') return ['Ride the scooter', () => { street.mount(bike, player); audio.tick(900); toast(document.body.classList.contains('touch') ? 'Push the stick to go, all the way to go faster. Use steps off.' : 'W to go, Shift to go faster, E steps off.'); }, false, 'Ride'];
    const metro = !held && life && life.use(player.pos, where); if (metro) return metro;
    if (bike) return ['Ride the bike', () => { street.mount(bike, player); audio.bell(); toast(document.body.classList.contains('touch') ? 'Push the stick to pedal, all the way to go faster. Hit rings the bell, Use gets off.' : 'W to pedal, Shift to go faster, F rings the bell, E gets off.'); }, false, 'Ride'];
    if (shop && world.inShop(player.pos) && Math.hypot(player.pos.x - shop.till[0], player.pos.z - shop.till[1]) < 1.7) return ['Order at the counter', () => order(), false, 'Order'];
    // someone you have walked straight up to comes before anything else that happens to be there: an elevator, a door to knock on, a notice board
    const face = where.inside && people.ahead(player.pos, player.fwd, where.level);
    if (face && !(face.asleep && held)) return face.asleep ? [`Wake ${face.name}`, () => talk(face), false, 'Wake'] : [`Talk to ${face.name}`, () => talk(face), false, 'Talk'];
    if (interior.atLift(player.pos)) return ['Take the elevator', openLift, false, 'Elevator'];
    const who = where.inside && people.near(player.pos, where.level), sp = !held && rooms ? rooms.near(player.pos, where) : null;
    const dWho = who ? Math.hypot(who.g.position.x + nyu.centre[0] - player.pos.x, who.g.position.z + nyu.centre[1] - player.pos.z) : 9;
    if (who && !who.asleep && !(sp && sp.d < dWho)) return [`Talk to ${who.name}`, () => talk(who), false, 'Talk'];
    if (sp) return [sp.spot.label(), () => rooms.run(sp.spot), false, sp.spot.verbNow()]; // something of the room's, nearer than anyone in it
    const machine = vend.near(player.pos);
    if (machine && !held) return [`Buy from the ${machine.title} machine`, () => useVend(machine), false, 'Buy'];
    if (atDoor()) return ['Tap your card', () => swipe(), false, 'Swipe'];
    const dropHere = dropFn = () => {
      const m = held, yaw = player.state.yaw, at = d => [player.pos.x - Math.sin(yaw) * d, player.pos.z - Math.cos(yaw) * d];
      let [x, z] = at(1.25);
      for (const d of [1.25, 0.95, 0.65, 0.35]) { [x, z] = at(d); if (!where.inside || !interior.solid(x, player.pos.y + 0.4, z, player.pos.y)) break; } // never into a wall or a wardrobe
      if (where.inside && !interior.isInside({ x, z })) { // putting it down would put it through the outside wall
        const open = panes.some(g => g.level === where.level && g.broken && x > g.x0 && x < g.x1 && Math.abs(g.z - z) < 1.5);
        [x, z] = at(open ? 2.9 : 0.45); // through a broken window it is a throw, and clears the balcony; against glass it stays in the room
      }
      const y = world.groundAt(x, z, player.pos.y + 0.3) + 0.11;
      const inside = interior.isInside({ x, z }), parent = inside ? interior.levels[interior.levelOf(y)].group : loose;
      parent.add(m.mesh); m.mesh.position.set(inside ? x - nyu.centre[0] : x, y, inside ? z - nyu.centre[1] : z); m.mesh.rotation.set(0, yaw, 0);
      const pile = parent.children.filter(o => o !== m.mesh && o.userData.mattress && Math.hypot(o.position.x - m.mesh.position.x, o.position.z - m.mesh.position.z) < 0.9 && Math.abs(o.position.y - y) < 5).map(o => o.position.y + 0.21); m.mesh.position.y = Math.max(y, ...pile); // it lands flat on whatever is already there
      const fall = player.pos.y + 1.9 - m.mesh.position.y; // out of a window: it falls, turning over, and hits the street
      if (fall > 2.5) { const y1 = m.mesh.position.y; tween(Math.sqrt(2 * fall / 9.81), t => { m.mesh.position.y = y1 + fall * (1 - t * t); m.mesh.rotation.x = (1 - t) * 4.2; }, false).then(() => { m.mesh.rotation.x = 0; audio.thud(); }); }
      m.held = false; held = null; player.state.carry = false; player.state.slow = 1; audio.thud();
    };
    if (held) { // by a bed it goes on the bed: square on it, the way the bed lies, on top of whatever is already there. Anywhere else, on the floor where you stand.
      const bed = where.inside && interior.bedNear(player.pos), n = bed ? (bed.m ? 1 : 0) + (bed.stack ? bed.stack.length : 0) : 0;
      return bed && n < 9 ? [n ? 'Put it on the bed' : 'Put it back on the bed', () => {
        const m = held, y = bed.y + n * 0.2; interior.levels[bed.level].group.add(m.mesh); m.mesh.position.set(bed.x, y + 0.3, bed.z); m.mesh.rotation.set(0, bed.ry, 0);
        if (n) { (bed.stack ||= []).push(m); m.on = bed; } else { bed.m = m; m.slot = bed; }
        m.held = false; held = null; player.state.carry = false; player.state.slow = 1;
        const there = () => m.slot === bed || m.on === bed; // (picked straight up again, it is on your head, and the settling is not its business any more)
        tween(0.16, t => { if (there()) m.mesh.position.y = y + 0.3 * (1 - t * t); }, false).then(() => { if (there()) m.mesh.position.y = y; audio.thud(); }); // it drops the last hand's width and settles
        if (bed.sleeper) { const p = bed.sleeper; people.wake(p); bark(p.name, any(['Mmf! Did you just put a mattress ON me?', 'I am IN this bed!', 'Why is it dark? Why is it heavy?']), p.voice); }
        toast(n === 0 ? 'Back on the bed. Nobody saw anything.' : n === 1 ? 'Two mattresses on one bed. Somebody is going to sleep very well.' : n < 5 ? `${n + 1} mattresses high. The princess would not feel the pea.` : `${n + 1} mattresses. You will need a ladder to get in.`);
      }, true, n ? 'Stack' : 'Put back'] : ['Put the mattress down', dropHere, false, 'Drop'];
    }
    const m = nearMattress();
    if (m) return ['Take the mattress', () => takeMattress(m), false, 'Take'];
    { const cj = !held && !where.inside && player.state.ground && !drop && !world.inShop(player.pos) && carjack ? carjack.near(player.pos) : -1; if (cj >= 0) return ['Steal the car', () => carjack.enter(cj), false, 'Steal']; } // any car at the kerb, when you are standing by it and there is nothing else to do there: it only does one thing
    const asleep = who && who.asleep ? who : null; if (asleep) return [`Wake ${asleep.name}`, () => talk(asleep), false, 'Wake']; // nothing else to do here but wake them
    return null;
  };
  const takeMattress = m => { // (m is reassigned below to the top of a pile)
    {
      if (busy || held || m.held) return false;
      if (m.slot && m.slot.stack && m.slot.stack.length) m = m.slot.stack[m.slot.stack.length - 1]; // off a pile on a bed it is always the top one that comes
      if (m.on) { const st = m.on.stack; st.splice(st.indexOf(m), 1); m.on = null; }
      player.rig.add(m.mesh); m.mesh.position.set(0, 2.06, 0.1); m.mesh.rotation.set(0, 0, 0); m.held = true; held = m; player.state.carry = true; player.state.slow = 0.8;
      if (m.slot) { const woke = people.bedTaken(m.slot); m.slot.m = null; m.slot = null; if (woke) bark(woke.p.name, woke.line, woke.p.voice); } // its frame is empty now, and so is whoever was asleep on it
      if (m.home) { const home = m.home; m.home = null; tween(1.4, () => {}).then(() => { interior.addSpare(8, ...home); if (!stashTold) { stashTold = true; toast('The pile on the 9th floor never gets smaller. Nobody knows why.'); } }); } // the 9th-floor stash refills itself: infinite mattresses
      if (!m.taken) { m.taken = true; stolen++; emit('mattress', stolen); $('stat-beds').textContent = stolen; $('stats').classList.add('on'); toast(stolen === 1 ? 'One mattress, liberated.' : `${stolen} mattresses. Someone is sleeping on the floor tonight.`); }
      audio.tick(300); return true;
    }
  };
  // ---- the front doors. They are glass, and they slide. From the street you walk up to the reader, hold your card
  // to it, it turns green, and they open; from inside they open as you come to them. They shut again behind you.
  // (Smash them and none of this applies: there is nothing left to slide.)
  const reader = [nyu.front[0] + 1.07, nyu.front[1] + 0.085], lightMat = new THREE.MeshBasicMaterial({ color: '#7dff9a' }), light = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.075, 0.012), lightMat);
  light.position.set(reader[0], 1.19, reader[1]); light.visible = false; scene.add(light);
  const idCard = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.004, 0.086), new THREE.MeshBasicMaterial({ color: '#f4f3ef' })); idCard.position.set(0, -0.06, -0.05);
  let doorK = 0, doorGo = 0, doorAway = 0; // how far open (0 to 1), which way they are moving (+1, −1, 0), how long you have been clear of them
  const doorMid = nyu.front[0], smashed = () => doors.some(g => g.broken && doorK <= 0.62); // (broken while shut, or broken part-way through sliding: either way there is nothing left to slide)
  const setDoors = k => { doorK = k; const e = ease(k); for (const g of doors) { const w = g.x1 - g.x0; g.mesh.position.x = (g.x0 + g.x1) / 2 + (g.x1 <= doorMid + 0.01 ? -1 : 1) * e * w * 0.97; g.slid = k > 0; g.broken = k > 0.62; g.mesh.visible = true; } }; // you can walk through once they are most of the way
  const doorsTick = dt => {
    if (smashed()) return; const p = player.pos, dz = p.z - nyu.front[1], dx = Math.abs(p.x - doorMid), close = dx < 1.5 && Math.abs(dz) < 1.4 && p.y < 1.2;
    if (doorGo === 0 && doorK === 0 && where.inside && p.y < 1.2 && dx < 1.7 && dz < 0 && dz > -2.6 && !busy) { doorGo = 1; audio.tick(980); } // coming to them from inside: the sensor sees you
    if (doorK === 1 && doorGo === 0) { doorAway = close || (dx < 2.2 && Math.abs(dz) < 3.2) || delivery?.atDoor() ? 0 : doorAway + dt; if (doorAway > 2.2) { doorGo = -1; audio.door(); } }
    if (doorGo < 0 && (close || delivery?.atDoor())) doorGo = 1; // never shut on anyone
    if (doorGo) { setDoors(Math.min(1, Math.max(0, doorK + doorGo * dt / 1.5))); if (doorK === 0 || doorK === 1) { doorGo = 0; doorAway = 0; } }
  };
  // the inner pair, three metres on: no card, they see you coming from either side and slide by themselves
  let inK = 0, inAway = 0;
  const setInner = k => { inK = k; const e = ease(k); for (const g of inner) { const w = g.x1 - g.x0; g.mesh.position.x = (g.x0 + g.x1) / 2 + (g.x1 <= doorMid + 0.03 ? -1 : 1) * e * w * 0.97; g.slid = k > 0; g.broken = k > 0.62; g.mesh.visible = true; } };
  const innerTick = dt => {
    if (inner.some(g => g.broken && inK <= 0.62)) return; const p = player.pos, by = where.inside && where.level === 0 && p.y < 1.4 && Math.abs(p.x - doorMid) < 2.3 && Math.abs(p.z - nyu.inner[1]) < 4.4 && !carjack?.mode; // (smashed, even part-way open, stays smashed; and they see you from far enough off to be open when you arrive at a run)
    if (by) { if (inK === 0) audio.tick(980); inAway = 0; } else inAway += dt;
    const to = by || (inK > 0 && inAway < 1.1) ? 1 : 0; if (inK !== to) setInner(Math.min(1, Math.max(0, inK + (to ? 1 : -1) * dt / 0.85)));
  };
  // for whoever else needs the outer pair (the courier): ask for them, and hear whether they are open yet
  const openDoor = () => { if (smashed()) return true; if (doorK === 0 && doorGo === 0) { doorGo = 1; audio.door(); } return doorK > 0.62; };
  const repair = () => { glass.reset(); doorGo = 0; doorAway = 0; setDoors(0); setInner(0); }; // every pane back, both pairs of doors shut
  async function swipe() {
    if (busy || doorGo || doorK > 0) return; hold();
    try {
      await walkTo([reader[0], reader[1] + 0.62]); player.state.yaw = 0;
      player.limbs.hand.add(idCard); await tween(0.42, t => { player.state.reach = t; });
      audio.tick(1560); light.visible = true; lightMat.color.set('#ffffff'); await tween(0.16, () => {}); lightMat.color.set('#7dff9a'); audio.tick(2080); await tween(0.3, () => {}); // the reader thinks about it, briefly
      doorGo = 1; audio.door(); await tween(0.34, t => { player.state.reach = 1 - t; });
    } finally { player.state.reach = 0; idCard.removeFromParent(); release(); tween(0.9, () => {}).then(() => { light.visible = false; }); }
    toast('Card accepted. Welcome back.');
  }
  // ---- small machinery shared by the elevator and the vending machines
  const tweens = [];
  // run fn(0..1) over `dur` seconds on the game's own clock; resolves when done
  const tween = (dur, fn, eased = true) => new Promise(res => tweens.push({ t: 0, dur, fn, eased, res }));
  const runTweens = dt => { for (let i = tweens.length - 1; i >= 0; i--) { const w = tweens[i]; w.t = Math.min(1, w.t + dt / w.dur); w.fn(w.eased ? ease(w.t) : w.t); if (w.t >= 1) { tweens.splice(i, 1); w.res(); } } };
  const walkTo = ([x, z]) => new Promise(done => { player.state.auto = { x, z, done }; });
  // show a dialog of choices; resolves with the chosen button's data-v, or null if it was dismissed
  const ask = dlg => new Promise(res => {
    document.exitPointerLock?.(); dlg.returnValue = ''; dlg.showModal();
    const opened = performance.now(); let handled = 0; // a panel that opens under a finger must not take that finger's own tap, or the click that trails it, as a choice or as a tap outside
    const pick = b => { audio.tick(700); dlg.close(b.dataset.v); };
    const up = e => { const b = e.pointerType !== 'mouse' && e.target.closest('button[data-v]'); if (b && performance.now() - opened > 250) { handled = performance.now(); pick(b); } }; // works with a thumb still on the stick (see tap.js)
    const click = e => { if (performance.now() - handled < 600) return; const b = e.target.closest('button[data-v]'); if (b) pick(b); else if (e.target === dlg && performance.now() - opened > 400) dlg.close(''); };
    dlg.addEventListener('click', click); dlg.addEventListener('pointerup', up);
    dlg.addEventListener('close', () => { dlg.removeEventListener('click', click); dlg.removeEventListener('pointerup', up); res(dlg.returnValue === '' ? null : dlg.returnValue); }, { once: true });
  });
  const hold = () => { busy = true; player.state.active = false; document.body.classList.add('busy'); }, release = () => { busy = false; player.state.active = true; document.body.classList.remove('busy'); lock(); };

  // ---- the elevator: doors open, you walk in, they close, you choose a floor from inside, ride, and walk out
  const lift = $('lift'), rideChip = $('ride');
  let car = null, carMix = 0; // the car being ridden, and how far the camera has moved to the in-car view
  $('lift-list').innerHTML = FLOOR_LIST.map(f => `<button data-v="${f.i}"><b>${f.label}</b><span>${f.about}</span></button>`).join('');
  async function useLift(choice) {
    if (busy) return;
    hold(); player.state.noclip = true;
    const e = interior.carNear(player.pos), spots = interior.carSpots(e); let lvl = where.level;
    const doors = async (open) => { audio.door(); await tween(0.75, t => interior.setDoor(lvl, e, open ? t : 1 - t)); };
    await walkTo(spots.front);
    await doors(true);
    await walkTo(spots.inside);
    car = { e, cam: spots.cam }; player.state.yaw = Math.PI / 2; player.look(Math.PI / 2, -0.04); // turn to face the doors
    await doors(false);
    [...lift.querySelectorAll('button[data-v]')].forEach(b => b.setAttribute('aria-current', +b.dataset.v === lvl));
    $('l-now').textContent = label(lvl);
    const v = choice ?? await ask(lift), to = v === null ? lvl : +v;
    if (to !== lvl) {
      const from = lvl, dur = Math.min(3.4, 0.9 + Math.abs(to - from) * 0.32);
      lock(); audio.hum(dur); rideChip.classList.add('on');
      player.pos.y = interior.Y(to); player.state.vy = 0; lvl = to; // the doors are shut, so the swap is unseen
      await tween(dur, t => { const at = Math.round(from + (to - from) * t); rideChip.textContent = `${to > from ? '▲' : '▼'}  ${label(at)}`; });
      rideChip.textContent = label(to); audio.ding();
      await tween(0.35, () => {});
    }
    await doors(true);
    rideChip.classList.remove('on');
    car = null;
    await walkTo(spots.front.map((c, k) => (k ? c : c - 0.35)));
    await doors(false);
    player.state.noclip = false; release();
    if (to !== where.level || v !== null) toast(to === 8 ? 'Floor 9. You are not supposed to be here.' : `Floor ${label(to)} · ${FLOOR_LIST.find(f => f.i === to).about}`);
  }
  const openLift = () => useLift();
  // ---- the Mattress Drop. Nobody dies in this building. Leave by a window and time slows, you tumble, and you are
  // judged. Land on a mattress (carry one, or throw one down first) and you bounce; land on L Street and you lie
  // there a while, then limp. Either way three judges hold up their cards.
  let drop = null, cardNo = 0, sinceInside = 99;
  const card = $('score'), SAY_GOOD = ['Stuck it. The mattress did all the work.', 'A clean dismount. Housing would like its mattress back.', 'Textbook. Do not put this on your résumé.', 'The mattress tradition finally makes sense.'], SAY_BAD = ['Technically a dismount.', 'The pavement wins on points.', 'Brave. Wrong, but brave.', 'Next time, send a mattress down first.', 'L Street is undefeated.'];
  const pileUnder = () => (held ? 1 : 0) + loose.children.filter(m => m.userData.mattress && Math.hypot(m.position.x - player.pos.x, m.position.z - player.pos.z) < 1.25 && m.position.y < player.pos.y + 0.6).length, onMattress = () => pileUnder() > 0;
  // a pile on the street is something to stand on if you come down onto it, and something in the way if you walk into it
  // Mattresses lying flat, wherever they are (dropped by you, or in the piles on the 9th floor), are things: you can step
  // up onto one, climb a stack that has steps, jump onto a pile, and you cannot walk through the side of one.
  const flats = []; let flatsAt = -1, frameNo = 0;
  const flatList = () => { if (flatsAt === frameNo) return flats; flatsAt = frameNo; flats.length = 0;
    for (const m of loose.children) if (m.userData.mattress) flats.push([m.position.x, m.position.y, m.position.z, m.rotation.y]);
    for (const r of interior.mattresses) { const m = r.mesh; if (r.held || r.slot || r.on || m.parent === loose || Math.abs(m.rotation.x) > 0.2 || !m.parent || Math.abs(m.parent.position.y + m.position.y - player.pos.y) > 6) continue; flats.push([m.position.x + nyu.centre[0], m.position.y, m.position.z + nyu.centre[1], m.rotation.y]); }
    return flats; };
  const inFlat = (f, x, z, pad) => { const c = Math.cos(f[3]), s = Math.sin(f[3]), dx = x - f[0], dz = z - f[2], lx = dx * c - dz * s, lz = dx * s + dz * c; return Math.abs(lx) < 0.475 + pad && Math.abs(lz) < 1.0 + pad ? [lx, lz, c, s] : null; };
  const roomOn = (f, x, z) => f[1] + 0.1 + 1.86 <= interior.ceilingAt(x, z, f[1] - 0.3); // is there headroom to stand on this one (the top of a tall pile is too near the ceiling: that one is a wall, not a floor)
  world.pile = (x, z, y) => { let top = -1e9; for (const f of flatList()) if (f[1] + 0.1 <= y + 0.55 && f[1] + 0.1 > top && inFlat(f, x, z, 0) && roomOn(f, x, z)) top = f[1] + 0.1; return top; };
  world.soft = (pos, R) => { for (let pass = 0; pass < 2; pass++) for (const f of flatList()) { if (f[1] - 0.1 >= pos.y + 1.7 || f[1] + 0.1 <= pos.y + 0.02) continue; const h = inFlat(f, pos.x, pos.z, R * 0.8); if (!h || (f[1] + 0.1 <= pos.y + 0.5 && roomOn(f, pos.x, pos.z))) continue; // (one you can step onto, or one over your head, is not in your way)
    const [lx, lz, c, s] = h, px = 0.475 + R * 0.8 - Math.abs(lx), pz = 1.0 + R * 0.8 - Math.abs(lz); let ox2 = 0, oz2 = 0; if (px < pz) ox2 = Math.sign(lx || 1) * px; else oz2 = Math.sign(lz || 1) * pz; pos.x += ox2 * c + oz2 * s; pos.z += -ox2 * s + oz2 * c; } };
  const dropTick = dt => { // called every frame, before anything moves
    const st = player.state;
    sinceInside = where.inside ? 0 : sinceInside + dt;
    // a Drop is a fall out of the building (you were inside a moment ago), or a fall from really high. A jump off the entrance canopy is neither, energy drink or no.
    const ground = world.groundAt(player.pos.x, player.pos.z, player.pos.y), top = player.pos.y + st.vy * st.vy / 19.62;
    if (!drop && !st.ground && st.vy < -4.5 && !where.inside && !busy && !st.ride && player.pos.y - ground > 3.5 && (sinceInside < 3 || top - ground > 6)) { drop = { top, t: 0, spin: 0, bounced: false }; card.classList.remove('on'); } // (the last fall's card is not left up over this one)
    if (drop && !drop.done && !drop.chute) { drop.t += dt; drop.spin += dt * 6.2; st.tumble = drop.spin; }
    if (drop && !drop.done && !drop.chute && drop.top - streetY() > CHUTE_FROM && drop.t > 0.4 && st.vy < 0 && player.pos.y - ground > 4.5) openChute();
  };
  // ---- the parachute. Leave from the fourth floor or higher and, a moment into the tumble, a bedsheet off the ninth-floor
  // pile opens over you in your own colours. Under it you sink slowly, steer with the stick, and can spin for the judges
  // (Jump). You land on your feet wherever you put yourself: the street, a roof, the balcony, or best of all a mattress.
  const CHUTE_FROM = 11.2, SINK = 3.3; let street0 = null;
  { const boom0 = world.boom; world.boom = () => (drop && drop.chute && !drop.done ? 4.6 + 4.4 * ease(drop.chute.k) : boom0()); } // under the canopy the camera backs off, so the whole of it is in the picture
  const streetY = () => (street0 ??= world.groundAt(nyu.front[0], nyu.front[1] + 5.5, 0.6));
  const SAY_CHUTE = ['Housing would like its bedsheet back.', 'A fitted sheet and eight shoelaces. Certified by nobody.', 'Soft as syllabus week.', 'The RLA on 5 saw everything and has chosen peace.', 'Textbook. The textbook is about laundry.'], SAY_BULL = ['Bedsheet AND mattress. You have reinvented the bed.', 'Dead centre of the mattress. The judges are standing.'], SAY_ROOF = ['You have landed on a roof. Getting down is a separate event.', 'Off course, on purpose, with style.'];
  function openChute() {
    const st = player.state, c = makeCanopy(opts.look.top, opts.look.top.toLowerCase() === '#f1eee6' ? '#57068c' : '#f1eee6');
    scene.add(c.group); c.group.position.copy(player.pos); c.set(0);
    drop.chute = { c, k: 0, tricks: 0, turn: 0, lx: 0, lz: 0, settle: Math.round(drop.spin / (Math.PI * 2)) * Math.PI * 2, t: 0 };
    st.glide = SINK; audio.fwump(); body.classList.add('gliding');
    toast(coarse || body.classList.contains('touch') ? 'Bedsheet open. Steer with your left thumb · Jump to spin' : `Bedsheet open. Steer with the move keys · ${keyName(opts.keys.jump)} to spin`);
    const p0 = st.camPitch; if (p0 > -0.34) tween(0.9, t => { st.camPitch = p0 + (-0.34 - p0) * t; }); // the view tips down a little, to see where you are going to land
  }
  function chuteTick(dt) { // every frame after the player has moved, so the cloth never trails a frame behind
    const d = drop, ch = d && d.chute; if (!ch) return; const st = player.state;
    if (d.done) return;
    ch.t += dt; ch.k = Math.min(1, ch.k + dt / 0.6); st.lift = 1.5 * ease(ch.k);
    d.spin += (ch.settle - d.spin) * Math.min(1, dt * 7); st.tumble = Math.abs(d.spin - ch.settle) < 0.01 ? 0 : d.spin - ch.settle; // the tumble comes upright as the lines go tight
    if (st.buffer > 0) { st.buffer = 0; if (ch.turn <= 0) { ch.turn = 1; ch.tricks++; audio.tick(740 + ch.tricks * 60); } } // Jump, under a canopy, is a spin
    if (ch.turn > 0) { ch.turn = Math.max(0, ch.turn - dt / 0.7); st.twirl = ease(1 - ch.turn) * Math.PI * 2; if (!ch.turn) st.twirl = 0; }
    const c0 = Math.cos(st.yaw), s0 = Math.sin(st.yaw), vf = -player.vel.x * s0 - player.vel.z * c0, vs = player.vel.x * c0 - player.vel.z * s0, e = Math.min(1, dt * 3);
    ch.lx += (-vf * 0.035 + Math.sin(ch.t * 1.7) * 0.035 - ch.lx) * e; ch.lz += (-vs * 0.05 + Math.sin(ch.t * 1.3 + 1) * 0.03 - ch.lz) * e; // it leans into the way you are going, and rocks a little on its own
    ch.c.group.position.copy(player.pos); ch.c.group.rotation.y = st.yaw; ch.c.set(ch.k, ch.lx, ch.lz, ch.t);
    if (st.ground) chuteLand();
  }
  async function chuteLand() {
    const st = player.state, d = drop, ch = d.chute, n = pileUnder(), roof = player.pos.y - streetY() > 2.2;
    d.done = true; st.glide = 0; st.tumble = 0; st.twirl = 0; st.impact = 0; st.dip = 0.75; body.classList.remove('gliding'); tween(0.8, t => { st.lift = 1.5 * (1 - t); }); if (n) audio.boing(); else audio.thud();
    const yaw = st.yaw; tween(1.5, t => ch.c.collapse(t, -Math.sin(yaw), -Math.cos(yaw)), false).then(() => ch.c.dispose()); // the cloth goes on ahead of you, settles, and is gone
    const height = Math.max(0, d.top - player.pos.y), floor = label(interior.levelOf(d.top)), spins = d.settle / (Math.PI * 2);
    const H = Math.min(10, 2 + height / 3.4), S = Math.min(10, 3.5 + Math.abs(ch.settle / (Math.PI * 2)) * 1.1 + ch.tricks * 1.3 + (held ? 1.5 : 0)), L = n ? 10 : roof ? 9.3 + Math.random() * 0.4 : 8.1 + Math.random() * 0.9, total = H + S + L;
    opts.best = Math.max(opts.best || 0, total); save();
    $('sc-sub').textContent = `${floor}${/^\d/.test(floor) ? ordinal(+floor) : ''} floor · ${height.toFixed(1)} m · by bedsheet${ch.tricks ? ` · ${ch.tricks} spin${ch.tricks > 1 ? 's' : ''}` : ''}${n ? ' · on a mattress' : ''}`;
    [['sc-h', H], ['sc-s', S], ['sc-l', L]].forEach(([id, v]) => { $(id).textContent = v.toFixed(1); });
    $('sc-total').textContent = total.toFixed(1); $('sc-best').textContent = `Personal best ${opts.best.toFixed(1)}`; $('sc-say').textContent = any(n ? SAY_BULL : roof ? SAY_ROOF : SAY_CHUTE);
    card.classList.remove('on'); void card.offsetWidth; card.classList.add('on'); audio.ding();
    const mine = ++cardNo; drop = null; await tween(6, () => {}); if (mine === cardNo && !drop) card.classList.remove('on');
  }
  async function dropLand(v) {
    const st = player.state, d = drop;
    const n = pileUnder(); if (n && !d.bounced) { d.bounced = true; d.n = n; st.vy = Math.min(11, v * Math.min(0.78, 0.4 + n * 0.045)); st.ground = false; audio.boing(); return; } // up you go again, higher off a bigger pile
    d.done = true; st.tumble = 0;
    const height = Math.max(0, d.top - player.pos.y), floor = label(interior.levelOf(d.top)), spins = d.spin / (Math.PI * 2);
    const H = Math.min(10, 2 + height / 3.4), S = Math.min(10, 3.5 + spins * 1.1 + (held ? 1.5 : 0)), L = d.bounced ? Math.min(10, 7.6 + d.n * 0.3 + Math.random() * 0.4) : 1 + Math.random() * 1.8, total = H + S + L;
    opts.best = Math.max(opts.best || 0, total); save();
    if (!d.bounced) { // the pavement: down, a moment to think about it, up again with a limp
      hold(); audio.thud(); await tween(0.18, t => { st.lying = t; }); await tween(1.5, () => {}); await tween(0.7, t => { st.lying = 1 - t; }); st.lying = 0; release();
      st.slow = 0.55; tween(7, () => {}).then(() => { if (!held) st.slow = 1; });
    } else audio.thud();
    $('sc-sub').textContent = `${floor}${/^\d/.test(floor) ? ordinal(+floor) : ''} floor · ${height.toFixed(1)} m · ${spins.toFixed(1)} spins${d.bounced ? ` · ${d.n} mattress${d.n > 1 ? 'es' : ''}` : ''}`;
    [['sc-h', H], ['sc-s', S], ['sc-l', L]].forEach(([id, n]) => { $(id).textContent = n.toFixed(1); });
    $('sc-total').textContent = total.toFixed(1); $('sc-best').textContent = `Personal best ${opts.best.toFixed(1)}`; $('sc-say').textContent = (d.bounced ? SAY_GOOD : SAY_BAD)[Math.floor(Math.random() * (d.bounced ? SAY_GOOD : SAY_BAD).length)];
    card.classList.remove('on'); void card.offsetWidth; card.classList.add('on'); audio.ding();
    const mine = ++cardNo; drop = null; await tween(7, () => {}); if (mine === cardNo && !drop) card.classList.remove('on'); // a later drop's card is not this one's to take away
  }
  const endDrop = () => { if (drop && drop.chute && !drop.done) drop.chute.c.dispose(); drop = null; cardNo++; player.state.tumble = player.state.lying = 0; player.state.glide = 0; player.state.twirl = 0; player.state.lift = 0; document.body.classList.remove('gliding'); card.classList.remove('on'); }; // leaving mid-fall: no landing will come to finish it
  const ordinal = n => (n === 1 ? 'st' : n === 2 ? 'nd' : n === 3 ? 'rd' : 'th');

  const vend = createVending({ group: interior.levels[0].group, floorY: interior.Y(0), frontZ: interior.vendZ, origin: nyu.centre, player, audio, toast, tween, ask });
  const useVend = async m => { hold(); await vend.open(m); release(); };
  // ---- talking. The player picks their own line; people.js decides what comes back.
  // On screen it works the way it does in the big open-world games: no dialogue box. The frame narrows to a
  // letterbox, what is said appears as subtitles, and your choices are a short stack of one-word prompts at the
  // lower right, each standing for a whole line that you see before you commit to it.
  const subWho = $('sub-who'), subLine = $('sub-line'), sayEl = $('say'), optsEl = $('opts');
  let pickLine = null, moveLine = null, skipLine = false, talking = false, talkMix = 0, optsAt = 0;
  // the subtitle sits just above however many rows of choices there are (or are about to be): two to a row on a phone held sideways
  let rowsN = 4; const setRows = n => { rowsN = n; document.body.style.setProperty('--rows', matchMedia('(orientation: landscape)').matches ? Math.ceil(n / 2) : n); };
  addEventListener('resize', () => setRows(rowsN));
  const esc = t => t.replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
  // one spoken line: the words arrive in a quick run, with the murmur of a voice under them; a key or click finishes it
  const say = async (who, text, voice, hold = 0) => {
    const words = text.split(' '), dur = Math.max(0.3, words.length * 0.062);
    skipLine = false; subWho.textContent = who; subWho.classList.toggle('you', !voice);
    subLine.innerHTML = words.map((w, k) => `<span style="animation-delay:${(k * 0.062).toFixed(3)}s">${esc(w)}</span>`).join(' ');
    $('sub').classList.remove('now'); let spoken = -1;
    await tween(dur + 0.25, t => { if (skipLine) { $('sub').classList.add('now'); return; } const k = Math.floor(t * (dur + 0.25) / 0.062 / 2); if (voice && k > spoken && k * 2 < words.length) { spoken = k; audio.blip(voice); } }, false);
    if (hold && !skipLine) await tween(hold, () => {});
  };
  const choose = opts => new Promise(res => {
    let hi = -1;
    optsEl.innerHTML = opts.map((o, k) => `<button data-k="${k}"${o.topic === 'bye' ? ' class="leave"' : ''}><i>${k + 1}</i><span>${esc(o.label || LABEL[o.topic])}</span></button>`).join('');
    optsEl.classList.add('on'); optsAt = performance.now(); setRows(opts.length);
    const mark = k => { hi = k; [...optsEl.children].forEach((b, j) => b.classList.toggle('hi', j === k)); const text = k < 0 ? '' : opts[k].text; sayEl.textContent = text ? `“${text}”` : ''; sayEl.classList.toggle('on', !!text); }; // (a choice that is a thing to do, not a line to say, has no words to preview)
    moveLine = d => { mark(hi < 0 ? (d > 0 ? 0 : opts.length - 1) : (hi + d + opts.length) % opts.length); audio.tick(480); };
    pickLine = k => { if (k === 'hi') k = hi; if (!opts[k]) return; pickLine = moveLine = null; optsEl.classList.remove('on'); sayEl.classList.remove('on'); audio.tick(660); res(opts[k]); };
    optsEl.onpointerover = e => { const b = e.target.closest('button[data-k]'); if (b && +b.dataset.k !== hi) mark(+b.dataset.k); };
    optsEl.onpointerleave = () => mark(-1);
  });
  tap(optsEl, (e, b, touch) => { if (touch && performance.now() - optsAt < 350) return; pickLine?.(+b.dataset.k); }, e => e.target.closest('button[data-k]')); // a thumb that was mashing Hit a moment ago does not get to say a line it has not read
  addEventListener('pointerdown', e => { if (talking && !e.target.closest('#opts')) skipLine = true; });
  addEventListener('keydown', e => {
    if (!talking) return;
    if (e.code.startsWith('Digit')) pickLine?.(+e.code.slice(5) - 1);
    else if (e.code === 'ArrowDown' || e.code === 'KeyS') moveLine?.(1); else if (e.code === 'ArrowUp' || e.code === 'KeyW') moveLine?.(-1);
    else if (e.code === 'Enter' || e.code === 'KeyE') pickLine?.('hi');
    else if (e.code === 'Escape' || e.code === 'Tab') { e.preventDefault(); if (!stagedNow) pickLine?.(optsEl.children.length - 1); } // in a conversation the last line is goodbye; in a professor's question it is just the worst answer
    else if (e.code === 'Space') { e.preventDefault(); if (pickLine) pickLine('hi'); else skipLine = true; }
  });
  const ctx = () => { const h = clock.hour; return { day: h < 12 ? 'morning' : h < 18 ? 'afternoon' : 'evening', time: $('clock').textContent, windows: glass.count, carrying: !!held, night: h >= 22 || h < 6, room: where.inside ? interior.roomAt(player.pos) : '' }; };
  // a bark: one line from someone, as a subtitle, while the game goes on. Not a conversation.
  let barkNo = 0;
  const bark = (who, text, voice = 0) => {
    if (talking) return; const no = ++barkNo;
    subWho.textContent = who; subWho.classList.remove('you'); sayEl.classList.remove('on'); $('sub').classList.remove('now');
    subLine.innerHTML = text.split(' ').map((w, k) => `<span style="animation-delay:${(k * 0.045).toFixed(3)}s">${esc(w)}</span>`).join(' ');
    body.classList.add('bark'); if (voice) for (let k = 0; k < 3; k++) tween(0.02 + k * 0.09, () => {}).then(() => audio.blip(voice));
    tween(2.6, () => {}).then(() => { if (no === barkNo) body.classList.remove('bark'); });
  };
  const endBark = () => { barkNo++; body.classList.remove('bark'); };
  // a staged moment that is not a whole conversation (a professor's question, choosing what to write on a board): the
  // same letterbox and choices, around whatever `fn` does. p: who you are facing, if anyone. rows: how many choices to leave room for.
  let stagedNow = false;
  const staged = async (p, fn, rows = 4) => {
    if (busy) return null;
    stagedNow = true; endBark(); setRows(rows); hold(); document.exitPointerLock?.(); talking = true;
    if (p) { talkWho = p; talkSpot = null; p.talking = true; people.face(p, player.pos); const aim = Math.atan2(-(p.g.position.x + nyu.centre[0] - player.pos.x), -(p.g.position.z + nyu.centre[1] - player.pos.z)), from = player.state.camYaw, view = aim + 0.42, pitch0 = player.state.camPitch;
      player.state.yaw = aim; tween(0.7, t => { player.state.camYaw = from + Math.atan2(Math.sin(view - from), Math.cos(view - from)) * t; player.state.camPitch = pitch0 + (-0.16 - pitch0) * t; }); }
    body.classList.add('talking'); subLine.textContent = ''; subWho.textContent = ''; await tween(0.45, () => {});
    try { return await fn(); } finally { stagedNow = false; body.classList.remove('talking'); optsEl.classList.remove('on'); if (p) p.talking = false; talking = false; release(); }
  };
  async function talk(p, script) { // script: for tests, the option numbers to pick
    if (busy) return;
    endBark(); setRows(4); people.wake(p); emit('talk', p);
    hold(); document.exitPointerLock?.(); p.talking = true; talking = true; talkWho = p; talkSpot = null; people.face(p, player.pos);
    const aim = Math.atan2(-(p.g.position.x + nyu.centre[0] - player.pos.x), -(p.g.position.z + nyu.centre[1] - player.pos.z)), from = player.state.camYaw;
    const view = aim + 0.42, pitch0 = player.state.camPitch; // over the shoulder, a little from above, so both of you are in frame
    player.state.yaw = aim; tween(0.7, t => { player.state.camYaw = from + Math.atan2(Math.sin(view - from), Math.cos(view - from)) * t; player.state.camPitch = pitch0 + (-0.2 - pitch0) * t; });
    body.classList.add('talking'); subLine.textContent = ''; subWho.textContent = '';
    await tween(0.45, () => {});
    const used = new Set(), heard = []; let game = false;
    let line = people.greeting(p, ctx());
    for (let turn = 0; ; turn++) {
      heard.push(line); await say(p.name, line, p.voice);
      const opts = turn >= 4 ? people.options(p, ctx(), used).slice(-1) : people.options(p, ctx(), used);
      const o = script ? opts[Math.min(script[turn] ?? opts.length - 1, opts.length - 1)] : await choose(opts);
      used.add(o.topic);
      await say('You', o.text, 0, Math.min(1.5, 0.45 + o.text.length * 0.014));
      if (o.topic === 'bye') { line = people.reply(p, 'bye', { ...ctx(), said: o.text }); heard.push(line); await say(p.name, line, p.voice, 1.0); break; }
      if (o.topic === 'pingpong') { line = people.reply(p, 'pingpong', ctx()); heard.push(line); await say(p.name, line, p.voice, 0.8); game = !(p.grudge > 0); break; } // a yes ends the talking and starts the game
      line = people.reply(p, o.topic, ctx()) + (turn === 3 ? ' ' + people.reply(p, 'done', ctx()) : '');
    }
    body.classList.remove('talking'); optsEl.classList.remove('on'); p.talking = false; talking = false; release();
    if (game) rooms.match(p);
    return heard;
  }
  // ---- trouble. A hit that someone saw brings the nearest person who can do something about it over for a word:
  // apologise, lie, blame your roommate, or run. Write-ups add up (heat.js); at three you are walked out.
  let stars = 0;
  const heat = createHeat({ onChange: n => { $('stat-heat').textContent = '★'.repeat(n) + '☆'.repeat(3 - n); const more = n > stars; stars = n; if (more) emit('heat', n); if (n) { $('stat-heat-wrap').hidden = false; $('stats').classList.add('on'); } } });
  let confronting = false, confronts = 0, escorting = false;
  function hitSeen(p) {
    if (heat.muted || escorting) return;
    const w = people.witnesses(p, player.pos, where.level);
    if (p.role === 'guard') heat.add(3); else if (p.role === 'prof' && w.any) heat.add(2); // the guard is his own witness
    if (heat.n >= 3) return; // that was the third: no word, just the door (frame() sees to it)
    if (w.any || w.authority) confront(w.authority || p, 'hit');
  }
  function glassSeen() { // a window, with someone in charge watching
    if (heat.muted || escorting || !where.inside) return;
    const a = people.witnesses(null, player.pos, where.level).authority; if (!a) return;
    heat.add(1); bark(a.name, people.say(a, 'sawGlass', ctx()), a.voice);
  }
  async function confront(a, reason = 'hit', script) { // script: for tests, the option number to pick
    if (confronting || escorting || busy) return null;
    confronting = true; confronts++;
    bark(a.name, people.say(a, 'hey', ctx()), a.voice);
    await people.approach(a, player.pos);
    if (menu.open) await new Promise(res => menu.addEventListener('close', res, { once: true })); // they wait for you to come out of Settings
    if (!where.inside || where.level !== a.level || busy || mode !== 'play') { if (!a.grudge) a.ran = true; a.grudge = Math.max(a.grudge || 0, 1); confronting = false; return 'lost'; } // you were gone before they got there
    hold(); endBark(); setRows(a.blamed ? 3 : 4); document.exitPointerLock?.(); a.talking = true; talking = true; people.face(a, player.pos);
    const aim = Math.atan2(-(a.g.position.x + nyu.centre[0] - player.pos.x), -(a.g.position.z + nyu.centre[1] - player.pos.z)), from = player.state.camYaw, view = aim + 0.42, pitch0 = player.state.camPitch;
    player.state.yaw = aim; tween(0.7, t => { player.state.camYaw = from + Math.atan2(Math.sin(view - from), Math.cos(view - from)) * t; player.state.camPitch = pitch0 + (-0.2 - pitch0) * t; });
    body.classList.add('talking'); subLine.textContent = ''; subWho.textContent = '';
    await tween(0.45, () => {});
    await say(a.name, people.say(a, 'confront', ctx()), a.voice);
    const opts = [{ v: 'sorry', label: 'Apologise', text: any(["I'm sorry. It won't happen again.", 'You are right. I am sorry.', 'That was on me. Sorry.']) }, { v: 'lie', label: 'Lie', text: any(['It was like that when I got here.', 'Me? I just walked in.', 'I think you have the wrong person.']) },
      ...(a.blamed ? [] : [{ v: 'blame', label: 'Blame your roommate', text: any(['That was my roommate. We look alike.', 'Honestly? My roommate dared me. This is on them.']) }]), { v: 'run', topic: 'bye', label: 'Run', text: any(['Gotta go!', 'Is that the elevator? Bye!', 'Look, a mattress!']) }];
    const o = script ? opts[Math.min(script[0] ?? opts.length - 1, opts.length - 1)] : await choose(opts);
    await say('You', o.text, 0, 0.5);
    let out = o.v; const reply = async topic => { await say(a.name, people.say(a, topic, ctx()), a.voice, 1.0); };
    if (o.v === 'sorry') { heat.add(1); await reply('cSorry'); }
    else if (o.v === 'lie') { if (Math.random() < 0.5) { out = 'believed'; await reply('believed'); } else { out = 'caught-lying'; heat.add(2); await reply('caughtLying'); } }
    else if (o.v === 'blame') { out = 'blamed'; a.blamed = true; await reply('blamed'); }
    body.classList.remove('talking'); optsEl.classList.remove('on'); a.talking = false; talking = false; release();
    if (o.v === 'run') {
      bark(a.name, people.say(a, 'hey', ctx()), a.voice);
      if (await people.chase(a, player.pos) === 'caught') { out = 'caught'; heat.add(2); bark(a.name, people.say(a, 'caught', ctx()), a.voice); }
      else { out = 'lost'; if (!a.grudge) a.ran = true; a.grudge = Math.max(a.grudge || 0, 1); toast('You lost them. They will remember.'); }
    }
    confronting = false;
    return out;
  }
  async function escort() { // three write-ups: the lights go down, and you are on L Street with the doors shut behind you
    if (escorting) return; escorting = true;
    hold(); endBark(); body.classList.add('ko'); player.state.auto = null; player.state.noclip = false;
    if (held) { loose.add(held.mesh); held.mesh.position.set(player.pos.x, player.pos.y + 0.11, player.pos.z); held.mesh.rotation.set(0, 0, 0); held.held = false; held = null; player.state.carry = false; player.state.slow = 1; } // what you were carrying stays where you stood
    await tween(1.4, () => {});
    endDrop(); spawn(); doorGo = 0; setDoors(0); for (const g of doors) { g.broken = false; g.slid = false; g.mesh.visible = true; } setInner(0);
    heat.reset(); opts.escorts = (opts.escorts || 0) + 1; save(); emit('escorted');
    await tween(0.5, () => {}); body.classList.remove('ko'); release(); escorting = false;
    toast(`Escorted out. That makes ${opts.escorts}.`);
  }
  // ordering at the Domino's counter, staged exactly like any other conversation
  const MENU = [['Pepperoni', 'Can I get a pepperoni pizza, please?', 'pepperoni pizza', 7.99, '#c8102e'], ['Cheese', 'One cheese pizza, please.', 'cheese pizza', 6.99, '#e8c45a'], ['Wings', 'Could I get an order of wings?', 'wings', 8.99, '#b5651d'], ['Bread twists', 'Just the bread twists, thanks.', 'bread twists', 5.99, '#d9b98a']];
  const any = a => a[Math.floor(Math.random() * a.length)];
  let banLeft = 0; // seconds of play until the Domino's will serve you again (one game hour is 50 of them)
  async function order(script) {
    if (busy) return;
    if (banLeft > 0) { bark("Domino's", 'Still banned. I have a clock.', 205); return; }
    endBark(); setRows(MENU.length + 1);
    hold(); document.exitPointerLock?.(); talking = true;
    const from = player.state.camYaw, pitch0 = player.state.camPitch, view = Math.PI + 0.4; player.state.yaw = Math.PI; // face the counter (south)
    tween(0.7, t => { player.state.camYaw = from + Math.atan2(Math.sin(view - from), Math.cos(view - from)) * t; player.state.camPitch = pitch0 + (-0.18 - pitch0) * t; });
    body.classList.add('talking'); subLine.textContent = ''; subWho.textContent = ''; await tween(0.45, () => {});
    const who = "Domino's", heard = [];
    const line = async (text, wait = 0) => { heard.push(text); await say(who, text, 205, wait); };
    await line(any(["Welcome to Domino's. What can I get you?", 'Hey! NYU, right? What are we having?', "Hi there. What'll it be tonight?", 'Back again? I respect it. What do you want?']));
    const opts = [...MENU.map(m => ({ label: m[0], text: m[1], item: m })), { topic: 'bye', label: 'Never mind', text: any(['Actually, never mind. Sorry!', 'I just remembered I have no money. Bye!']) }];
    const o = script != null ? opts[script] : await choose(opts);
    await say('You', o.text, 0, Math.min(1.4, 0.45 + o.text.length * 0.014));
    if (o.item) {
      const [, , name, price, col] = o.item;
      await line(any([`One ${name}, coming right up. That's $${price}.`, `${name[0].toUpperCase() + name.slice(1)}. Good choice. $${price}, and give me a minute.`, `$${price} for the ${name}. It's going in the oven now.`]), 0.5);
      subWho.textContent = ''; subLine.textContent = '· · ·'; audio.hum(1.8); await tween(1.9, () => {});
      audio.ding(); await line(any(["Order up. Careful, it's hot.", 'Here you go. See you tomorrow, probably.', 'All yours. Tell your roommates we said hi.']), 1.1);
      vend.give({ name, col, shape: 'slice', fx: 'pizza' }); emit('pizza');
    } else await line(any(['No problem. We are open late.', 'Sure. You know where to find us.']), 0.9);
    body.classList.remove('talking'); optsEl.classList.remove('on'); talking = false; release();
    if (o.item) toast(`You have ${o.item[2]}. ${document.body.classList.contains('touch') ? 'Tap it to eat' : 'Press Q to eat'}.`);
    return heard;
  }
  // ---- the conversation camera. The walking camera hangs behind you on a boom, and in a tight corner (a desk, a wall at
  // your back) the boom has nowhere to go: it ends up looking past whoever you are talking to, at a wall. So a conversation
  // has its own camera: a place over your shoulder from which their face can actually be seen, found by trying a few and
  // keeping the first with a clear line to it; if there is none, your own eyes, looking straight at them. They sit a little
  // to the left on a wide screen (the choices are on the right) and in the upper half on a tall one (the choices are below).
  let talkWho = null, talkSpot = null; const tcP = new THREE.Vector3(), tcL = new THREE.Vector3(), tcQ = new THREE.Quaternion(), tcM = new THREE.Matrix4(), tcUp = new THREE.Vector3(0, 1, 0), tcA = new THREE.Vector3(), tcB = new THREE.Vector3();
  const clearLine = (a, b) => { for (let k = 0; k <= 8; k++) { const t = k / 8; if (world.solid(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t, a.z + (b.z - a.z) * t)) return false; }
    const ux = b.x - a.x, uz = b.z - a.z, L2 = ux * ux + uz * uz || 1; // and nobody else standing in the way
    for (const q of people.people) { if (q === talkWho || q.level !== where.level || q.out) continue; const qx = q.g.position.x + nyu.centre[0] - a.x, qz = q.g.position.z + nyu.centre[1] - a.z, t = (qx * ux + qz * uz) / L2; if (t > 0.05 && t < 0.92 && Math.hypot(qx - ux * t, qz - uz * t) < 0.42) return false; }
    return true; };
  const talkFrame = () => {
    const p = talkWho; if (!p) return false; const hx = p.g.position.x + nyu.centre[0], hz = p.g.position.z + nyu.centre[1], hy = p.g.position.y + (p.eye ?? (p.seated || p.wheelchair ? 1.2 : p.asleep ? 0.5 : 1.56)), ex = player.pos.x, ez = player.pos.z, ey = player.pos.y + 1.5;
    let dx = hx - ex, dz = hz - ez; const d = Math.hypot(dx, dz) || 1; dx /= d; dz /= d; const rx = -dz, rz = dx; tcB.set(hx, hy, hz);
    if (!talkSpot) { // chosen once, when the conversation starts, so the picture does not jump about while you talk
      for (const [back, side, up] of camera.aspect > 1.1 ? [[1.25, 0.8, 0.28], [1.25, -0.8, 0.28], [0.75, 0.62, 0.2], [0.75, -0.62, 0.2], [0.4, 0.42, 0.12], [0.4, -0.42, 0.12]] : [[0.55, 0.95, 0.2], [0.55, -0.95, 0.2], [0.95, 1.0, 0.28], [0.95, -1.0, 0.28], [0.3, 0.6, 0.12], [0.3, -0.6, 0.12], [0.4, 0.42, 0.12], [0.4, -0.42, 0.12]]) { /* (on a tall screen there is no room for your whole back: the camera stands further out to the side) */ tcA.set(ex - dx * back + rx * side, ey + up, ez - dz * back + rz * side); if (!world.solid(tcA.x, tcA.y, tcA.z) && clearLine(tcA, tcB)) { talkSpot = [back, side, up]; break; } }
      if (!talkSpot) { let back = Math.max(-0.12, 1.15 - d); while (back > -0.1 && world.solid(ex - dx * back, ey + 0.1, ez - dz * back)) back -= 0.15; talkSpot = [Math.max(-0.12, back), 0, 0.1]; } } // your own eyes: but never so close that a face fills the screen
    const [back, side, up] = talkSpot, wide = camera.aspect > 1.1; tcP.set(ex - dx * back + rx * side, ey + up, ez - dz * back + rz * side);
    const far = tcP.distanceTo(tcB), off = wide ? 0.16 * far : 0; tcL.set(hx + rx * off, hy - (wide ? 0.08 : 0.2) * far, hz + rz * off); // look a little to their right (wide) or below them (tall): that is what moves them left, or up, in the picture
    tcM.lookAt(tcP, tcL, tcUp); tcQ.setFromRotationMatrix(tcM); return true;
  };
  const talkCamera = dt => { // a slow push-in while you talk
    talkMix += ((talking ? 1 : 0) - talkMix) * (1 - Math.exp(-dt * 2.2));
    if (talkMix > 0.004) { camera.fov = (camera.aspect < 1 ? 74 : 56) - (camera.aspect < 1 ? 5 : 10) * ease(Math.min(1, talkMix)); camera.updateProjectionMatrix(); }
    if (talkMix > 0.004 && talkFrame()) { const e = ease(Math.min(1, talkMix * 1.15)); camera.position.lerp(tcP, e); camera.quaternion.slerp(tcQ, e); player.rig.visible = camera.position.distanceTo(tcA.set(player.pos.x, player.pos.y + 1.4, player.pos.z)) > 0.75 && !player.state.hidden; } else if (!talking) { talkWho = null; talkSpot = null; }
  };
  const camAt = new THREE.Vector3(), camQ = new THREE.Quaternion(), camM = new THREE.Matrix4();
  const liftCamera = dt => { // third person inside the car: the view from the back corner, eased in and out
    carMix += ((car && player.state.mode !== 'first' ? 1 : 0) - carMix) * (1 - Math.exp(-dt * 4.5));
    if (carMix < 0.004) return;
    const src = car || liftCamera.last; liftCamera.last = src;
    camAt.set(src.cam[0], player.pos.y + 2.12, src.cam[1]);
    camM.lookAt(camAt, tmp.set(player.pos.x - 0.35, player.pos.y + 1.2, player.pos.z), THREE.Object3D.DEFAULT_UP); camQ.setFromRotationMatrix(camM);
    const k = ease(Math.min(1, carMix));
    camera.position.lerp(camAt, k); camera.quaternion.slerp(camQ, k);
    camera.fov = 56 + (84 - 56) * k; camera.updateProjectionMatrix();
    if (k > 0.25) player.rig.visible = true;
  };
  const tUse = $('t-use'), tHit = $('t-hit');
  // the second thing you can do where you stand, beside Use: the friendly one. [label, function, short verb]
  let life = null; const emit = (...a) => { if (life) life.emit(...a); };
  const altAction = () => {
    if (busy || talking || mode !== 'play' || player.state.ride) return null;
    const who = where.inside && people.near(player.pos, where.level);
    if (who && who.asleep) return null; // let them sleep
    if (who && who === kannon && where.level === 8 && !held) return ['Push Kannon out of the window', pushKannon, 'Push'];
    if (who) { const bump = who.role === 'peer' || who.role === 'maker'; return [bump ? `Fist bump ${who.name}` : `Wave to ${who.name}`, () => {
      const g = people.greet(who, ctx(), player.pos); player.state.greet = 1; player.state.wave = !bump; emit('greet', who, g.kind);
      player.state.yaw = Math.atan2(-(who.g.position.x + nyu.centre[0] - player.pos.x), -(who.g.position.z + nyu.centre[1] - player.pos.z));
      if (g.kind === 'bump') audio.thud(); else audio.tick(g.kind === 'wave' ? 620 : 240); bark(who.name, g.line, who.voice);
    }, bump ? 'Bump' : 'Wave']; }
    return rooms?.alt(player.pos, where) || life?.alt(player.pos, where) || null;
  };
  const doAlt = () => { altAction()?.[1](); };
  // ---- Kannon Air. On the ninth floor the second thing you can do to Kannon is push him out of the window. The glass
  // goes, he goes, and the view goes with him: a tumble, a duvet cover opening, a slow ride down to L Street. He lands
  // on his feet, says what he thinks of you, and takes the elevator back up. Then everything is as it was.
  const kannon = people.people.find(p => p.id === 'ninth'), kP = new THREE.Vector3(), kL = new THREE.Vector3(), kM = new THREE.Matrix4(), kQ = new THREE.Quaternion(), kT = new THREE.Vector3();
  const K_PUSH = ['Wait. Wait wait wai—', 'Hey, what are you— NO—', 'This is not the rule of ni—'], K_OPEN = ['Oh. OH. It opened.', 'Is that my duvet cover?!', 'Okay. Okay okay okay. I am floating.'], K_DOWN = ['I am fine! Do NOT tell my RLA.', 'Ten out of ten. Never again.', 'I can see my room from here! ...It is that one. Up there.', 'That was kind of amazing. I hate that.'], K_BACK = ['I took the elevator. Like a person.', 'We are not talking about it. ...Again?', 'Next time, I push you.', 'My duvet cover is on L Street now. Thanks.'];
  let kfly = null, flights = 0;
  async function pushKannon() {
    const p = kannon; if (busy || talking || kfly || !p || p.flying) return;
    hold(); endBark(); document.exitPointerLock?.(); body.classList.add('watching');
    const g = p.g, home = { parent: g.parent, pos: g.position.clone(), rotY: g.rotation.y, level: p.level, faceYaw: p.faceYaw };
    const wx = g.position.x + nyu.centre[0], gap = q => Math.abs(Math.min(Math.max(wx, q.x0), q.x1) - wx);
    const pane = panes.filter(q => q.level === 8).sort((a, b) => gap(a) - gap(b))[0], x1 = Math.min(Math.max(wx, pane.x0 + 0.5), pane.x1 - 0.5);
    player.state.yaw = Math.atan2(-(wx - player.pos.x), -(g.position.z + nyu.centre[1] - player.pos.z)); player.state.punch = 1; audio.thud();
    bark(p.name, any(K_PUSH), p.voice);
    p.flying = true; p.level = -77; p.talking = false; p.shove = null; if (p.tag) p.tag.visible = false; p.fig.shadow.visible = false;
    scene.attach(g); // out of his floor and into the world, exactly where he stands
    const from = g.position.clone(), k = kfly = { p, phase: 'shove', t: 0, T: 0, mix: 0, vy: 0, vz: 0, spin: 0, settle: 0, open: 0, c: null, lx: 0, wave: 0, done: null, cam: new THREE.Vector3().copy(camera.position), at: new THREE.Vector3(from.x, from.y + 1.2, from.z), landZ: nyu.front[1] + 4.4, side: player.pos.x > from.x ? -1 : 1 };
    g.rotation.set(0, 0, 0); // facing back into the room, at whoever did this
    const far = Math.hypot(x1 - from.x, pane.z - 0.3 - from.z); // he is not standing at the window. It is that kind of push.
    await tween(0.28 + far * 0.065, t => { g.position.x = from.x + (x1 - from.x) * t; g.position.z = from.z + (pane.z - 0.3 - from.z) * t; g.position.y = from.y + (0.5 + far * 0.1) * Math.sin(t * Math.PI * 0.82); }, false);
    if (!pane.broken) glass.smash(pane);
    k.phase = 'fall'; k.vy = 2.4; k.vz = 3.6;
    await new Promise(res => { k.done = res; });
    bark(p.name, any(K_DOWN), p.voice); k.wave = 1;
    await tween(2.7, () => {});
    body.classList.add('ko'); await tween(0.6, () => {});
    home.parent.add(g); g.position.copy(home.pos); g.rotation.set(0, home.rotY, 0); p.level = home.level; p.faceYaw = home.faceYaw; p.flying = false; p.fig.shadow.visible = true; p.fig.group.rotation.x = 0; p.fig.group.position.y = 0;
    k.c?.dispose(); kfly = null; flights++;
    body.classList.remove('watching'); await tween(0.35, () => {}); body.classList.remove('ko'); release();
    bark(p.name, any(K_BACK), p.voice); if (flights === 1) toast('Kannon Air: one flight, zero injuries. He is back on nine.'); else toast(`Kannon Air: ${flights} flights, zero injuries.`);
  }
  function kTick(dt) { // his fall, on its own clock: half speed until the cloth opens
    const k = kfly; if (!k) return; const p = k.p, g = p.g, fig = p.fig, t = performance.now() / 1000; k.T += dt;
    if (k.phase === 'shove') { pose(fig, { phase: 0, amp: 0, flinch: 1, t }); return; }
    if (k.phase === 'down') { k.wave = Math.max(0, k.wave - dt * 0.42); g.rotation.y += Math.atan2(Math.sin(k.faceCam - g.rotation.y), Math.cos(k.faceCam - g.rotation.y)) * Math.min(1, dt * 5); pose(fig, { phase: 0, amp: 0, greet: k.wave > 0 ? 0.5 : 0, wave: true, t }); fig.body.position.y -= k.dip * 0.24; k.dip = Math.max(0, k.dip - dt * 1.5); return; }
    const d = dt * (k.phase === 'fall' ? 0.5 : 0.5 + 0.5 * ease(k.open)); k.t += d;
    if (k.phase === 'fall') {
      k.vy -= 9.81 * d; k.spin += d * 7.4;
      if (k.t > 0.8) { k.phase = 'chute'; k.settle = Math.round(k.spin / (Math.PI * 2)) * Math.PI * 2; k.c = makeCanopy('#d6ab45', '#2b2d33'); scene.add(k.c.group); audio.fwump(); bark(p.name, any(K_OPEN), p.voice); }
    } else {
      k.vy += (-3.0 - k.vy) * Math.min(1, d * 4.2); k.open = Math.min(1, k.open + d / 0.6); k.spin += (k.settle - k.spin) * Math.min(1, d * 7);
      k.vz += (Math.max(-1.4, Math.min(1.4, (k.landZ - g.position.z) * 0.7)) - k.vz) * Math.min(1, d * 2); g.position.x += Math.sin(k.t * 0.9) * 0.35 * d; g.rotation.y += d * 0.45; // he drifts to the pavement, turning slowly, as people under canopies do
    }
    g.position.y += k.vy * d; g.position.z += k.vz * d;
    const tum = k.phase === 'fall' || Math.abs(k.spin - k.settle) > 0.01 ? k.spin - k.settle : 0;
    pose(fig, { phase: 0, amp: 0, air: true, hang: k.phase === 'chute' ? 1 : 0, flinch: k.phase === 'fall' ? 1 : 0, t }); fig.group.rotation.x = tum; fig.group.position.y = tum ? 0.5 : 0;
    if (k.c) { k.lx += (Math.sin(k.t * 1.6) * 0.05 - k.lx) * Math.min(1, d * 3); k.c.group.position.copy(g.position); k.c.group.rotation.y = g.rotation.y; k.c.set(k.open, k.lx, Math.sin(k.t * 1.25) * 0.04, k.t); }
    const ground = world.groundAt(g.position.x, g.position.z, g.position.y + 0.3);
    if ((k.vy < 0 && g.position.y <= ground) || k.T > 30) { // (or far too long in the air: nothing waits on him for ever) // down, on his feet
      g.position.y = ground; fig.group.rotation.x = 0; fig.group.position.y = 0; fig.shadow.visible = true; k.phase = 'down'; k.dip = 0.8; audio.thud();
      k.faceCam = Math.atan2(-(camera.position.x - g.position.x), -(camera.position.z - g.position.z));
      const c = k.c, yaw = g.rotation.y; if (c) tween(1.5, u => c.collapse(u, Math.sin(yaw), Math.cos(yaw)), false);
      k.done?.();
    }
  }
  function kCam(dt) { // the view goes with him: out over the street, beside and a little above, eased all the way
    const k = kfly; if (!k) return; const g = k.p.g.position, wide = camera.aspect > 1.1;
    k.mix = Math.min(1, k.mix + dt / 1.1);
    const out = k.phase === 'shove' ? 0 : k.phase === 'down' ? 0.45 : 1, canopy = k.phase === 'chute' || k.phase === 'down' ? 1 : 0;
    kT.set(g.x + k.side * (wide ? 5.6 : 4.2), Math.max(g.y + 1.9, streetY() + 2.3), Math.max(g.z, nyu.front[1] + 1.5) + (wide ? 5.2 : 7.4) * out + 2);
    k.cam.lerp(kT, 1 - Math.exp(-dt * (k.phase === 'fall' ? 3.2 : 2.2)));
    kL.set(g.x, g.y + 1.1 + canopy * (k.phase === 'down' ? 0.2 : 1.5), g.z); k.at.lerp(kL, 1 - Math.exp(-dt * 6));
    kM.lookAt(k.cam, k.at, THREE.Object3D.DEFAULT_UP); kQ.setFromRotationMatrix(kM);
    const e = ease(k.mix); camera.position.lerp(k.cam, e); camera.quaternion.slerp(kQ, e); player.rig.visible = true;
  }
  let rooms = null;
  // time passing all at once (a nap, an hour of study): the sky moves, and so does everything that was counting: the Domino's ban, the wash
  const skip = hours => { if (!opts.real) setTime((clock.hour + hours) % 24); banLeft = Math.max(0, banLeft - hours * 50); rooms.update(hours * 50); };
  rooms = createRooms({ interior, people, player, origin: nyu.centre, audio, toast, bark, tween, say, choose, staged, hold, release, heat, vend, opts, save, where: () => where, skip, keys: () => opts.keys, emit, grade: g => (g === 1 && life && life.rep.get('prof') >= 3 ? 3 : g),
    onGpa: g => { if (!g.n) return; $('stat-gpa').textContent = g.value.toFixed(1); $('stat-gpa-wrap').hidden = false; $('stats').classList.add('on'); } });
  // what a swing would land on, in the order it is tried: a person, the clerk over the counter, glass, the bag, a vending machine
  const facing = (x, z, reach) => { const dx = x - player.pos.x, dz = z - player.pos.z, d = Math.hypot(dx, dz); return d < reach && (d < 0.7 || (dx * player.fwd.x + dz * player.fwd.z) / d > 0.25); };
  const hitTarget = () => (where.inside && people.target(player.pos, player.fwd, where.level)) || null, clerkNear = () => !!shop && world.inShop(player.pos) && facing(shop.staff[0], shop.staff[1], 2.6);
  const passer = () => (where.inside || world.inShop(player.pos) ? null : street.target(player.pos, player.fwd));
  const PASSER = ['Hey! What is your problem?', 'I am calling someone!', 'This city, I swear.', 'Not today. NOT today.', 'I have a meeting!', 'Do I know you?!', 'Unbelievable. In front of a university.'];
  const hitVerb = () => (player.state.ride ? 'Bell' : hitTarget() || clerkNear() || passer() ? 'Hit' : glass.target() ? 'Break' : 'Hit'); // what the Hit button would do right now
  function hitAnything() {
    if (busy || talking || mode !== 'play') return null;
    if (player.state.ride) { audio.bell(); return 'bell'; }
    const p = hitTarget();
    if (p) { const c = ctx(); player.state.punch = 1; audio.thud(); bark(p.name, people.hit(p, c, player.pos), p.voice); if (!c.carrying) { emit('hit', p); hitSeen(p); } return 'person'; }
    if (clerkNear()) { player.state.punch = 1; audio.thud(); banLeft = 50; bark("Domino's", "You're banned. For one hour.", 205); return 'clerk'; }
    if (rooms.hit(player.pos, where)) { player.state.punch = 1; audio.thud(); return 'printer'; }
    const w = passer(); if (w) { player.state.punch = 1; audio.thud(); street.hit(w, player.pos); bark('Passer-by', any(PASSER), 170 + Math.random() * 110); return 'passer'; }
    const r = glass.hit(); if (r) return r;
    const m = vend.near(player.pos); if (m) { audio.thud(); vend.hit(m); return 'vend'; }
    return null;
  }
  const named = data.areas.filter(a => a.name).map(a => ({ name: a.name, rings: a.rings.map(toPts) })).map(a => ({ ...a, size: Math.abs(area(a.rings[0])) })).sort((a, b) => a.size - b.size);
  let placeAt = 0, placeName = '';
  const place = t => {
    if (t - placeAt < 250) return; placeAt = t;
    const p = player.pos, d = Math.hypot(p.x - nyu.front[0], p.z - nyu.front[1]);
    const name = where.inside ? `${label(where.level)} · ${interior.roomAt(p) || 'NYU Washington, DC'}` : d < 9 ? 'NYU Washington, DC · 1307 L Street NW' : named.find(a => inside(a.rings, p.x, p.z))?.name || buildings.grid.at(p.x, p.z + 0).find(b => b.name && Math.hypot((b.box[0] + b.box[2]) / 2 - p.x, (b.box[1] + b.box[3]) / 2 - p.z) < 30)?.name || '';
    if (name !== placeName) { placeName = name; $('place').classList.toggle('on', !!name); if (name) $('place').textContent = name; }
    const act = mode === 'play' && action(), hit = !act && !busy && mode === 'play' && (glass.target() ? 'Break the glass' : interior.bagNear(p) ? 'Hit the bag' : '');
    $('prompt').classList.toggle('on', !!(act || hit));
    if (act || hit) { { const alt = altAction(), more = []; if (act && act[2]) more.push(`${keyName(opts.keys.drop)}  Drop it here`); if (alt) more.push(`${keyName(opts.keys.alt)}  ${alt[2] || alt[0]}`); if (act && (hitTarget() || clerkNear() || passer() || glass.target() || interior.bagNear(player.pos))) more.push(`${keyName(opts.keys.hit)}  ${hitVerb()}`); const txt = more.join('     '); if ($('prompt-more').textContent !== txt) $('prompt-more').textContent = txt; } /* everything the phone has a button for, the keyboard is told the key for: the second action, and Hit */ $('prompt-key').textContent = keyName(act ? opts.keys.use : opts.keys.hit); $('prompt-text').textContent = act ? act[0] : hit; }
    if (mode === 'play') { const use = act ? act[3] : 'Use', hv = hitVerb(); if (tUse.textContent !== use) tUse.textContent = use; tUse.classList.toggle('idle', !act); if (tHit.textContent !== hv) tHit.textContent = hv; $('t-drop').hidden = !(act && act[2]); const alt = altAction(); $('t-alt').hidden = !alt; if (alt && $('t-alt').textContent !== alt[2]) { $('t-alt').textContent = alt[2]; $('t-alt').setAttribute('aria-label', alt[0]); } }
    if (performance.now() - toastAt > toastFor) $('toast').classList.remove('on');
    const h = Math.floor(clock.hour), m = Math.floor((clock.hour - h) * 60);
    $('clock').textContent = `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
  };

  const resize = () => {
    const w = canvas.clientWidth || innerWidth || 1280, h = canvas.clientHeight || innerHeight || 800; // the size the picture really has on screen (the stylesheet pins it to the whole visible page), not a window height a phone may report late
    renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
  };
  // a phone changes the visible page without always saying so (toolbars slide away, a keyboard comes and goes, the device turns), and may leave the page scrolled: follow every sign of it, and put the page back at the top
  const home = () => { const el = document.activeElement; if (el && /^(INPUT|TEXTAREA)$/.test(el.tagName)) return; if (scrollX || scrollY) scrollTo(0, 0); if (document.documentElement.scrollTop) document.documentElement.scrollTop = 0; if (document.body.scrollTop) document.body.scrollTop = 0; };
  const refit = () => { home(); resize(); };
  addEventListener('resize', refit); addEventListener('orientationchange', () => { refit(); setTimeout(refit, 350); }); addEventListener('pageshow', refit); addEventListener('scroll', home, { passive: true });
  if (window.visualViewport) { visualViewport.addEventListener('resize', refit); visualViewport.addEventListener('scroll', home); }
  if (window.ResizeObserver) new ResizeObserver(resize).observe(canvas);
  // no selecting, no long-press menu, no dragging a picture out, no pinch or double-tap zoom: in an in-app browser any of
  // these takes the touch away from the game (and one of them paints the whole page blue)
  { const typing = e => /^(INPUT|TEXTAREA)$/.test(e.target?.tagName || '');
    for (const type of ['selectstart', 'contextmenu', 'dragstart', 'gesturestart', 'gesturechange', 'dblclick']) document.addEventListener(type, e => { if (!typing(e)) e.preventDefault(); });
    document.addEventListener('selectionchange', () => { const s = getSelection(), el = document.activeElement; if (s && !s.isCollapsed && !(el && /^(INPUT|TEXTAREA)$/.test(el.tagName))) s.removeAllRanges(); }); }
  addEventListener('focusout', () => setTimeout(refit, 60)); // the keyboard has gone: iOS does not scroll the page back by itself
  resize();

  // ---- title flyover, then a smooth hand-over to the player's camera
  let mode = 'title', blend = 0, orbit = 0.6;
  const flyPos = new THREE.Vector3(), flyQuat = new THREE.Quaternion(), look = new THREE.Vector3(nyu.centre[0], nyu.height * 0.5, nyu.centre[1] + 8);
  // The title is a tour of the city, one place at a time: the camera drifts slowly round each, the picture fades to dark
  // and comes up on the next, and the line at the bottom left says where you are. `a` is the angle the camera stands at,
  // seen from the place (0 is due south of it, looking north), r how far back, h how high; each runs from its first value to its second.
  const homeAt = new THREE.Vector3(nyu.centre[0], nyu.height * 0.5, nyu.centre[1] + 8), LM = landmarks.spots, TOUR = [{ cap: '1307 L Street NW · nine floors up, three down', dur: 15, at: homeAt, a: [-0.72, 0.5], r: [92, 78], h: [50, 38], up: 0 }];
  if (LM['Thomas Circle']) TOUR.push({ cap: 'Thomas Circle · Maj. Gen. George H. Thomas, 1879', dur: 13, at: LM['Thomas Circle'], a: [0.95, 0.15], r: [36, 29], h: [6.5, 11], up: 7.4 });
  TOUR.push({ cap: 'Washington Monument · 555 feet of marble, 1884', dur: 14, at: LM.Monument, a: [-0.55, 0.2], r: [250, 205], h: [12, 44], up: 80 });
  if (LM['Logan Circle']) TOUR.push({ cap: 'Logan Circle · Gen. John A. Logan, 1901', dur: 13, at: LM['Logan Circle'], a: [-1.25, -0.45], r: [50, 38], h: [21, 11], up: 7 });
  TOUR.push({ cap: 'National Museum of Natural History · the Mall, 1910', dur: 13, at: LM.Museum, a: [-0.5, 0.35], r: [175, 140], h: [14, 30], up: 17 });
  let shot = 0, shotT = 0, first = true, photosOn = false, photoKit = null;
  // ---- the photographs over the title. Real pictures of the same places, each drifting for a quarter of a minute and
  // fading into the next. If they cannot be had (no connection), the tour above is the title instead.
  const PHOTOS = [
    { src: 'mon-air', cap: 'Washington Monument · 555 feet of marble, 1884', by: 'Photo: U.S. Air Force, public domain', pos: '32% 55%', from: [1.04, 1.5, 0.5], to: [1.15, -1.5, -1] },
    { src: 'thomas', cap: 'Thomas Circle · two blocks from 1307 L Street', by: 'Photo: Carol M. Highsmith, Library of Congress', pos: '80% 64%', from: [1.16, -2, -1.5], to: [1.05, 1.5, 1] },
    { src: 'logan-nw', cap: 'Logan Circle · the Victorian row', by: 'Photo: Carol M. Highsmith, Library of Congress', pos: '58% 50%', from: [1.04, -1.5, 0], to: [1.14, 1.5, -1] },
    { src: 'mon-mall', cap: 'The National Mall at dusk', by: 'Photo: Kurt Kaiser, CC0', pos: '46% 42%', from: [1.15, 1.5, -1], to: [1.05, -1, 0.5] },
    { src: 'logan', cap: 'Logan Circle · Gen. John A. Logan on horseback, 1901', by: 'Photo: Carol M. Highsmith, Library of Congress', pos: '38% 62%', from: [1.05, 1, 1.5], to: [1.16, -1.5, -1] },
  ];
  { const layers = [...$('photos').children], still = matchMedia('(prefers-reduced-motion: reduce)').matches, HOLD = 14000; let k = -1, top = 0, timer = 0, ready = new Set();
    const load = i => new Promise(res => { const im = new Image(); im.onload = () => { ready.add(i); res(true); }; im.onerror = () => res(false); im.src = `assets/title/${PHOTOS[i].src}.jpg`; });
    const tf = v => `scale(${v[0]}) translate(${v[1]}%, ${v[2]}%)`;
    const show = i => { const P = PHOTOS[i], el = layers[top = 1 - top]; el.style.backgroundImage = `url(assets/title/${P.src}.jpg)`; el.style.backgroundPosition = P.pos; el.getAnimations().forEach(a => a.cancel());
      if (!still) el.animate([{ transform: tf(P.from) }, { transform: tf(P.to) }], { duration: HOLD + 4500, easing: 'linear', fill: 'forwards' }); else el.style.transform = 'scale(1.06)';
      el.classList.add('on'); layers[1 - top].classList.remove('on'); k = i;
      capEl.style.opacity = $('cap-by').style.opacity = 0; setTimeout(() => { if (!photosOn) return; capEl.textContent = P.cap; $('cap-by').textContent = P.by; capEl.style.opacity = 1; $('cap-by').style.opacity = 0.8; }, 800); };
    const next = async () => { timer = 0; if (mode !== 'title' || document.hidden) { timer = setTimeout(next, 1500); return; } let i = (k + 1) % PHOTOS.length; if (!ready.has(i) && !(await load(i))) i = [...ready][0] ?? 0; show(i); load((i + 1) % PHOTOS.length); timer = setTimeout(next, HOLD); }; // (each picture is fetched while the one before it is on screen)
    load(0).then(ok => { if (!ok) return; photosOn = true; body.classList.add('photo'); next(); });
    photoKit = { list: PHOTOS, get on() { return photosOn; }, get k() { return k; }, show: i => { clearTimeout(timer); return load(i).then(() => { show(i); }); } };
  } const cutEl = $('cut'), capEl = $('cap'); capEl.textContent = TOUR[0].cap;
  const fly = dt => {
    shotT += dt; let S = TOUR[shot];
    if (shotT >= S.dur) { shot = (shot + 1) % TOUR.length; shotT = 0; S = TOUR[shot]; capEl.textContent = S.cap; }
    const u = shotT / S.dur, mix = v => v[0] + (v[1] - v[0]) * u, a = mix(S.a), r = mix(S.r), cy = S.at === homeAt ? 0 : S.at.y;
    look.set(S.at.x, S.at === homeAt ? homeAt.y : cy + S.up, S.at.z); camera.position.set(look.x + Math.sin(a) * r, cy + mix(S.h), look.z + Math.cos(a) * r);
    // on a wide screen the menu is in the middle, so the thing itself stands to the right of it; on a tall one it stands above, in the top of the picture
    if (S.at !== homeAt) { const wide = camera.aspect > 1.1, k = wide ? 0.2 * r : 0; look.x -= Math.cos(a) * k; look.z += Math.sin(a) * k; if (!wide) look.y -= r * 0.2; }
    camera.lookAt(look);
    if (photosOn) { shot = 0; if (shotT > S.dur - 1.5) shotT = 2; cutEl.style.opacity = 0; if (camera.fov !== 50) { camera.fov = 50; camera.updateProjectionMatrix(); } return; } // behind the photographs the camera just keeps circling the building, ready for the moment you press Play
    const dark = shotT < 1.1 ? 1 - shotT / 1.1 : shotT > S.dur - 0.8 ? (shotT - (S.dur - 0.8)) / 0.8 : 0; cutEl.style.opacity = first && shotT < 1.1 ? 0 : ease(dark); if (shot) first = false; capEl.style.opacity = 1 - ease(dark); // (the very first picture is not faded up: the loading screen has just done that)
    if (camera.fov !== 50) { camera.fov = 50; camera.updateProjectionMatrix(); }
  };
  const frame = dt => {
    frameNo++;
    if (drop && !drop.done) dt *= drop.chute ? 0.42 + 0.58 * ease(Math.min(1, drop.chute.k * 1.4)) : 0.42; // the fall, in slow motion; under a canopy the world comes back up to speed
    if (banLeft > 0) banLeft = Math.max(0, banLeft - dt);
    if (mode === 'play') { doorsTick(Math.min(dt, 0.05)); innerTick(Math.min(dt, 0.05)); }
    dropTick(dt); player.state.noAir = !!drop; // a scored fall is judged as it is: no second jump to soften it
    if (opts.real) { const h = dcHour(), gap = Math.abs(h - clock.hour); if (gap > 1 / 7200) { setTime(h); if (gap > 0.05 && gap < 23.95) life?.sync(); } } /* real Washington time, moved on twice a second; a jump (the tab was asleep, the switch was just turned on) is not hours you lived through */
    else if (opts.flow) setTime(clock.hour + dt * 24 / 1200); // a full day in 20 minutes
    tickLook();
    if (mode === 'title') { player.update(0.0001); if (customizing) frameLook(dt); else fly(dt); }
    else {
      if (player.state.auto) people.makeWay(player.pos, player.state.auto, where.level); // walking itself somewhere (out of an elevator, up to the card reader): whoever is standing there steps aside, and is not a wall
      else { const px = player.pos.x, pz = player.pos.z, py = player.pos.y + 1; people.collide(player.pos, where.level); if (world.solid(player.pos.x, py, player.pos.z) && !world.solid(px, py, pz)) { player.pos.x = px; player.pos.z = pz; } } // people make room for themselves, but nobody shoulders you into a wall
      player.update(dt); chuteTick(dt);
      liftCamera(dt); talkCamera(dt); kCam(dt);
      if (blend < 1) { blend = Math.min(1, blend + dt / 1.9); const e = ease(blend); camera.position.lerpVectors(flyPos, camera.position, e); camera.quaternion.slerpQuaternions(flyQuat, camera.quaternion, e); }
    }
    const fc = window.toolkit?.freeCam;
    if (fc) { camera.position.set(...fc.pos); camera.lookAt(...fc.at); }
    where = interior.update(player.pos, Math.min(dt, 0.05));
    runTweens(Math.min(dt, 0.05)); vend.update(); people.update(Math.min(dt, 0.05), player.pos, where.inside ? where.level : -99, mode !== 'play' ? 'gone' : busy || talking || menu.open ? 'busy' : 'free'); kTick(Math.min(dt, 0.05)); if (mode === 'play') { heat.tick(dt); rooms.update(dt); life.update(dt); }
    // Three write-ups means the door, but only once you are free to be walked to it: never in the middle of a conversation, a panel, or an elevator ride.
    if (heat.n >= 3 && !escorting && !confronting && !busy && !talking && !player.state.auto && !menu.open && mode === 'play') escort();
    street.update(Math.min(dt, 0.05), player.pos, !where.inside || where.level === 0 || where.level === 2 || !!kfly, world, () => audio.clatter());
    if (player.state.impact) { // a landing. A hop is nothing; a storey hurts; several storeys and you wake up outside.
      const v = player.state.impact; player.state.impact = 0; audio.thud();
      if (drop && drop.chute) { /* the canopy's own landing has dealt with it */ } else if (drop) dropLand(v); else if (v > 7.5) toast('That one went through your knees.');
    }
    if (player.state.crash) { const v = player.state.crash; player.state.crash = 0; street.dismount(player); player.state.dip = 1; player.vel.multiplyScalar(0.3); audio.thud(); audio.clatter(); toast(`You hit that at ${Math.round(v * 3.6)} km/h. The bike is fine. You are mostly fine.`); }
    audio.city(dt, mode === 'title' ? 0.45 : where.inside ? 0 : world.inShop(player.pos) ? 0.08 : 1, clock.hour); // the city is loud; indoors it is silent
    const policeAt = traffic.update(Math.min(dt, 0.05), player.pos, !where.inside || where.level === 0 || where.level === 2 || !!kfly); world.dynamic = traffic.dynamic; traffic.call = !!audio.patrol(policeAt);
    if (traffic.struck) { const h = traffic.struck; traffic.struck = null; if (!busy && mode === 'play' && !carjack.mode && !talking) knocked(h); }
    if (mode === 'play') { delivery.update(Math.min(dt, 0.05), performance.now() / 1000); carjack.update(Math.min(dt, 0.05)); honey.update(Math.min(dt, 0.05), performance.now() / 1000); }
    if (mode === 'title' && photosOn) $('photos').style.setProperty('--n', clock.night.toFixed(2)); // the photographs darken with the real hour
    if (hurtWas && !(player.state.hurt > 0)) toast('The leg is fine again. You can run.'); hurtWas = player.state.hurt > 0;
    online?.update(Math.min(dt, 0.05));
    glass.update(Math.min(dt, 0.05));
    sky.update(camera.position); trees.update(camera.position);
    shadows.update(mode === 'title' ? look : kfly && kfly.phase !== 'shove' ? kfly.p.g.position : player.pos);
    place(performance.now());
    if (mode === 'play' && opts.mini) minimap.draw(player.pos, player.state.camYaw, player.state.yaw, performance.now(), life.mark, where);
    renderer.render(scene, camera);
  };

  // ---- menus
  const menu = $('menu'), body = document.body;
  const lock = () => { if (!coarse) canvas.requestPointerLock?.()?.catch?.(() => {}); };
  const play = () => {
    audio.unlock(); audio.tick(660);
    if (mode === 'title') { if (shot) { shot = 0; shotT = 3; fly(0); } cutEl.style.opacity = 0; flyPos.copy(camera.position); flyQuat.copy(camera.quaternion); blend = 0; mode = 'play'; life?.sync(); } // (from wherever the tour had got to, the game begins above the building) // the hours that went by behind the title screen were not school hours
    player.state.active = true; body.dataset.mode = 'play';
    if (menu.open) menu.close();
    if (custom.open) custom.close(); // Play pressed with the character editor still up: it does not follow you into the game
    lock();
  };
  let menuAt = 0, mapAt = 0; // when each panel opened: the tap that opened it is not also a tap outside it
  const openMenu = () => { if (menu.open || busy) return; menuAt = performance.now(); player.state.active = false; document.exitPointerLock?.(); menu.dataset.from = mode; $('m-resume').textContent = mode === 'title' ? 'Done' : 'Resume'; menu.showModal(); };
  $('b-play').addEventListener('click', play);
  $('b-settings').addEventListener('click', () => { audio.unlock(); audio.tick(); openMenu(); });
  $('m-resume').addEventListener('click', () => { if (mode === 'title') { audio.tick(); menu.close(); } else play(); });
  $('m-title').addEventListener('click', () => { audio.tick(440); menu.close(); mode = 'title'; body.dataset.mode = 'title'; endDrop(); spawn(); });
  menu.addEventListener('close', () => { if (mode === 'play' && !player.state.active && !busy) play(); }); // not if something took hold of you while it was open
  menu.addEventListener('click', e => { if (e.target === menu && performance.now() - menuAt > 400) menu.close(); }); // click the backdrop to close
  document.addEventListener('pointerlockchange', () => { if (!document.pointerLockElement && mode === 'play' && player.state.active && !coarse) openMenu(); });
  canvas.addEventListener('click', () => { if (mode === 'play' && !busy && !menu.open && !coarse && document.pointerLockElement !== canvas) { player.state.active = true; lock(); } }); // not mid-conversation: there a click only hurries the line along
  canvas.addEventListener('mousedown', e => { if (e.button === 0 && document.pointerLockElement === canvas && mode === 'play' && !busy && !player.state.ride) doHit(); });
  const cycle = () => { const order = ['auto', 'third', 'first']; setCam(order[(order.indexOf(opts.camera) + 1) % 3]); toast(`Camera: ${{ auto: 'auto', third: 'third person', first: 'first person' }[opts.camera]}`); };
  addEventListener('keydown', e => {
    if (e.target?.tagName === 'INPUT') return;
    const K = opts.keys;
    if (e.code === K.map && !e.repeat && mode === 'play' && !menu.open && (mapDlg.open || !busy)) return toggleMap();
    if (e.repeat || menu.open || busy || mode !== 'play') return;
    if (e.code === K.hit) doHit();
    else if (e.code === K.use) action()?.[1]();
    else if (e.code === K.drink) vend.consume();
    else if (e.code === K.drop) doDrop();
    else if (e.code === K.alt) doAlt();
    else if (e.code === K.phone) life.phone.open();
    else if (e.code === K.cam) cycle();
    else if (e.code === K.chat) { e.preventDefault(); openChat(); }
    else if (e.code === 'KeyP') openMenu();
  });
  // Hit and Jump act the moment the thumb lands. Use waits for the finger to come up (tap.js): it can open a panel,
  // and a panel that opened under a finger still coming down would take the rest of that tap as a tap outside it.
  const doHit = () => { hitAnything(); };
  const doUse = () => { if (mode === 'play') action()?.[1](); };
  const doDrop = () => { if (mode !== 'play' || busy || !held) return; const a = action(); if (a && a[2]) a[1](); else dropFn?.(); }; // by a bed, dropping it is putting it on the bed
  const down = (id, fn) => $(id).addEventListener('pointerdown', e => { e.preventDefault(); fn(); });
  down('t-hit', doHit); down('t-jump', () => player.jump());
  for (const type of ['pointerup', 'pointercancel', 'pointerleave']) $('t-jump').addEventListener(type, () => player.jumpEnd()); // let go early for a hop
  tap($('t-use'), doUse); tap($('t-drop'), doDrop); tap($('t-alt'), doAlt);
  tap($('t-menu'), openMenu); tap($('t-cam'), cycle);

  // ---- your character, and other people
  const DEF = { name: '', top: '#57068c', legs: '#23252c', skin: '#d9a784', hair: '#2a2220', style: 'short', hood: true, build: 1 };
  opts.look = { ...DEF, ...(opts.look || {}) };
  let online = null, customizing = false;
  const custom = $('custom'), SW = { 'c-hair': ['#2a2220', '#0e0d0d', '#4a2f1c', '#7a5a36', '#a87c4a', '#d8b56a', '#8a4326', '#b9b6ae', '#d08aa6', '#4f6fb3'], 'c-skin': ['#f0c9a8', '#e3b58f', '#d9a784', '#c98f66', '#a5704a', '#7a4f33', '#5c3b28'], 'c-top': ['#57068c', '#9c2a2a', '#f1eee6', '#23252c', '#6f747c', '#2f3b5c', '#3d6f4d', '#d6ab45', '#c46d43', '#8ab4d8', '#dba6b8', '#4a3a28'] };
  const KEY = { 'c-hair': 'hair', 'c-skin': 'skin', 'c-top': 'top', 'c-style': 'style', 'c-build': 'build', 'c-hood': 'hood' };
  const showLook = () => { // reflect the saved look in the panel
    $('c-name').value = opts.look.name;
    for (const [id, key] of Object.entries(KEY)) for (const b of $(id).children) b.setAttribute('aria-pressed', String(b.dataset.v) === String(key === 'hood' ? +opts.look.hood : opts.look[key]));
  };
  const applyLook = () => { player.setLook(cleanLook(opts.look)); save(); showLook(); online?.relook(); };
  for (const [id, list] of Object.entries(SW)) $(id).innerHTML = list.map(c => `<button data-v="${c}" style="background:${c}" aria-label="${c}"></button>`).join('');
  for (const [id, key] of Object.entries(KEY)) $(id).addEventListener('click', e => { const b = e.target.closest('button[data-v]'); if (!b) return; audio.tick(); opts.look[key] = key === 'build' ? +b.dataset.v : key === 'hood' ? b.dataset.v === '1' : b.dataset.v; applyLook(); });
  $('c-name').addEventListener('input', () => { opts.look.name = $('c-name').value.slice(0, 20); save(); });
  $('c-name').addEventListener('change', () => online?.relook());
  $('c-reset').addEventListener('click', () => { audio.tick(440); opts.look = { ...DEF }; applyLook(); });
  $('c-done').addEventListener('click', () => { audio.tick(660); custom.close(); });
  // ---- the character editor's camera. The person stands in whatever part of the screen the panel leaves free (to its right
  // on a wide screen, above it on a phone held upright), as large as fits there, and can be turned round by dragging.
  let lookKey = '', turned = false, turnId = null, turnX = 0;
  const FACE = Math.PI + 0.3;
  function frameLook(dt) {
    const W = canvas.clientWidth || innerWidth, H = canvas.clientHeight || innerHeight, R = custom.getBoundingClientRect(), A = $('c-done').parentElement.getBoundingClientRect();
    const sheet = R.width > W * 0.9, x0 = sheet ? 0 : Math.min(W * 0.7, Math.max(R.right, A.right)), y0 = sheet ? Math.min(H * 0.1, 24) : 0, y1 = sheet ? Math.max(H * 0.25, R.top) : H; // (above the sheet, Reset and Done sit in the two corners and the person stands between them)
    const fw = W - x0, fh = y1 - y0, k = 2 * Math.tan(21 * Math.PI / 180), d = Math.max(2.2, 1.9 * H / (k * 0.9 * fh), 0.95 * H / (k * 0.86 * fw));
    const p = player.pos; camera.position.set(p.x, p.y + 1.12, p.z + d); camera.lookAt(p.x, p.y + 0.9, p.z);
    const key = [W, H, Math.round(x0 + fw / 2), Math.round(y0 + fh / 2)].join();
    if (key !== lookKey || camera.fov !== 42) { lookKey = key; camera.fov = 42; camera.setViewOffset(W, H, W / 2 - (x0 + fw / 2), H / 2 - (y0 + fh / 2), W, H); } // (the picture is slid across, not the camera turned: the person stays square-on)
    if (!turned) player.state.yaw += (FACE - player.state.yaw) * Math.min(1, dt * 3.5); // they turn to face you as the panel opens, which also says that they can be turned
  }
  addEventListener('pointerdown', e => { if (!customizing || turnId !== null || e.target.closest?.('dialog')) return; turnId = e.pointerId; turnX = e.clientX; turned = true; body.classList.add('turning'); $('c-name').blur(); });
  addEventListener('pointermove', e => { if (e.pointerId !== turnId) return; player.state.yaw += (e.clientX - turnX) * 0.011; turnX = e.clientX; });
  for (const type of ['pointerup', 'pointercancel']) addEventListener(type, e => { if (e.pointerId !== turnId) return; turnId = null; body.classList.remove('turning'); });
  const setTab = t => { custom.dataset.tab = t; for (const b of $('c-tabs').children) b.setAttribute('aria-pressed', b.dataset.tab === t); };
  $('c-tabs').addEventListener('click', e => { const b = e.target.closest('button[data-tab]'); if (!b) return; audio.tick(); setTab(b.dataset.tab); });
  $('c-name').addEventListener('keydown', e => { if (e.key === 'Enter') $('c-name').blur(); }); // Done on the phone's keyboard puts the keyboard away
  addEventListener('keydown', e => { if (customizing && e.key === 'Escape') { e.preventDefault(); custom.close(); } });
  custom.addEventListener('close', () => { customizing = false; turnId = null; lookKey = ''; body.classList.remove('custom', 'turning'); camera.clearViewOffset(); online?.relook(); });
  $('b-custom').addEventListener('click', () => { audio.unlock(); audio.tick(); spawn(); player.state.yaw = Math.PI + 1.5; turned = false; customizing = true; body.classList.add('custom'); setTab('you'); showLook(); custom.show(); document.activeElement?.blur?.(); }); // (nothing takes the focus: on a phone the name field would bring the keyboard up over everything)
  applyLook();
  let joining = null; // the connection being made, so a second press joins that one and not the room twice
  const goOnline = () => (online ? Promise.resolve() : joining ||= createOnline({ scene, interior, toast, onChat: chatLine, onCount: n => { $('online').textContent = `${n} on campus`; $('online').classList.add('on'); $('chat-n').textContent = n; },
    me: { look: () => cleanLook(opts.look), at: () => [+player.pos.x.toFixed(2), +player.pos.y.toFixed(2), +player.pos.z.toFixed(2), +player.state.yaw.toFixed(2), +Math.hypot(player.vel.x, player.vel.z).toFixed(1), where.inside ? where.level : -9, held ? 1 : 0] } })
    .then(o => { online = o; }).finally(() => { joining = null; }));
  const onlineUi = () => { $('m-online-status').textContent = online ? `Online · ${online.count} on campus` : 'Offline'; $('m-online').textContent = online ? 'Leave' : 'Go online'; };
  $('m-online').addEventListener('click', async () => { audio.tick(); if (online) { online.leave(); online = null; $('online').classList.remove('on'); $('chat-n').textContent = ''; } else { $('m-online').textContent = 'Connecting...'; await goOnline(); } onlineUi(); });
  menu.addEventListener('toggle', onlineUi);
  $('b-online').addEventListener('click', () => { play(); toast('Going online. Anyone else playing right now will appear as they connect.'); goOnline(); });

  // ---- keys you can change, the minimap and full map, settings tabs, campus chat
  const KEYS0 = { fwd: 'KeyW', back: 'KeyS', left: 'KeyA', right: 'KeyD', run: 'ShiftLeft', jump: 'Space', use: 'KeyE', hit: 'KeyF', alt: 'KeyG', phone: 'KeyX', drink: 'KeyQ', drop: 'KeyR', cam: 'KeyV', map: 'KeyM', chat: 'Enter' };
  const KEY_ROWS = [['Move', ['fwd', 'Forward'], ['back', 'Back'], ['left', 'Left'], ['right', 'Right'], ['run', 'Run'], ['jump', 'Jump']], ['Do', ['use', 'Use, talk, ride'], ['hit', 'Hit, ring the bell'], ['alt', 'Fist bump, wave, nap, throw'], ['phone', 'Phone'], ['drink', 'Drink or eat'], ['drop', 'Drop what you carry']], ['Camera', ['cam', 'Next view']], ['World', ['map', 'Open map']], ['Online', ['chat', 'Campus chat']]];
  const keyName = c => ({ ShiftLeft: 'L Shift', ShiftRight: 'R Shift', ControlLeft: 'L Ctrl', AltLeft: 'L Alt', Space: 'Space', Enter: 'Enter', Backquote: '`', Slash: '/', ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→' }[c] || c.replace(/^Key|^Digit/, ''));
  const showKeys = () => {
    $('m-keys').innerHTML = KEY_ROWS.map(([title, ...rows]) => `<h3>${title}</h3>` + rows.map(([act, label]) => `<div class="key"><span>${label}</span><button data-act="${act}">${keyName(opts.keys[act])}</button></div>`).join('')).join('');
    $('chat-key').textContent = $('chat-go-key').textContent = keyName(opts.keys.chat); document.querySelector('#hand kbd').textContent = keyName(opts.keys.drink);
  };
  let rebind = null; // the box that is waiting for a key, if one is: only ever one, and it stops waiting when you move on
  const stopRebind = () => { if (!rebind) return; rebind.abort(); rebind = null; showKeys(); };
  $('m-keys').addEventListener('click', e => { // rebind: click the box, press the key
    const act = e.target.closest('button[data-act]')?.dataset.act; if (!act) return;
    stopRebind(); const b = $('m-keys').querySelector(`button[data-act="${act}"]`);
    audio.tick(); b.classList.add('wait'); b.textContent = 'Press a key';
    rebind = new AbortController();
    addEventListener('keydown', ev => {
      ev.preventDefault(); ev.stopImmediatePropagation(); rebind = null;
      if (ev.code !== 'Escape') { for (const k of Object.keys(opts.keys)) if (opts.keys[k] === ev.code && k !== act) opts.keys[k] = opts.keys[act]; opts.keys[act] = ev.code; save(); } // a key already in use swaps places
      showKeys();
    }, { capture: true, once: true, signal: rebind.signal });
  });
  $('m-keys-reset').addEventListener('click', () => { audio.tick(440); stopRebind(); Object.assign(opts.keys, KEYS0); save(); showKeys(); });
  menu.addEventListener('close', stopRebind);
  showKeys();
  const tabs = [...document.querySelectorAll('#menu .tabs button')]; // Settings' own tabs only: the phone has a row of tabs too, and a press on one of those is not a request to show a Settings panel that does not exist
  const showTab = name => { stopRebind(); tabs.forEach(b => b.setAttribute('aria-selected', b.dataset.tab === name)); document.querySelectorAll('#menu section').forEach(s => { s.hidden = s.dataset.panel !== name; }); };
  tabs.forEach(b => b.addEventListener('click', () => { audio.tick(); showTab(b.dataset.tab); }));
  const minimap = createMinimap({ data, field, nyuId: NYU_ID, shopId: DOMINOS_ID, interior, people, rooms, origin: nyu.centre, floors: label }), mapDlg = $('map');
  fetch(`data/${encodeURIComponent(data.name)}-map.json`).then(r => (r.ok ? r.json() : null)).then(j => minimap.setLabels(j)).catch(() => {}); // street names and the Metro: the map works without them
  // the full map shows the city or any one floor: it opens on where you are, and the chips leaf through the rest
  let mapView = 'city';
  const ORD = n => `${n}${n === 1 ? 'st' : n === 2 ? 'nd' : n === 3 ? 'rd' : 'th'}`;
  const showMap = v => { mapView = v; for (const b of $('map-floors').children) b.setAttribute('aria-pressed', b.dataset.v === String(v));
    $('map-h').textContent = v === 'city' ? 'Downtown DC' : `${v < 0 ? `Basement ${-v}` : `${ORD(v + 1)} floor`} · ${FLOOR_LIST.find(f => f.i === v).about}`;
    $('map-note').textContent = v === 'city' ? "Your building is violet, the Domino's blue. North is up." : 'Yellow dots are professors, blue are staff, white are students. Violet diamonds are things to do.';
    minimap.drawFull(player.pos, player.state.yaw, v, where); };
  $('map-floors').innerHTML = `<button data-v="city">City</button>` + [...FLOOR_LIST].reverse().map(f => `<button data-v="${f.i}">${f.label}</button>`).join('');
  for (const b of $('map-floors').children) tap(b, () => { audio.tick(); showMap(b.dataset.v === 'city' ? 'city' : +b.dataset.v); });
  let mapOpen = false;
  const toggleMap = () => {
    if (mapDlg.open) return mapDlg.close();
    if (busy) return;
    hold(); document.exitPointerLock?.(); mapOpen = true; mapAt = performance.now(); mapDlg.showModal(); showMap(where.inside ? where.level : 'city'); audio.tick();
  };
  mapDlg.addEventListener('close', () => { if (mapOpen) { mapOpen = false; release(); } });
  mapDlg.addEventListener('click', e => { if (e.target === mapDlg && performance.now() - mapAt > 400) mapDlg.close(); });
  tap($('minimap'), toggleMap);
  // chat: everyone online sees it. Offline, the box offers to connect instead.
  const chatIn = $('chat-in'), chatLog = $('chat-log'), chatForm = $('chat-form'), tChat = $('t-chat'), touchUi = () => body.classList.contains('touch');
  let myBubble = null, bubbleNo = 0;
  const chatLine = (name, text, mine) => {
    const p = document.createElement('p'), b = document.createElement('b'); if (mine) p.className = 'me'; b.textContent = name; p.append(b, document.createTextNode(text)); // text only: nothing typed is ever treated as markup
    chatLog.append(p); while (chatLog.children.length > (touchUi() ? 3 : 6)) chatLog.firstChild.remove(); setTimeout(() => p.remove(), touchUi() ? 8000 : 16000);
    if (!mine) { audio.tick(760); if (chatForm.hidden) tChat.classList.add('unread'); return; }
    if (myBubble) dropTag(player.rig, myBubble); // what you say floats over your own head too, the way it does over everyone else's
    myBubble = speechTag(text); player.rig.add(myBubble); const no = ++bubbleNo;
    tween(5, () => {}).then(() => { if (no === bubbleNo && myBubble) { dropTag(player.rig, myBubble); myBubble = null; } });
  };
  const closeChat = () => { if (chatForm.hidden) return; chatForm.hidden = true; body.classList.remove('chatting'); chatIn.value = ''; chatIn.blur(); $('chat-open').hidden = false; release(); };
  const sendChat = text => { if (text.trim()) online?.say(text); closeChat(); };
  let offer = 0; // the timer that takes the offer to go online away again
  const connectChat = async () => { clearTimeout(offer); $('chat-go').hidden = true; $('chat-open').hidden = !chatForm.hidden; toast('Going online...'); await goOnline(); if (online) openChat(); };
  const openChat = () => {
    if (busy || mode !== 'play') return;
    if (!online) { // offline: the first press offers to connect, the second accepts (the mouse is busy steering, so it has to work from the keyboard)
      if (!$('chat-go').hidden) return connectChat();
      $('chat-go').hidden = false; $('chat-open').hidden = true; clearTimeout(offer); offer = setTimeout(() => { $('chat-go').hidden = true; $('chat-open').hidden = !chatForm.hidden; }, 6000); return;
    }
    clearTimeout(offer); $('chat-go').hidden = true;
    hold(); document.exitPointerLock?.(); $('chat-open').hidden = true; chatForm.hidden = false; body.classList.add('chatting'); tChat.classList.remove('unread'); chatIn.focus();
  };
  chatIn.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Escape') { e.preventDefault(); closeChat(); } });
  chatForm.addEventListener('submit', e => { e.preventDefault(); sendChat(chatIn.value); }); // Enter, the send arrow, and the phone keyboard's Send all arrive here
  chatIn.addEventListener('blur', () => setTimeout(closeChat, 0)); // tap the world and it closes
  for (const id of ['chat-send', 'chat-quick']) $(id).addEventListener('pointerdown', e => e.preventDefault()); // these must not take the focus, or the field would close before the tap landed
  $('chat-quick').addEventListener('click', e => { const b = e.target.closest('button'); if (b) sendChat(b.textContent); });
  $('chat-open').addEventListener('click', openChat); tap(tChat, openChat); tap($('chat-go'), connectChat);
  tap($('gear'), () => openMenu());

  // ---- the phone and everything that lives in it (life.js): made last, because it needs a handle on nearly everything above
  life = createLife({ scene, data, people, player, interior, origin: nyu.centre, front: nyu.front, audio, toast, bark, tween, hold, release, heat, vend, opts, save, where: () => where, rooms, confront, ask, staged, choose,
    isBusy: () => busy || talking || mode !== 'play' || menu.open, isBuilding: (x, z) => rings.some(b => inside(b.rings, x, z)) || interior.isInside({ x, z }), skip, openMap: () => toggleMap(), addGrade: g => rooms.addGrade(g),
    snap: () => { renderer.render(scene, camera); return canvas.toDataURL('image/jpeg', 0.72); } });
  // ---- the delivery table in the vestibule, and the cars at the kerb
  const delivery = createDelivery({ scene, interior, nyu, rooms, people, player, vend, audio, toast, bark, tween, hold, release, choose, staged, heat, emit, where: { get inside() { return where.inside; }, get level() { return where.level; } }, groundAt: (x, z) => world.groundAt(x, z, 1.2), openDoor });
  delivery.reset();
  const honey = createHoney({ interior, rooms, player, people, vend, audio, toast, bark, tween, hold, release, choose, staged, where: { get inside() { return where.inside; }, get level() { return where.level; } }, opts, save, emit, origin: nyu.centre, camera, dom: canvas, isBusy: () => busy || talking || mode !== 'play' || menu.open, lookAt: target => { talkWho = target; talkSpot = null; } }); // the one thing in the building that is not on any map
  const driveUi = which => { body.classList.toggle('driving', which === 'sit'); $('drive').hidden = which !== 'sit'; }; // the two buttons, only while you sit in it
  const wreckCard = (on, n) => { const el = $('wreck'); if (on) $('wreck-n').textContent = n > 1 ? `Car number ${n}. The lobby remembers all of them.` : 'You drove a stolen car through the front of 1307 L Street.'; el.classList.toggle('on', on); };
  const carjack = createCarjack({ cars, traffic, data, nyu, player, world, glass, panes, people, audio, toast, tween, hold, release, heat, ui: driveUi, card: wreckCard, repair, save, opts });
  tap($('drive-go'), () => carjack.crash()); tap($('drive-out'), () => carjack.leave());
  // hit by a car: thrown a little way, flat on the road, up again, and limping for half a minute. Nobody dies of it here.
  let hurtWas = false;
  async function knocked(h) {
    hold(); if (player.state.ride) street.dismount(player); audio.thud(); audio.tick(392); setTimeout(() => audio.tick(392), 170); body.classList.add('woozy');
    const st = player.state, far = Math.min(3.4, 0.9 + h.v * 0.24); let moved = 0;
    try { await tween(0.34, t => { st.lying = t; const d = far * (1 - (1 - t) ** 2) - moved; moved += d; player.pos.x += h.ux * d; player.pos.z += h.uz * d; world.collide(player.pos, 0.35); });
      st.hurt = 28; toast(any(['A car hits you. Nothing is broken except your dignity. You will limp for a bit.', 'Hit by a car on L Street. The driver looks more upset than you are. Walk it off. Slowly.', 'That was a car. You are fine. Mostly. No running for a while.']));
      await tween(1.5, () => {}); await tween(0.8, t => { st.lying = 1 - t; }); } finally { st.lying = 0; release(); setTimeout(() => body.classList.remove('woozy'), 3500); }
  }
  // settings controls
  const seg = [...document.querySelectorAll('#m-cam button')];
  function setCam(v) { opts.camera = player.state.mode = v; seg.forEach(b => b.setAttribute('aria-pressed', b.dataset.v === v)); save(); }
  seg.forEach(b => b.addEventListener('click', () => { audio.tick(); setCam(b.dataset.v); }));
  setCam(opts.camera);
  const time = $('m-time'), timeOut = $('m-time-out');
  const showTime = () => { const h = Math.floor(clock.hour), m = Math.floor((clock.hour - h) * 60); timeOut.textContent = `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`; };
  time.addEventListener('input', () => { if (opts.real) return; setTime(+time.value); life.sync(); showTime(); }); // moving the clock by hand is not living through the hours in between: no bells, no missed classes
  const realRows = () => { time.disabled = $('m-flow').disabled = opts.real; time.closest('.row').classList.toggle('off', opts.real); $('m-flow').closest('.row').classList.toggle('off', opts.real); time.value = clock.hour; showTime(); };
  menu.addEventListener('toggle', realRows);
  const toggle = (id, key, apply) => { const el = $(id); el.checked = opts[key]; el.addEventListener('change', () => { opts[key] = el.checked; apply?.(el.checked); save(); audio.tick(); }); };
  toggle('m-real', 'real', v => { if (v) { setTime(dcHour()); life.sync(); } realRows(); }); realRows();
  toggle('m-flow', 'flow'); toggle('m-shadows', 'shadows', v => { shadows.on = v; opts.shadowsSet = true; }); toggle('m-sound', 'sound', v => { audio.on = v; }); toggle('m-street', 'street', v => { audio.street = v; }); toggle('m-mini', 'mini', v => $('minimap').classList.toggle('off', !v)); $('minimap').classList.toggle('off', !opts.mini);

  const info = { traffic: traffic.count, cars: cars.count, buildings: buildings.stats, trees: trees.stats, lamps: ground.lamps.length, panes: panes.length };
  installDebug({ renderer, frame, player, heightAt, info });
  Object.assign(window.toolkit, { glass, panes, pushKannon, kfly: () => kfly, drop: () => drop, honey, photos: photoKit, landmarks, tourAt: (k, t) => { shot = k % TOUR.length; shotT = t; first = false; capEl.textContent = TOUR[shot].cap; }, tour: TOUR, delivery, carjack, traffic, cars, knocked, repair, innerK: () => inK, openMap: () => toggleMap(), real: v => { opts.real = v; }, isReal: () => opts.real, skip, dcHour, nyu, swipe, doorK: () => doorK, dpr: () => dpr, pace, life, audio, THREE, takeMattress, dropHeld: () => doDrop(), rooms, clock, gpa: () => rooms.gpa(), altAction, heat, confront, confronts: () => confronts, escorts: () => opts.escorts || 0, hitAnything, ban: () => banLeft, bark, nyuId: NYU_ID, camera, buildings, endDrop, toast, chatLine, fakeOnline: () => { online ||= { count: 1, say: t => chatLine(cleanLook(opts.look).name, t, true), update() {}, relook() {}, leave() {} }; $('chat-n').textContent = 1; }, press: id => ({ 't-use': doUse, 't-hit': doHit, 't-drop': doDrop, 't-jump': () => player.jump() })[id]?.(), glass, setTime, play, panes, interior, world, action, useLift, vend, people, talk, order, street, shop, drop: () => drop, state: () => mode });

  let last = performance.now();
  renderer.setAnimationLoop(t => { const ms = t - last; frame(Math.min(0.1, ms / 1000)); last = t; if (mode === 'play' && ms < 250 && !document.hidden) pace(ms); }); // (a long gap is a tab coming back, not a slow frame)
  clearTimeout(slow);
  bar(1, '');
  body.dataset.mode = 'title';
  body.classList.add('ready');
}

main().catch(e => { console.error(e); if (!document.body.classList.contains('error')) { $('status').textContent = `Something went wrong: ${e.message}`; document.body.classList.add('error'); } });
