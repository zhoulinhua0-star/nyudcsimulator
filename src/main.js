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
import { createPlayer, makePerson } from './player.js';
import { buildInterior, FLOOR_LIST, label } from './interior.js';
import { createWorld, createAudio, createGlass } from './game.js';
import { buildNYU, buildDominos, NYU_ID, DOMINOS_ID } from './nyu.js';
import { installDebug } from './debug.js';
import { clock, setTime, tickLook } from './look.js';
import { toPts, inside, area } from './geom.js';

const $ = id => document.getElementById(id);
const bar = (p, text) => { $('bar').style.transform = `scaleX(${p})`; if (text) $('status').textContent = text; };
const tick = () => new Promise(r => setTimeout(r, 0));
const fail = msg => { $('status').textContent = msg; document.body.classList.add('error'); throw new Error(msg); };
const ease = t => t * t * (3 - 2 * t);
const coarse = matchMedia('(pointer: coarse)').matches;

const saved = (() => { try { return JSON.parse(localStorage.getItem('nyudc') || '{}'); } catch { return {}; } })();
const opts = { camera: 'auto', shadows: !coarse, sound: true, flow: true, ...saved };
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
  renderer.setPixelRatio(Math.min(devicePixelRatio, coarse ? 1.5 : 2));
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
  scene.add(buildings.group, nyu.group, nyu.panes, interior.group, buildTerrain(field, ground.texture, ground.lampTexture, interior.hole));
  const guard = makePerson({ top: '#1f2a44', legs: '#161a24', hair: '#3a3a3a', pack: '#1f2a44' }); // the guard at the front desk
  guard.group.position.set(5.5, interior.Y(0), 9.6); guard.group.rotation.y = Math.PI * 0.85; guard.limbs.legL.rotation.x = guard.limbs.legR.rotation.x = -1.5; guard.body.position.y = -0.32;
  interior.levels[0].group.add(guard.group);
  if (dominos) scene.add(dominos.group);

  bar(0.8, 'Trees, lamps and sky'); await tick();
  const trees = buildTrees(data, heightAt, buildings, ground), sky = buildSky();
  scene.add(trees.group, sky.mesh, buildLamps(ground.lamps));
  const shadows = createShadows(renderer, scene);
  shadows.on = opts.shadows;

  const world = createWorld({ heightAt, buildings, blockers: dominos ? [dominos.blocker] : [], interior, skipId: NYU_ID });
  const player = createPlayer({ camera, dom: canvas, world });
  scene.add(player.rig);
  world.focus = player.pos;
  const audio = createAudio(); audio.on = opts.sound;
  const spawn = () => { player.go(nyu.front[0], nyu.front[1] + 5.5, 0.6); player.look(0, -0.02); player.state.yaw = 0; };
  spawn();
  player.state.mode = opts.camera;

  // ---- HUD
  let toastAt = 0;
  const toast = text => { $('toast').textContent = text; $('toast').classList.add('on'); toastAt = performance.now(); };
  const glass = createGlass({ scene, panes, player, audio, world, interior, onBreak: (g, n) => { $('stat-glass').textContent = n; $('stats').classList.add('on'); toast(n === 1 ? `First window down at ${g.place}.` : `${n} windows. ${g.place} will remember this.`); } });

  // ---- things to do with E: the front door, the elevators, mattresses
  const doors = panes.filter(g => g.door), loose = new THREE.Group(), tmp = new THREE.Vector3();
  scene.add(loose);
  let held = null, stolen = 0, where = { inside: false, level: 0 }, busy = false;
  const atDoor = () => { const p = player.pos; return doors.some(g => !g.broken) && Math.abs(p.x - nyu.front[0]) < 1.6 && Math.abs(p.z - nyu.front[1]) < 2.0 && p.y < 1; };
  const nearMattress = () => {
    let best = null, bd = 1.8;
    for (const m of interior.mattresses) { if (m.held || !m.mesh.parent?.visible) continue; m.mesh.getWorldPosition(tmp); const d = Math.hypot(tmp.x - player.pos.x, tmp.z - player.pos.z); if (d < bd && Math.abs(tmp.y - player.pos.y) < 1.4) { bd = d; best = m; } }
    return best;
  };
  const action = () => { // what E would do right now: [label, function]
    if (busy) return null;
    if (interior.atLift(player.pos)) return ['Call the elevator', openLift];
    if (atDoor()) return ['Swipe your card', () => { for (const g of doors) { g.broken = true; g.mesh.visible = false; } audio.ding(); toast('Card accepted. Welcome back.'); }];
    if (held) return ['Put the mattress down', () => {
      const m = held, yaw = player.state.yaw, x = player.pos.x - Math.sin(yaw) * 1.25, z = player.pos.z - Math.cos(yaw) * 1.25, y = world.groundAt(x, z, player.pos.y + 0.3) + 0.11;
      const inside = interior.isInside({ x, z }), parent = inside ? interior.levels[interior.levelOf(y)].group : loose;
      parent.add(m.mesh); m.mesh.position.set(inside ? x - nyu.centre[0] : x, y, inside ? z - nyu.centre[1] : z); m.mesh.rotation.set(0, yaw, 0);
      m.held = false; held = null; player.state.carry = false; player.state.slow = 1; audio.thud();
    }];
    const m = nearMattress();
    if (m) return ['Take the mattress', () => {
      player.rig.add(m.mesh); m.mesh.position.set(0, 2.06, 0.1); m.mesh.rotation.set(0, 0, 0); m.held = true; held = m; player.state.carry = true; player.state.slow = 0.8;
      if (!m.taken) { m.taken = true; stolen++; $('stat-beds').textContent = stolen; $('stats').classList.add('on'); toast(stolen === 1 ? 'One mattress, liberated.' : `${stolen} mattresses. Someone is sleeping on the floor tonight.`); }
      audio.tick(300);
    }];
    return null;
  };
  const lift = $('lift'), fade = $('fade');
  function openLift() { if (lift.open) return; busy = true; player.state.active = false; document.exitPointerLock?.(); [...lift.querySelectorAll('button[data-i]')].forEach(b => b.setAttribute('aria-current', +b.dataset.i === where.level)); lift.showModal(); audio.tick(); }
  function ride(i) {
    lift.close(); fade.classList.add('on'); audio.tick(700);
    setTimeout(() => {
      const [x, y, z] = interior.liftSpot(i); player.pos.set(x, y, z); player.vel.set(0, 0, 0); player.state.vy = 0; player.look(Math.PI / 2, -0.05); player.state.yaw = Math.PI / 2;
      audio.ding(); fade.classList.remove('on'); busy = false; player.state.active = true; lock();
      toast(i === 8 ? 'Floor 9. You are not supposed to be here.' : `Floor ${label(i)} · ${FLOOR_LIST.find(f => f.i === i).about}`);
    }, 520);
  }
  $('lift-list').innerHTML = FLOOR_LIST.map(f => `<button data-i="${f.i}"><b>${f.label}</b><span>${f.about}</span></button>`).join('');
  $('lift-list').addEventListener('click', e => { const b = e.target.closest('button[data-i]'); if (b) ride(+b.dataset.i); });
  lift.addEventListener('close', () => { if (busy && !fade.classList.contains('on')) { busy = false; player.state.active = true; lock(); } });
  lift.addEventListener('click', e => { if (e.target === lift) lift.close(); });
  const named = data.areas.filter(a => a.name).map(a => ({ name: a.name, rings: a.rings.map(toPts) })).map(a => ({ ...a, size: Math.abs(area(a.rings[0])) })).sort((a, b) => a.size - b.size);
  let placeAt = 0, placeName = '';
  const place = t => {
    if (t - placeAt < 250) return; placeAt = t;
    const p = player.pos, d = Math.hypot(p.x - nyu.front[0], p.z - nyu.front[1]);
    const name = where.inside ? `${label(where.level)} · ${interior.roomAt(p) || 'NYU Washington, DC'}` : d < 9 ? 'NYU Washington, DC · 1307 L Street NW' : named.find(a => inside(a.rings, p.x, p.z))?.name || buildings.grid.at(p.x, p.z + 0).find(b => b.name && Math.hypot((b.box[0] + b.box[2]) / 2 - p.x, (b.box[1] + b.box[3]) / 2 - p.z) < 30)?.name || '';
    if (name !== placeName) { placeName = name; $('place').classList.toggle('on', !!name); if (name) $('place').textContent = name; }
    const act = mode === 'play' && action(), hit = !act && mode === 'play' && (glass.target() ? 'Break the glass' : interior.bagNear(p) ? 'Hit the bag' : '');
    $('prompt').classList.toggle('on', !!(act || hit));
    if (act || hit) { $('prompt-key').textContent = act ? 'E' : 'F'; $('prompt-text').textContent = act ? act[0] : hit; }
    if (performance.now() - toastAt > 3200) $('toast').classList.remove('on');
    const h = Math.floor(clock.hour), m = Math.floor((clock.hour - h) * 60);
    $('clock').textContent = `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
  };

  const resize = () => {
    const w = innerWidth || 1280, h = innerHeight || 800;
    renderer.setSize(w, h); camera.aspect = w / h; camera.updateProjectionMatrix();
  };
  addEventListener('resize', resize); resize();

  // ---- title flyover, then a smooth hand-over to the player's camera
  let mode = 'title', blend = 0, orbit = 0.6;
  const flyPos = new THREE.Vector3(), flyQuat = new THREE.Quaternion(), look = new THREE.Vector3(nyu.centre[0], nyu.height * 0.5, nyu.centre[1] + 8);
  const fly = dt => {
    orbit += dt * 0.045;
    const a = Math.sin(orbit) * 0.95, r = 84 + Math.cos(orbit * 0.7) * 10; // sweeps back and forth across the street front, above the roofs opposite
    camera.position.set(look.x + Math.sin(a) * r, 44 + Math.sin(orbit * 0.5) * 7, look.z + Math.cos(a) * r);
    camera.lookAt(look);
    if (camera.fov !== 50) { camera.fov = 50; camera.updateProjectionMatrix(); }
  };
  const frame = dt => {
    if (opts.flow) setTime(clock.hour + dt * 24 / 1200); // a full day in 20 minutes
    tickLook();
    if (mode === 'title') { player.update(0.0001); fly(dt); }
    else {
      player.update(dt);
      if (blend < 1) { blend = Math.min(1, blend + dt / 1.9); const e = ease(blend); camera.position.lerpVectors(flyPos, camera.position, e); camera.quaternion.slerpQuaternions(flyQuat, camera.quaternion, e); }
    }
    const fc = window.toolkit?.freeCam;
    if (fc) { camera.position.set(...fc.pos); camera.lookAt(...fc.at); }
    where = interior.update(player.pos, Math.min(dt, 0.05));
    glass.update(Math.min(dt, 0.05));
    sky.update(camera.position); trees.update(camera.position);
    shadows.update(mode === 'title' ? look : player.pos);
    place(performance.now());
    renderer.render(scene, camera);
  };

  // ---- menus
  const menu = $('menu'), body = document.body;
  const lock = () => { if (!coarse) canvas.requestPointerLock?.()?.catch?.(() => {}); };
  const play = () => {
    audio.unlock(); audio.tick(660);
    if (mode === 'title') { flyPos.copy(camera.position); flyQuat.copy(camera.quaternion); blend = 0; mode = 'play'; }
    player.state.active = true; body.dataset.mode = 'play';
    if (menu.open) menu.close();
    lock();
  };
  const openMenu = () => { if (menu.open || lift.open || busy) return; player.state.active = false; document.exitPointerLock?.(); menu.dataset.from = mode; $('m-resume').textContent = mode === 'title' ? 'Done' : 'Resume'; menu.showModal(); };
  $('b-play').addEventListener('click', play);
  $('b-settings').addEventListener('click', () => { audio.unlock(); audio.tick(); openMenu(); });
  $('m-resume').addEventListener('click', () => { if (mode === 'title') { audio.tick(); menu.close(); } else play(); });
  $('m-title').addEventListener('click', () => { audio.tick(440); menu.close(); mode = 'title'; body.dataset.mode = 'title'; spawn(); });
  menu.addEventListener('close', () => { if (mode === 'play' && !player.state.active) play(); });
  menu.addEventListener('click', e => { if (e.target === menu) menu.close(); }); // click the backdrop to close
  document.addEventListener('pointerlockchange', () => { if (!document.pointerLockElement && mode === 'play' && player.state.active && !coarse) openMenu(); });
  canvas.addEventListener('click', () => { if (mode === 'play' && !menu.open && !coarse && document.pointerLockElement !== canvas) { player.state.active = true; lock(); } });
  canvas.addEventListener('mousedown', e => { if (e.button === 0 && document.pointerLockElement === canvas && mode === 'play') glass.hit(); });
  const cycle = () => { const order = ['auto', 'third', 'first']; setCam(order[(order.indexOf(opts.camera) + 1) % 3]); toast(`Camera: ${{ auto: 'auto', third: 'third person', first: 'first person' }[opts.camera]}`); };
  addEventListener('keydown', e => {
    if (e.repeat || menu.open || lift.open || mode !== 'play') return;
    if (e.code === 'KeyF') glass.hit();
    else if (e.code === 'KeyE') action()?.[1]();
    else if (e.code === 'KeyV') cycle();
    else if (e.code === 'KeyM' || e.code === 'KeyP') openMenu();
  });
  $('t-hit').addEventListener('click', () => glass.hit());
  $('t-use').addEventListener('click', () => action()?.[1]());
  $('t-jump').addEventListener('click', () => player.jump());
  $('t-menu').addEventListener('click', openMenu);
  $('t-cam').addEventListener('click', cycle);

  // settings controls
  const seg = [...document.querySelectorAll('#m-cam button')];
  function setCam(v) { opts.camera = player.state.mode = v; seg.forEach(b => b.setAttribute('aria-pressed', b.dataset.v === v)); save(); }
  seg.forEach(b => b.addEventListener('click', () => { audio.tick(); setCam(b.dataset.v); }));
  setCam(opts.camera);
  const time = $('m-time'), timeOut = $('m-time-out');
  const showTime = () => { const h = Math.floor(clock.hour), m = Math.floor((clock.hour - h) * 60); timeOut.textContent = `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`; };
  time.addEventListener('input', () => { setTime(+time.value); showTime(); });
  menu.addEventListener('toggle', () => { time.value = clock.hour; showTime(); });
  const toggle = (id, key, apply) => { const el = $(id); el.checked = opts[key]; el.addEventListener('change', () => { opts[key] = el.checked; apply?.(el.checked); save(); audio.tick(); }); };
  toggle('m-flow', 'flow'); toggle('m-shadows', 'shadows', v => { shadows.on = v; }); toggle('m-sound', 'sound', v => { audio.on = v; });

  const info = { buildings: buildings.stats, trees: trees.stats, lamps: ground.lamps.length, panes: panes.length };
  installDebug({ renderer, frame, player, heightAt, info });
  Object.assign(window.toolkit, { glass, setTime, play, panes, interior, world, action, ride, state: () => mode });

  let last = performance.now();
  renderer.setAnimationLoop(t => { frame(Math.min(0.1, (t - last) / 1000)); last = t; });
  clearTimeout(slow);
  bar(1, '');
  body.dataset.mode = 'title';
  body.classList.add('ready');
}

main().catch(e => { console.error(e); if (!document.body.classList.contains('error')) { $('status').textContent = `Something went wrong: ${e.message}`; document.body.classList.add('error'); } });
