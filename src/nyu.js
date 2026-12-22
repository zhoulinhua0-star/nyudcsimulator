// nyu.js: the outside of 1307 L Street NW (NYU Washington, DC) and the Domino's across the street.
//
// The academic centre is a mid-block building 18 m wide: nine floors above the street and three below. Its street
// front is a glass curtain wall with frosted vertical glass fins over the dorm floors, tall storefront glazing at the
// pavement and a balcony in front of the third-floor reading room. The party walls and the rear are plain.
// Interiors are a stand-in for now (a lobby you can see into, lit rooms behind the glass); the real floor plans
// come later. Street-level panes are separate meshes so they can be broken (game.js).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { palette, paint, solidMaterial, glowMaterial, interiorMaterial } from './look.js';
import { NO_CAST } from './shadows.js';

export const NYU_ID = 'w1316393025', DOMINOS_ID = 'w48056833';
export const FLOOR_H = 3.8, FLOORS = 9;
export const VEST = { depth: 3.0, half: 2.7, door: 0.98 }; // the glass box inside the front door: how deep, half its width, half its doorway

export class Parts {
  constructor() { this.list = []; }
  box(x0, y0, z0, x1, y1, z1, col, k = 1) {
    const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0).translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
    g.deleteAttribute('uv'); this.list.push(paint(g, col, k));
  }
  add(geo, col, k = 1) { if (!geo.index) geo = geo.toNonIndexed(); geo.deleteAttribute('uv'); this.list.push(paint(geo, col, k)); }
  mesh(material) { const idx = this.list.every(g => g.index); return new THREE.Mesh(mergeGeometries(idx ? this.list : this.list.map(g => (g.index ? g.toNonIndexed() : g))), material); }
}

// A flat sign with text, drawn once into a canvas.
export function textSign(lines, w, h, { bg = '#57068c', fg = '#ffffff', font = '600 100px "Avenir Next", "Helvetica Neue", Arial, sans-serif', glow = false } = {}) {
  const c = document.createElement('canvas'); c.width = 1024; c.height = Math.round(1024 * h / w);
  const x = c.getContext('2d');
  x.fillStyle = bg; x.fillRect(0, 0, c.width, c.height);
  x.fillStyle = fg; x.textAlign = 'center'; x.textBaseline = 'middle';
  lines.forEach((l, i) => {
    x.font = l.font || font;
    if ('letterSpacing' in x) x.letterSpacing = l.spacing || '0px';
    x.fillStyle = l.fg || fg;
    x.fillText(l.text, c.width / 2, c.height * (i + 0.5) / lines.length + (l.dy || 0), c.width * 0.94);
  });
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  const mat = glow ? glowMaterial('#e9e9e9', '#ffffff', { map: tex }) : new THREE.MeshBasicMaterial({ map: tex });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
  m.layers.set(NO_CAST);
  return m;
}

const paneGeo = new THREE.BoxGeometry(1, 1, 1);
// One breakable pane: a thin glass box in world space. `n` is +1 if it faces south (+z), -1 if it faces north.
function pane(group, panes, glass, x0, x1, y0, y1, z, n, place, extra = {}) {
  const mesh = new THREE.Mesh(paneGeo, glass);
  mesh.scale.set(x1 - x0, y1 - y0, 0.035); mesh.position.set((x0 + x1) / 2, (y0 + y1) / 2, z);
  mesh.layers.set(NO_CAST); mesh.renderOrder = 2;
  group.add(mesh);
  panes.push({ mesh, x0, x1, y0, y1, z, n, place, broken: false, ...extra });
}

export function buildNYU(rec, panes) {
  const [bx0, bz0, bx1, bz1] = rec.box, cx = (bx0 + bx1) / 2, cz = (bz0 + bz1) / 2;
  const W = (bx1 - bx0) / 2 - 0.04, D = (bz1 - bz0) / 2 - 0.04, H = FLOORS * FLOOR_H, Y = i => i * FLOOR_H + 0.05;
  const group = new THREE.Group(); group.position.set(cx, 0, cz); group.name = 'nyu';
  const S = new Parts(), { stone, metal } = palette, IN = W - 0.3;

  // party walls, rear wall, roof, parapet, penthouse
  S.box(-W, -0.6, -D, -IN, H + 1.0, D, stone); S.box(IN, -0.6, -D, W, H + 1.0, D, stone);
  S.box(-IN, -0.6, -D, IN, H + 1.0, -D + 0.3, stone, 0.94);
  S.box(-IN, H - 0.3, -D + 0.3, IN, H, D, palette.roof); S.box(-IN, H, D - 0.3, IN, H + 1.0, D, metal);
  S.box(-5, H, -D + 2, 5, H + 3.2, -D + 11, '#8e9196');
  for (let i = 1; i < FLOORS; i++) for (const x of [-6.3, -3.6, 3.6, 6.3]) // rear windows, dark and a touch proud
    S.box(x - 0.8, Y(i) + 0.9, -D - 0.03, x + 0.8, Y(i) + 2.5, -D, palette.glass);
  // floor slabs and the dark spandrel band at each floor line on the street front
  S.box(-IN, -0.5, D - 0.25, IN, Y(0), D, metal);
  for (let i = 1; i < FLOORS; i++) S.box(-IN, Y(i) - 0.55, D - 0.25, IN, Y(i) + 0.05, D, metal);
  // mullions: 9 storefront bays at the street (the middle one is the door), 8 bays above
  const bays = i => (i === 0 ? 9 : 8), bw = i => 2 * IN / bays(i), top = i => Y(i + 1) - 0.55;
  for (let i = 0; i < FLOORS; i++) for (let k = 0; k <= bays(i); k++) {
    const x = -IN + k * bw(i);
    S.box(x - 0.045, Y(i), D - 0.16, x + 0.045, top(i), D, i < 2 ? metal : '#aeb3b8');
  }
  S.box(-bw(0) / 2, 2.5, D - 0.16, bw(0) / 2, 2.62, D, metal);                               // door head
  S.box(-1.9, 2.7, D, 1.9, 2.8, D + 1.1, metal);                                            // entrance canopy
  S.box(-IN, Y(2) - 0.28, D, IN, Y(2) - 0.02, D + 1.4, '#c9c6be');                           // reading-room balcony
  for (const x of [-IN + 0.6, IN - 0.6]) S.box(x - 0.035, Y(2) + 1.5, D + 0.56, x + 0.035, Y(2) + 6.2, D + 1.3, palette.nyu); // banners
  const shell = S.mesh(solidMaterial()); group.add(shell);

  // frosted glass fins over the dorm floors: they glow softly by day and are lit at night
  const F = new Parts();
  for (let k = 0; k <= 8; k++) { const x = -IN + k * bw(1); F.box(x - 0.03, Y(3) - 0.3, D, x + 0.03, H + 0.7, D + 0.55, '#ffffff'); }
  const fins = F.mesh(glowMaterial(palette.fin, '#bcd3ff', { vertexColors: true })); fins.layers.set(NO_CAST); group.add(fins);

  // seen through the glass from the street when a floor's real interior is not loaded: lit rooms, one mesh a floor
  const roomMat = glowMaterial('#7c7a75', '#ffd9a0', { vertexColors: true }), backdrops = [];
  for (let i = 1; i < FLOORS; i++) {
    const R = new Parts();
    for (let k = 0; k < 4; k++) R.box(-IN + k * IN / 2, Y(i), D - 3.2, -IN + (k + 1) * IN / 2, top(i) + 0.05, D - 3.0, '#ffffff', 0.45 + 0.55 * (((i * 7 + k * 13) % 10) / 10));
    const m = R.mesh(roomMat); m.layers.set(NO_CAST); group.add(m); backdrops[i] = m;
  }
  const sign = textSign([{ text: 'NYU  WASHINGTON, DC', spacing: '10px' }], 5.6, 0.5, { font: '600 62px "Avenir Next", "Helvetica Neue", Arial, sans-serif', glow: true });
  sign.position.set(0, 3.62, D + 0.012); group.add(sign);

  // glass: the upper curtain wall and the balcony rail are one mesh; street-level panes are breakable
  const glass = glowMaterial('#a9cbe0', '#27324a', { transparent: true, opacity: 0.42, depthWrite: false, side: THREE.DoubleSide, opacityDayNight: [0.42, 0.22] });
  const G = new Parts();
  G.box(-IN, Y(2), D + 1.34, IN, Y(2) + 1.05, D + 1.37, '#ffffff');
  for (const x of [-IN, IN - 0.03]) G.box(x, Y(2), D, x + 0.03, Y(2) + 1.05, D + 1.37, '#ffffff');
  const rail = G.mesh(glass); rail.layers.set(NO_CAST); rail.renderOrder = 2; group.add(rail);
  const world = new THREE.Group(); world.name = 'nyu-panes';
  const z = cz + D - 0.085;
  for (let i = 0; i < FLOORS; i++) for (let k = 0; k < bays(i); k++) {
    const x0 = cx - IN + k * bw(i) + 0.045, x1 = cx - IN + (k + 1) * bw(i) - 0.045, level = { level: i };
    if (i === 0 && k === 4) { // double doors (they open with a card), then the transom above
      pane(world, panes, glass, x0, (x0 + x1) / 2 - 0.02, 0.08, 2.5, z, 1, 'the front door of 1307 L Street', { level: 0, door: true });
      pane(world, panes, glass, (x0 + x1) / 2 + 0.02, x1, 0.08, 2.5, z, 1, 'the front door of 1307 L Street', { level: 0, door: true });
      pane(world, panes, glass, x0, x1, 2.62, top(0), z, 1, '1307 L Street', { level: 0, high: true });
    } else pane(world, panes, glass, x0, x1, Y(i) + 0.03, top(i), z, 1, i === 2 ? 'the reading room' : '1307 L Street', level);
  }
  // the vestibule: a second wall of glass three metres in, with its own pair of doors. These open by themselves.
  const zi = cz + D - 0.33 - VEST.depth;
  pane(world, panes, glass, cx - VEST.half + 0.06, cx - VEST.door - 0.03, 0.08, 2.5, zi, 1, 'the vestibule of 1307 L Street', { level: 0 });
  pane(world, panes, glass, cx - VEST.door, cx - 0.02, 0.08, 2.5, zi, 1, 'the inner door of 1307 L Street', { level: 0, door: true, inner: true });
  pane(world, panes, glass, cx + 0.02, cx + VEST.door, 0.08, 2.5, zi, 1, 'the inner door of 1307 L Street', { level: 0, door: true, inner: true });
  pane(world, panes, glass, cx + VEST.door + 0.03, cx + VEST.half - 0.06, 0.08, 2.5, zi, 1, 'the vestibule of 1307 L Street', { level: 0 });
  return { group, panes: world, centre: [cx, cz], front: [cx, cz + D], inner: [cx, zi], height: H, W, D, IN, bays, bw, backdrops };
}

// The Domino's across L Street: a storefront on the north face of the building opposite the entrance, and a real
// room behind it. The doorway is the east bay. Returns what the world needs to let the player in (game.js).
export function buildDominos(rec, panes, faceX) {
  const [, z0, x1] = rec.box, zf = z0 - 0.02, xa = Math.min(faceX + 5, x1 - 0.6) - 11.4, xb = xa + 11.4, zb = zf + 7.2, CH = 3.0;
  const group = new THREE.Group(); group.name = 'dominos';
  const S = new Parts(), blue = '#0b5fa5', dark = palette.metal, n = 5, bw = (xb - xa) / n, door = [xb - bw + 0.06, xb - 0.06];
  S.box(xa, 0, zf - 0.5, xb - bw, 0.3, zf, '#6f6b66');              // sill under the windows
  S.box(xa, 3.0, zf - 0.62, xb, 4.0, zf + 0.3, blue);               // sign band
  S.box(xa, 2.93, zf - 0.66, xb, 3.0, zf, '#d3202f');               // red stripe
  for (let k = 0; k <= n; k++) S.box(xa + k * bw - 0.06, 0, zf - 0.5, xa + k * bw + 0.06, 3.0, zf, dark);
  S.box(door[0], 2.2, zf - 0.5, door[1], 2.93, zf - 0.4, dark);
  group.add(S.mesh(solidMaterial()));
  // the room: tile floor, walls, ceiling with lights, the counter, ovens behind it, a couple of tables
  const R = new Parts(), ix0 = xa + 0.1, ix1 = xb - 0.1, cz0 = zf + 4.3, cz1 = zf + 5.0, cx0 = xa + 1.2, cx1 = xb - 2.4;
  R.box(ix0, 0, zf - 0.02, ix1, 0.012, zb, '#cfc9bc'); for (let k = 0; k < 12; k++) R.box(ix0, 0.012, zf + k * 0.6, ix1, 0.014, zf + k * 0.6 + 0.02, '#b9b3a6');
  R.box(ix0, 0, zb, ix1, CH, zb + 0.1, '#e9e4d8'); R.box(ix0 - 0.1, 0, zf, ix0, CH, zb, '#e9e4d8'); R.box(ix1, 0, zf, ix1 + 0.1, CH, zb, '#e9e4d8'); R.box(ix0, CH, zf, ix1, CH + 0.1, zb, '#f4f3ef');
  R.box(ix0, 0, zb - 0.02, ix1, 1.1, zb, blue); R.box(ix0, 1.1, zb - 0.02, ix1, 1.16, zb, '#d3202f');
  for (let x = xa + 1.6; x < xb - 1; x += 2.9) for (const z of [zf + 1.8, zf + 5.2]) R.box(x - 0.6, CH - 0.03, z - 0.14, x + 0.6, CH - 0.004, z + 0.14, '#ffffff', 1.7);
  R.box(cx0, 0, cz0, cx1, 1.0, cz1, '#d9d4c8'); R.box(cx0 - 0.03, 1.0, cz0 - 0.04, cx1 + 0.03, 1.05, cz1 + 0.04, '#3a3d44'); R.box(cx0, 0.1, cz0 - 0.012, cx1, 0.9, cz0, blue);
  R.box(cx1 - 1.0, 1.05, cz0 + 0.15, cx1 - 0.55, 1.38, cz1 - 0.15, '#2b2d33'); R.box(cx1 - 0.98, 1.2, cz0 + 0.13, cx1 - 0.57, 1.36, cz0 + 0.15, '#7dff9a', 1.5); // the till
  for (let k = 0; k < 2; k++) { const x = cx0 + 0.6 + k * 2.3; R.box(x, 0, zb - 0.95, x + 1.9, 1.9, zb - 0.1, '#aeb4ba'); R.box(x + 0.15, 0.95, zb - 0.97, x + 1.75, 1.35, zb - 0.95, '#1c1d22'); R.box(x + 0.15, 1.0, zb - 0.975, x + 1.75, 1.3, zb - 0.97, '#ff9a3d', 1.3); } // ovens, glowing
  for (let k = 0; k < 5; k++) R.box(cx0 + 0.3 + (k % 3) * 0.05, 1.05 + k * 0.045, cz0 + 0.12, cx0 + 0.75 + (k % 3) * 0.05, 1.09 + k * 0.045, cz1 - 0.13, k % 2 ? '#f1eee6' : '#e6e2d8'); // a stack of boxes
  const blocks = [[cx0, cz0, cx1, cz1], [cx0, zb - 0.95, cx0 + 4.8, zb]];
  for (const x of [xa + 1.5, xa + 3.9]) { R.box(x - 0.45, 0.7, zf + 1.4, x + 0.45, 0.74, zf + 2.3, '#8a6f4d'); R.box(x - 0.03, 0, zf + 1.82, x + 0.03, 0.7, zf + 1.88, dark); blocks.push([x - 0.45, zf + 1.4, x + 0.45, zf + 2.3]);
    for (const dx of [-0.8, 0.8]) { R.box(x + dx - 0.2, 0.42, zf + 1.65, x + dx + 0.2, 0.47, zf + 2.05, '#d3202f'); R.box(x + dx - 0.03, 0, zf + 1.82, x + dx + 0.03, 0.42, zf + 1.88, dark); } }
  const room = R.mesh(interiorMaterial()); room.layers.set(NO_CAST); group.add(room);
  const sign = textSign([{ text: "Domino's Pizza" }], 6.4, 0.82, { bg: blue, font: '700 120px "Helvetica Neue", Arial, sans-serif', glow: true });
  sign.position.set((xa + xb) / 2, 3.5, zf - 0.635); sign.rotation.y = Math.PI; group.add(sign);
  const menu = textSign([{ text: 'PEPPERONI  7.99      CHEESE  6.99' }, { text: 'WINGS  8.99      BREAD TWISTS  5.99' }], 5.6, 0.9, { bg: '#1c1d22', font: '600 64px "Helvetica Neue", Arial, sans-serif' });
  menu.position.set((cx0 + cx1) / 2, 2.35, zb - 0.03); menu.rotation.y = Math.PI; group.add(menu);
  const open = textSign([{ text: 'OPEN' }], 0.7, 0.3, { bg: '#d3202f', font: '700 300px "Helvetica Neue", Arial, sans-serif', glow: true });
  open.position.set((door[0] + door[1]) / 2, 2.56, zf - 0.51); open.rotation.y = Math.PI; group.add(open);
  const glass = glowMaterial('#a9cbe0', '#3a4458', { transparent: true, opacity: 0.4, depthWrite: false, side: THREE.DoubleSide, opacityDayNight: [0.4, 0.18] });
  for (let k = 0; k < n - 1; k++) pane(group, panes, glass, xa + k * bw + 0.06, xa + (k + 1) * bw - 0.06, 0.3, 2.93, zf - 0.42, -1, "Domino's");
  return { group, blocker: [xa, zf - 0.62, xb - bw + 0.06, zf + 0.25],
    shop: { id: rec.id, x0: ix0, x1: ix1, zf, z1: zb, door, blocks, panes: panes.filter(g => g.place === "Domino's"), ceiling: CH, cut: [xa - 0.05, zf - 0.3, xb + 0.05, zb + 0.05], till: [cx1 - 0.8, cz0 - 0.9], staff: [cx1 - 1.4, cz1 + 0.75] } };
}
