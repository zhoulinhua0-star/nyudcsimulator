// nyu.js: the outside of 1307 L Street NW (NYU Washington, DC) and the Domino's across the street.
//
// The academic centre is a mid-block building 18 m wide: nine floors above the street and three below. Its street
// front is a glass curtain wall with frosted vertical glass fins over the dorm floors, tall storefront glazing at the
// pavement and a balcony in front of the third-floor reading room. The party walls and the rear are plain.
// Interiors are a stand-in for now (a lobby you can see into, lit rooms behind the glass); the real floor plans
// come later. Street-level panes are separate meshes so they can be broken (game.js).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { palette, paint, solidMaterial, glowMaterial } from './look.js';
import { NO_CAST } from './shadows.js';

export const NYU_ID = 'w1316393025', DOMINOS_ID = 'w48056833';
export const FLOOR_H = 3.8, FLOORS = 9;

class Parts {
  constructor() { this.list = []; }
  box(x0, y0, z0, x1, y1, z1, col, k = 1) {
    const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0).translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
    g.deleteAttribute('uv'); this.list.push(paint(g, col, k));
  }
  mesh(material) { return new THREE.Mesh(mergeGeometries(this.list), material); }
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
function pane(group, panes, glass, x0, x1, y0, y1, z, n, place) {
  const mesh = new THREE.Mesh(paneGeo, glass);
  mesh.scale.set(x1 - x0, y1 - y0, 0.035); mesh.position.set((x0 + x1) / 2, (y0 + y1) / 2, z);
  mesh.layers.set(NO_CAST); mesh.renderOrder = 2;
  group.add(mesh);
  panes.push({ mesh, x0, x1, y0, y1, z, n, place, broken: false });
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
  S.box(-IN, -0.3, -D + 0.3, IN, Y(0), D, '#8a8780');
  for (let i = 1; i < FLOORS; i++) { S.box(-IN, Y(i) - 0.5, -D + 0.3, IN, Y(i), D - 0.25, '#bdb9b0'); S.box(-IN, Y(i) - 0.55, D - 0.25, IN, Y(i) + 0.05, D, metal); }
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

  // what you see through the glass: a lobby at street level, rooms above (each floor its own brightness)
  const R = new Parts();
  for (let i = 1; i < FLOORS; i++) for (let k = 0; k < 4; k++) {
    const v = 0.45 + 0.55 * (((i * 7 + k * 13) % 10) / 10);
    R.box(-IN + k * IN / 2, Y(i), D - 3.2, -IN + (k + 1) * IN / 2, top(i) + 0.05, D - 3.0, '#ffffff', v);
  }
  R.box(-IN, Y(0), D - 9.2, IN, top(0) + 0.05, D - 9.0, '#ffffff', 0.8);                     // lobby back wall
  R.box(-6.5, Y(0), D - 6.4, -2.6, 1.15, D - 5.5, '#ffffff', 0.5);                           // front desk
  R.box(4.6, Y(0), D - 8.9, 7.8, 1.95, D - 8.2, '#ffffff', 0.42);                            // vending machines
  const rooms = R.mesh(glowMaterial('#7c7a75', '#ffd9a0', { vertexColors: true })); rooms.layers.set(NO_CAST); group.add(rooms);
  const wall = textSign([{ text: 'NYU', font: '700 260px "Avenir Next", "Helvetica Neue", Arial, sans-serif' }, { text: 'WASHINGTON, DC', font: '500 84px "Avenir Next", "Helvetica Neue", Arial, sans-serif', spacing: '14px', dy: -40 }], 5, 2.2, { glow: true });
  wall.position.set(0, 2.0, D - 8.98); group.add(wall);
  const sign = textSign([{ text: 'NYU  WASHINGTON, DC', spacing: '10px' }], 5.6, 0.5, { font: '600 62px "Avenir Next", "Helvetica Neue", Arial, sans-serif', glow: true });
  sign.position.set(0, 3.62, D + 0.012); group.add(sign);

  // glass: the upper curtain wall and the balcony rail are one mesh; street-level panes are breakable
  const glass = glowMaterial('#a9cbe0', '#27324a', { transparent: true, opacity: 0.42, depthWrite: false, side: THREE.DoubleSide, opacityDayNight: [0.42, 0.22] });
  const G = new Parts();
  for (let i = 1; i < FLOORS; i++) for (let k = 0; k < 8; k++) G.box(-IN + k * bw(i) + 0.045, Y(i) + 0.05, D - 0.1, -IN + (k + 1) * bw(i) - 0.045, top(i), D - 0.07, '#ffffff');
  G.box(-IN, Y(2), D + 1.34, IN, Y(2) + 1.05, D + 1.37, '#ffffff');
  for (const x of [-IN, IN - 0.03]) G.box(x, Y(2), D, x + 0.03, Y(2) + 1.05, D + 1.37, '#ffffff');
  const upper = G.mesh(glass); upper.layers.set(NO_CAST); upper.renderOrder = 2; group.add(upper);
  const world = new THREE.Group(); world.name = 'nyu-panes';
  for (let k = 0; k < 9; k++) {
    const x0 = cx - IN + k * bw(0) + 0.045, x1 = cx - IN + (k + 1) * bw(0) - 0.045, z = cz + D - 0.085;
    if (k === 4) { // double doors, then the transom above
      pane(world, panes, glass, x0, (x0 + x1) / 2 - 0.02, 0.08, 2.5, z, 1, 'the front door of 1307 L Street');
      pane(world, panes, glass, (x0 + x1) / 2 + 0.02, x1, 0.08, 2.5, z, 1, 'the front door of 1307 L Street');
      pane(world, panes, glass, x0, x1, 2.62, top(0), z, 1, '1307 L Street');
    } else pane(world, panes, glass, x0, x1, 0.08, top(0), z, 1, '1307 L Street');
  }
  return { group, panes: world, centre: [cx, cz], front: [cx, cz + D], height: H };
}

// The Domino's across L Street: a storefront on the north face of the building opposite the entrance.
export function buildDominos(rec, panes, faceX) {
  const [, z0, x1] = rec.box, zf = z0 - 0.02, xa = Math.min(faceX + 5, x1 - 0.6) - 11.4, xb = xa + 11.4;
  const group = new THREE.Group(); group.name = 'dominos';
  const S = new Parts(), blue = '#0b5fa5', dark = palette.metal;
  S.box(xa, 0, zf - 0.5, xb, 0.3, zf, '#6f6b66');                    // sill
  S.box(xa, 3.0, zf - 0.62, xb, 4.0, zf, blue);                     // sign band
  S.box(xa, 2.93, zf - 0.66, xb, 3.0, zf, '#d3202f');               // red stripe
  const n = 5, bw = (xb - xa) / n;
  for (let k = 0; k <= n; k++) S.box(xa + k * bw - 0.06, 0.3, zf - 0.5, xa + k * bw + 0.06, 3.0, zf, dark);
  group.add(S.mesh(solidMaterial()));
  const R = new Parts();
  R.box(xa, 0.3, zf - 0.06, xb, 3.0, zf - 0.02, '#ffffff', 0.9);    // the shop behind the glass
  R.box(xa + 1.2, 0.3, zf - 0.26, xb - 3.4, 1.25, zf - 0.07, '#ffffff', 0.45); // counter
  const back = R.mesh(glowMaterial('#3d3a37', '#ffe6b8', { vertexColors: true })); back.layers.set(NO_CAST); group.add(back);
  const sign = textSign([{ text: "Domino's Pizza" }], 6.4, 0.82, { bg: blue, font: '700 120px "Helvetica Neue", Arial, sans-serif', glow: true });
  sign.position.set((xa + xb) / 2, 3.5, zf - 0.635); sign.rotation.y = Math.PI; group.add(sign);
  const glass = glowMaterial('#a9cbe0', '#3a4458', { transparent: true, opacity: 0.4, depthWrite: false, side: THREE.DoubleSide, opacityDayNight: [0.4, 0.18] });
  for (let k = 0; k < n; k++) pane(group, panes, glass, xa + k * bw + 0.06, xa + (k + 1) * bw - 0.06, 0.3, 2.93, zf - 0.42, -1, "Domino's");
  return { group, blocker: [xa, zf - 0.62, xb, zf + 0.3] };
}
