// vending.js: the four machines in the 1st-floor vending room. Walk up, press E, pick something; it drops into the
// tray, you grab it, and it does a little something. The fronts are drawn into canvases: names only, no logos.
import { tap } from './tap.js';
import * as THREE from 'three';
import { NO_CAST } from './shadows.js';

const can = (name, col, price = 2.25, fx = 'soda', ink = '#ffffff') => ({ name, col, price, fx, ink, shape: 'can' });
const bag = (name, col, price = 1.75, ink = '#ffffff', shape = 'bag') => ({ name, col, price, fx: 'snack', ink, shape });
// x: the machine's west edge in building coordinates, w: its width
export const MACHINES = [
  { id: 'coke', title: 'Coca-Cola', x: -3.8, w: 1.05, body: '#b81d26', ink: '#ffffff', items: [can('Coca-Cola', '#d2202b'), can('Diet Coke', '#c9ccd1', 2.25, 'soda', '#b81d26'), can('Coke Zero', '#151515'), can('Sprite', '#1f9d4d'), can('Fanta', '#f58220'), can('Water', '#3d8fd6', 1.5, 'water')] },
  { id: 'pepsi', title: 'Pepsi', x: -2.6, w: 1.05, body: '#1d4f9e', ink: '#ffffff', items: [can('Pepsi', '#1d4f9e'), can('Diet Pepsi', '#c9ccd1', 2.25, 'soda', '#1d4f9e'), can('Mountain Dew', '#8cc63f', 2.25, 'soda', '#14401c'), can('Dr Pepper', '#7a1f2b'), can('Gatorade', '#f58220', 2.75, 'water'), can('Iced Tea', '#c98a2b')] },
  { id: 'redbull', title: 'Red Bull', x: -1.4, w: 1.05, body: '#16224d', ink: '#f2c40f', items: [can('Red Bull', '#c9ccd1', 3.75, 'energy', '#16224d'), can('Sugarfree', '#8fb7e0', 3.75, 'energy', '#16224d'), can('Red Bull Zero', '#3a3f4a', 3.75, 'energy'), can('Tropical', '#f2c40f', 3.75, 'energy', '#16224d'), can('Watermelon', '#e0455a', 3.75, 'energy'), can('Blueberry', '#3d5fc9', 3.75, 'energy')] },
  { id: 'snacks', title: 'Snacks', x: -0.2, w: 1.25, body: '#2b2d33', ink: '#ffffff', glass: true, items: [bag("Lay's Classic", '#f6d21e', 1.75, '#b81d26'), bag('Doritos', '#d9331f'), bag('Cheetos', '#f08a1c', 1.75, '#1a1a1a'), bag('Snickers', '#5a3620', 1.5, '#ffffff', 'bar'), bag("M&M's", '#6b3e22', 1.5, '#f2c40f', 'bar'), bag('Skittles', '#c8102e', 1.5, '#ffffff', 'bar'), bag('Pop-Tarts', '#3d7ac9', 2.0), bag('Oreo', '#1f4fa3', 2.0), bag('Cheez-It', '#d94b1f', 1.75)] },
];
const SAY = {
  soda: n => `${n}. Cold, fizzy, and you feel a little quicker for 20 seconds.`,
  energy: n => `${n}. No wings, but you run faster and jump higher for 45 seconds.`,
  water: n => `${n}. The responsible choice. Nothing happens.`,
  snack: n => `${n}. Dinner is served.`,
  pizza: n => `${n}. Still hot. For a moment, everything is fine.`,
};
const slot = (m, k) => { const cols = 3, col = k % cols, row = Math.floor(k / cols); return [0.2 + col * (m.w - 0.4) / (cols - 1), 1.55 - row * 0.33]; }; // metres from the machine's corner

function front(m) { // the lit face of a machine, 1 px = 2 mm
  const W = Math.round((m.w - 0.1) * 500), H = 900, c = document.createElement('canvas'); c.width = W; c.height = H;
  const x = c.getContext('2d'), X = mx => (mx - 0.05) * 500, Yc = my => (1.92 - my) * 500;
  x.fillStyle = m.body; x.fillRect(0, 0, W, H);
  x.fillStyle = m.glass ? '#dfe7ec' : 'rgba(255,255,255,0.1)'; x.fillRect(22, 96, W - 44, 560);
  x.fillStyle = m.ink; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = `700 ${m.title.length > 8 ? 62 : 76}px "Avenir Next", "Helvetica Neue", Arial, sans-serif`;
  x.fillText(m.title, W / 2, 52, W - 40);
  m.items.forEach((it, k) => {
    const [sx, sy] = slot(m, k), px = X(sx), py = Yc(sy);
    x.fillStyle = 'rgba(0,0,0,0.28)'; x.fillRect(px - 62, py + 58, 124, 8);                       // shelf
    x.fillStyle = it.col;
    if (it.shape === 'can') { x.beginPath(); x.roundRect(px - 28, py - 52, 56, 108, 10); x.fill(); x.fillStyle = 'rgba(255,255,255,0.35)'; x.fillRect(px - 28, py - 52, 56, 9); }
    else if (it.shape === 'bar') { x.beginPath(); x.roundRect(px - 54, py + 6, 108, 46, 8); x.fill(); }
    else { x.beginPath(); x.roundRect(px - 44, py - 50, 88, 104, 8); x.fill(); x.fillStyle = 'rgba(255,255,255,0.25)'; x.fillRect(px - 44, py - 50, 88, 10); }
    x.fillStyle = it.ink; x.font = '700 17px "Helvetica Neue", Arial, sans-serif';
    const words = it.name.split(' '), mid = it.shape === 'bar' ? py + 29 : py + 4;
    words.forEach((w, i) => x.fillText(w, px, mid + (i - (words.length - 1) / 2) * 19, it.shape === 'can' ? 52 : 84));
    x.fillStyle = m.glass ? '#2b2d33' : 'rgba(255,255,255,0.85)'; x.font = '600 15px "Helvetica Neue", Arial, sans-serif'; x.fillText(`$${it.price.toFixed(2)}`, px, py + 78);
  });
  x.fillStyle = '#0c0c0e'; x.fillRect(W * 0.14, 760, W * 0.72, 96);                               // tray
  x.fillStyle = 'rgba(255,255,255,0.12)'; x.fillRect(W * 0.14, 760, W * 0.72, 6);
  x.fillStyle = '#17181c'; x.fillRect(W - 92, 676, 70, 66); x.fillStyle = '#7dff9a'; x.fillRect(W - 84, 684, 54, 14); // card reader
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  return tex;
}

export function createVending({ group, floorY, frontZ, origin, player, audio, toast, tween, ask }) {
  const dlg = document.getElementById('vend'), list = document.getElementById('vend-list'), title = document.getElementById('v-h');
  for (const m of MACHINES) {
    const p = new THREE.Mesh(new THREE.PlaneGeometry(m.w - 0.1, 1.8), new THREE.MeshBasicMaterial({ map: front(m) }));
    p.position.set(m.x + m.w / 2, floorY + 1.02, frontZ + 0.012); p.layers.set(NO_CAST); group.add(p);
  }
  let boostEnd = 0, sipping = false; const have = []; // what you are carrying from the machines, oldest first
  const chip = document.getElementById('hand');
  const show = () => { const it = have[0]; chip.classList.toggle('on', !!it && !sipping); if (it) document.getElementById('hand-text').textContent = `${it.shape === 'can' ? 'Drink' : 'Eat'} the ${it.name}${have.length > 1 ? `  (+${have.length - 1})` : ''}`; };
  const near = pos => { // the machine the player is standing at, if any
    if (Math.abs(pos.y - floorY) > 0.5) return null;
    const x = pos.x - origin[0], z = pos.z - origin[1];
    return z - frontZ < 1.5 && z > frontZ ? MACHINES.find(m => x > m.x - 0.15 && x < m.x + m.w + 0.15) || null : null;
  };
  async function dispense(m, k) {
    const it = m.items[k], [sx, sy] = slot(m, k);
    const geo = it.shape === 'can' ? new THREE.CylinderGeometry(0.045, 0.045, 0.16, 12) : it.shape === 'bar' ? new THREE.BoxGeometry(0.2, 0.035, 0.08) : new THREE.BoxGeometry(0.17, 0.21, 0.05);
    const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: it.col })); mesh.layers.set(NO_CAST); group.add(mesh);
    const x0 = m.x + sx, y0 = floorY + sy, z0 = frontZ + 0.03, tray = floorY + 0.3;
    audio.tick(880);
    await tween(0.35, t => mesh.position.set(x0, y0, z0 + 0.1 * t));                              // the coil pushes it forward
    await tween(0.5, t => { const f = t * t; mesh.position.set(x0 + (m.x + m.w / 2 - x0) * f, y0 + (tray - y0) * f, z0 + 0.1 + 0.03 * t); mesh.rotation.set(f * 5, 0, f * 2.4); }, false);
    audio.thud();
    await tween(0.28, t => { mesh.position.y = tray + Math.sin(t * Math.PI) * 0.07; mesh.rotation.x = 5 + t * 1.1; }, false); // one bounce in the tray
    await tween(0.3, () => {});
    const from = mesh.position.clone(), to = new THREE.Vector3();
    await tween(0.45, t => { to.set(player.pos.x - origin[0], player.pos.y + 1.15, player.pos.z - origin[1]); mesh.position.lerpVectors(from, to, t); mesh.position.y += Math.sin(t * Math.PI) * 0.25; mesh.scale.setScalar(1 - 0.5 * t); });
    group.remove(mesh); geo.dispose(); mesh.material.dispose();
    audio.tick(300); have.push(it); show();
    toast(`${it.name}, in hand. ${document.body.classList.contains('touch') ? 'Tap it' : 'Press Q'} to ${it.shape === 'can' ? 'drink' : 'eat'} it.`);
  }
  // raise it, tip it back, feel it: the arm does the work (player.js reads state.sip), the can rides in the hand
  async function consume() {
    const it = have[0]; if (!it || sipping) return;
    sipping = true; show();
    const isCan = it.shape === 'can', geo = isCan ? new THREE.CylinderGeometry(0.04, 0.04, 0.15, 12) : it.shape === 'slice' ? new THREE.CylinderGeometry(0.13, 0.13, 0.02, 3) : new THREE.BoxGeometry(0.15, 0.19, 0.045);
    const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: it.col })); mesh.layers.set(NO_CAST);
    mesh.position.set(0, -0.02, -0.05); mesh.rotation.x = isCan ? 0 : 0.3; player.limbs.hand.add(mesh);
    if (isCan) audio.fizz();
    await tween(0.45, t => { player.state.sip = t; });
    for (let k = 0; k < (isCan ? 3 : 2); k++) { audio.gulp(isCan); await tween(0.42, t => { player.state.sip = 1 + Math.sin(t * Math.PI) * 0.12; }, false); }
    await tween(0.4, t => { player.state.sip = 1 - t; });
    player.state.sip = 0; player.limbs.hand.remove(mesh); geo.dispose(); mesh.material.dispose();
    have.shift(); sipping = false; show();
    toast(SAY[it.fx](it.name));
    if (it.fx === 'energy') { player.state.boost = 1.35; player.state.jumpBoost = 1.2; boostEnd = performance.now() + 45000; }
    else if (it.fx === 'soda' && player.state.boost < 1.3) { player.state.boost = 1.14; boostEnd = performance.now() + 20000; }
  }
  tap(chip, () => consume());
  return {
    near, consume, get holding() { return have.length; },
    give(it) { have.push(it); show(); },
    // (the first thing in your hands, while you are part-way through eating it, is not there to be handed over: consume() takes it off the front when it is finished, and would take the next thing instead)
    has: fx => have.some((it, k) => it.fx === fx && !(sipping && k === 0)), // is there one of these in your hands (a pizza, say)
    take(fx) { const k = have.findIndex((it, j) => it.fx === fx && !(sipping && j === 0)); if (k < 0) return null; const it = have.splice(k, 1)[0]; show(); return it; }, // and hand it to someone
    // hit the machine: one time in six it gives something up
    hit(m) {
      if (Math.random() >= 1 / 6) { toast('It kept your dollar and your dignity.'); return false; }
      const all = m.items.map((it, k) => [it, k]), cans = all.filter(([it]) => it.shape === 'can'), from = cans.length ? cans : all;
      toast('It gave up a can. You are not proud.'); dispense(m, from[Math.floor(Math.random() * from.length)][1]); return true;
    }, // food from somewhere else (the Domino's counter)
    async open(m) {
      title.textContent = m.title;
      list.innerHTML = m.items.map((it, k) => `<button data-v="${k}"><i style="background:${it.col}"></i><span>${it.name}</span><em>$${it.price.toFixed(2)}</em></button>`).join('');
      const v = await ask(dlg);
      if (v !== null) dispense(m, +v);
    },
    update() { if (boostEnd && performance.now() > boostEnd) { boostEnd = 0; player.state.boost = 1; player.state.jumpBoost = 1; toast('The buzz wears off.'); } },
  };
}
