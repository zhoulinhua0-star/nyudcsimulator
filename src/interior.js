// interior.js: the inside of 1307 L Street, floor by floor, from a student's description of it.
//
// Coordinates here are the building's own: origin at the centre of the footprint, +x east, +z south (L Street).
// The two elevators are on the east wall and open west, so "left out of the elevator" is the street side. A spiral
// stair in the south-west links B2, B1, the 1st and the 2nd floor.
// Each level is one merged mesh plus a list of boxes to collide with, and only the level you are on is drawn.
// Every wall and piece of furniture is an axis-aligned box, which keeps collision exact: what you see is what stops you.
import * as THREE from 'three';
import { interiorMaterial, paint } from './look.js';
import { NO_CAST } from './shadows.js';
import { Parts, textSign, FLOOR_H, VEST } from './nyu.js';
import { worldClocks } from './clocks.js';
import { MACHINES } from './vending.js';

const CH = 3.3, T = 0.14, LOW = -3, HIGH = 8;
const Y = i => i * FLOOR_H + 0.05;
const WELL = { x: -6.8, z: 8.3, r: 1.75, h: 1.85 }, CORE = 6.4, TURN = Math.PI * 2;
const C = { wall: '#e8e5de', frame: '#4a4037', door: '#6b5642', steel: '#9aa0a6', wood: '#a98a63', dark: '#2b2d33', white: '#f4f3ef', carpet: '#6f7480', concrete: '#9b9a96', vinyl: '#cfcabb', violet: '#57068c' };
export const label = i => (i < 0 ? `B${-i}` : `${i + 1}`);
const ABOUT = { '-3': 'Rec room, mail and laundry', '-2': 'Classrooms', '-1': 'Auditorium and B109', 0: 'Lobby', 1: 'Staff offices', 2: 'Reading room and classroom', 3: 'Upperclassmen', 4: 'Upperclassmen', 5: 'First-years', 6: 'First-years', 7: 'First-years', 8: 'Closed. Nobody goes up here.' };
export const FLOOR_LIST = Array.from({ length: HIGH - LOW + 1 }, (_, k) => HIGH - k).map(i => ({ i, label: label(i), about: ABOUT[i] }));

export function buildInterior({ nyu, panes }) {
  const { W, D, IN } = nyu, [ox, oz] = nyu.centre, XI = IN - 0.03, ZN = D - 0.33;
  const group = new THREE.Group(); group.position.set(ox, 0, oz); group.name = 'interior';
  const mat = interiorMaterial(), levels = {}, mattresses = [], beds = [];
  const mp = new Parts(); mp.box(-0.45, -0.1, -0.97, 0.45, 0.1, 0.97, '#1d2738'); mp.box(-0.3, 0.1, -0.9, 0.3, 0.2, -0.52, '#eceae4'); // navy vinyl, one pillow
  const mattressGeo = mp.mesh(null).geometry;
  const leafGeo = paint(new THREE.BoxGeometry(0.04, 2.2, 0.8), C.steel); leafGeo.deleteAttribute('uv');
  const CARS = [-1.9, 1.9]; // the two elevator cars: where their doors are centred along the east wall
  const holed = i => i >= -1 && i <= 1, welled = i => i >= -2 && i <= 1; // a hole in this floor / the stair passes this floor

  // a mattress with no bed under it. On the 9th floor each one remembers its place in the stash, so the stash can refill.
  function addSpare(i, x, y, z, ry = 0, lean = 0) {
    const mesh = new THREE.Mesh(mattressGeo, mat); mesh.position.set(x, Y(i) + y, z); mesh.rotation.set(lean, ry, 0, 'YXZ'); mesh.layers.set(NO_CAST); mesh.userData.mattress = true; (levels[i]?.group || pending[i]).add(mesh);
    const rec = { mesh, level: i, taken: false, held: false, home: i === HIGH ? [x, y, z, ry, lean] : null }; mattresses.push(rec); return rec;
  }
  const pending = {};
  function makeLevel(i, floorCol) {
    const L = { i, y: Y(i), P: new Parts(), walls: [], rooms: [], tiers: [], lows: [], posters: [], portraits: [], group: new THREE.Group(), bag: null }; pending[i] = L.group;
    const b = (x0, y0, z0, x1, y1, z1, col, k = 1) => {
      const lo = Math.min(y0, y1); if (lo >= 1.85 && lo < CH - 0.25) L.lows.push([Math.min(x0, x1), Math.min(z0, z1), Math.max(x0, x1), Math.max(z0, z1), lo]); // anything you can walk under is a ceiling to someone jumping: door headers, above all
      return L.P.box(Math.min(x0, x1), L.y + y0, Math.min(z0, z1), Math.max(x0, x1), L.y + y1, Math.max(z0, z1), col, k);
    };
    const block = (x0, z0, x1, z1) => L.walls.push([Math.min(x0, x1), Math.min(z0, z1), Math.max(x0, x1), Math.max(z0, z1)]);
    const wall = (x0, z0, x1, z1, col = C.wall, h = CH) => { b(x0, 0, z0, x1, h, z1, col); block(x0, z0, x1, z1); };
    // a wall along x (at z) or along z (at x) with door openings centred on the given positions
    const run = (alongX, at, from, to, doors, col, dw) => {
      const seg = (a, c, y0, y1, solid, colr, pad = 0) => { const r = alongX ? [a, at - T / 2 - pad, c, at + T / 2 + pad] : [at - T / 2 - pad, a, at + T / 2 + pad, c]; b(r[0], y0, r[1], r[2], y1, r[3], colr); if (solid) block(...r); };
      let a = from;
      for (const d of [...doors].sort((p, q) => p - q)) {
        if (d - dw / 2 > a) seg(a, d - dw / 2, 0, CH, true, col);
        seg(d - dw / 2, d + dw / 2, 2.15, CH, false, col);
        seg(d - dw / 2 - 0.05, d - dw / 2 + 0.015, 0, 2.2, false, C.frame, 0.02); seg(d + dw / 2 - 0.015, d + dw / 2 + 0.05, 0, 2.2, false, C.frame, 0.02); seg(d - dw / 2, d + dw / 2, 2.14, 2.2, false, C.frame, 0.02);
        a = d + dw / 2;
      }
      if (to > a) seg(a, to, 0, CH, true, col);
    };
    const wx = (z, x0, x1, doors = [], col = C.wall, dw = 1.1) => run(true, z, x0, x1, doors, col, dw);
    const wz = (x, z0, z1, doors = [], col = C.wall, dw = 1.1) => run(false, x, z0, z1, doors, col, dw);
    const furn = (x0, y0, z0, x1, y1, z1, col, solid = true, k = 1) => { b(x0, y0, z0, x1, y1, z1, col, k); if (solid) { block(x0, z0, x1, z1); L.walls.at(-1).f = 1; } }; // (f: furniture, so the map does not draw a bench as a wall)
    const room = (name, x0, z0, x1, z1) => L.rooms.push({ name, x0: Math.min(x0, x1), z0: Math.min(z0, z1), x1: Math.max(x0, x1), z1: Math.max(z0, z1) });
    const sign = (lines, w, h, x, y, z, ry, opts) => { const m = textSign(lines, w, h, opts); m.position.set(x, L.y + y, z); m.rotation.y = ry; L.group.add(m); return m; };
    const blob = (x, y, z, rx, ry, rz, col) => L.P.add(new THREE.SphereGeometry(1, 10, 7).scale(rx, ry, rz).translate(x, L.y + y, z), col);
    const table = (x0, z0, x1, z1, col = C.wood, h = 0.74) => {
      furn(x0, h - 0.05, z0, x1, h, z1, col);
      for (const [x, z] of [[x0 + 0.06, z0 + 0.06], [x1 - 0.1, z0 + 0.06], [x0 + 0.06, z1 - 0.1], [x1 - 0.1, z1 - 0.1]]) b(x, 0, z, x + 0.05, h - 0.05, z + 0.05, C.dark);
    };
    const chair = (x, z, back = 'n', col = '#3d4350') => { // back: the side the backrest is on
      b(x - 0.21, 0.4, z - 0.21, x + 0.21, 0.46, z + 0.21, col); b(x - 0.03, 0, z - 0.03, x + 0.03, 0.4, z + 0.03, C.dark);
      const o = { n: [-0.21, -0.21, 0.21, -0.16], s: [-0.21, 0.16, 0.21, 0.21], w: [-0.21, -0.21, -0.16, 0.21], e: [0.16, -0.21, 0.21, 0.21] }[back];
      b(x + o[0], 0.46, z + o[1], x + o[2], 0.92, z + o[3], col);
    };
    const fakeDoor = (x, z, face) => { // a closed office door, drawn on a wall; face: which way it looks
      const r = face === 'n' || face === 's' ? [x - 0.48, z - 0.02, x + 0.48, z + 0.02] : [x - 0.02, z - 0.48, x + 0.02, z + 0.48];
      b(r[0], 0, r[1], r[2], 2.12, r[3], C.door);
    };
    const photos = (x0, z0, x1, z1, n, face) => { // framed alumni portraits along a wall face; face: the way the wall looks ('e', 'w', 's', 'n'). The frames are here; rooms.js puts a real photograph and a name in each
      for (let k = 0; k < n; k++) { const t = (k + 0.5) / n, x = x0 + (x1 - x0) * t, z = z0 + (z1 - z0) * t, h = x0 === x1 ? [0.02, 0.35] : [0.35, 0.02];
        b(x - h[0], 1.16, z - h[1], x + h[0], 2.1, z + h[1], C.dark); L.portraits.push({ x, z, face }); }
    };
    const whiteboard = (lines, x, z, ry) => sign(lines.map((t, k) => ({ text: t, fg: k ? '#2a4d8f' : '#1c1c1c', font: `${k ? 500 : 700} ${k ? 60 : 78}px "Marker Felt", "Bradley Hand", "Comic Sans MS", cursive` })), 3.4, 1.3, x, 1.65, z, ry, { bg: '#fbfbf8' });
    // rows of tables facing a front wall. front: the side the teacher stands on
    const classroom = (name, x0, z0, x1, z1, front, lines) => {
      room(name, x0, z0, x1, z1);
      const ns = front === 'n' || front === 's', Wd = ns ? x1 - x0 : z1 - z0, Dp = ns ? z1 - z0 : x1 - x0;
      const m = (u0, v0, u1, v1) => ({ n: [x0 + u0, z0 + v0, x0 + u1, z0 + v1], s: [x1 - u1, z1 - v1, x1 - u0, z1 - v0], w: [x0 + v0, z1 - u1, x0 + v1, z1 - u0], e: [x1 - v1, z0 + u0, x1 - v0, z0 + u1] }[front]);
      const mid = (u, v) => { const r = m(u, v, u, v); return [r[0], r[1]]; }, away = { n: 's', s: 'n', w: 'e', e: 'w' }[front];
      for (let v = 2.7; v < Dp - 1.3; v += 1.75) for (const [u0, u1] of [[0.95, Wd / 2 - 0.5], [Wd / 2 + 0.5, Wd - 0.95]]) {
        if (u1 - u0 < 1) continue;
        table(...m(u0, v, u1, v + 0.6), '#d9d2c2');
        for (let u = u0 + 0.45; u < u1 - 0.2; u += 0.85) chair(...mid(u, v + 0.95), away);
      }
      const lec = m(0.45, 0.9, 1.05, 1.4); furn(lec[0], 0, lec[1], lec[2], 1.1, lec[3], C.wood);
      const [bx, bz] = mid(Wd / 2, 0.09);
      whiteboard(lines, bx, bz, { n: 0, s: Math.PI, w: Math.PI / 2, e: -Math.PI / 2 }[front]);
    };
    const toilets = (name, x0, z0, x1, z1) => { // stalls along the far wall, basins by the door
      room(name, x0, z0, x1, z1);
      for (let k = 0; k < 2; k++) { const z = z0 + 0.3 + k * 1.05; furn(x1 - 1.5, 0.15, z, x1 - 0.1, 2.0, z + 0.04, '#b9c1c7'); furn(x1 - 0.75, 0, z + 0.3, x1 - 0.25, 0.42, z + 0.8, C.white); }
      furn(x1 - 1.5, 0.15, z0 + 0.3 + 2.1, x1 - 0.1, 2.0, z0 + 0.34 + 2.1, '#b9c1c7');
      furn(x0 + 0.12, 0.78, z1 - 1.5, x0 + 0.6, 0.88, z1 - 0.2, C.white); b(x0 + 0.06, 1.1, z1 - 1.5, x0 + 0.09, 1.9, z1 - 0.2, '#b8d0dc');
    };
    const bed = (x, z, headNorth) => { // a metal spring frame 0.95 x 2.0, long side north-south; the navy mattress is its own object so it can be carried off
      furn(x, 0.29, z, x + 0.95, 0.35, z + 2.0, '#aab0b6');
      for (const [dx, dz] of [[0.02, 0.04], [0.87, 0.04], [0.02, 1.9], [0.87, 1.9]]) b(x + dx, 0, z + dz, x + dx + 0.06, 0.29, z + dz + 0.06, '#8b9198');
      for (let k = 1; k < 8; k++) b(x + 0.04, 0.35, z + k * 0.25, x + 0.91, 0.356, z + k * 0.25 + 0.02, '#c9ced3');
      const mesh = new THREE.Mesh(mattressGeo, mat); mesh.position.set(x + 0.475, L.y + 0.46, z + 1.0); mesh.rotation.y = headNorth ? 0 : Math.PI; mesh.layers.set(NO_CAST);
      mesh.userData.mattress = true; L.group.add(mesh);
      const rec = { mesh, level: i, taken: false, held: false }, slot = { level: i, x: x + 0.475, y: L.y + 0.46, z: z + 1.0, ry: mesh.rotation.y, m: rec }; rec.slot = slot; beds.push(slot); mattresses.push(rec); // the frame remembers what is on it
    };
    // a mattress with no bed under it: flat on a pile, or stood on end against a wall (lean), as they are found in real life
    const spare = (x, y, z, ry = 0, lean = 0) => addSpare(i, x, y, z, ry, lean);
    // a bedroom, furnished from photos of the real ones: a bed down each side wall with a grey fabric panel behind it,
    // nightstands under the far wall, then a desk with a tall lit hutch and a mesh chair, then a wooden wardrobe by the door
    const bedroom = (x0, z0, x1, z1, far, n = 2) => {
      const zr = (d0, d1) => (far > 0 ? [z1 - d1, z1 - d0] : [z0 + d0, z0 + d1]), cx = (x0 + x1) / 2, deep = z1 - z0;
      const sides = [[x0, 1], [x1, -1]].slice(0, n); // [wall x, which way is into the room]
      for (const [wx_, s] of sides) {
        const xr = (d0, d1) => (s > 0 ? [wx_ + d0, wx_ + d1] : [wx_ - d1, wx_ - d0]);
        const [bz0] = zr(0.5, 2.5); bed(xr(0.14, 1.09)[0], bz0, far < 0);
        const [pa, pb] = xr(0.075, 0.1), [pz0, pz1] = zr(0.3, 2.7); b(pa, 0.95, pz0, pb, 2.45, pz1, '#8e8d88');
        const [dz0, dz1] = zr(2.9, 4.0), [dx0, dx1] = xr(0.1, 0.7);                              // desk and hutch
        furn(dx0, 0.7, dz0, dx1, 0.74, dz1, '#c9a676');
        for (const z of [dz0 + 0.02, dz1 - 0.06]) for (const x of [dx0 + 0.02, dx1 - 0.06]) b(x, 0, z, x + 0.04, 0.7, z + 0.04, '#aab0b6');
        const [hx0, hx1] = xr(0.1, 0.13), [sx0, sx1] = xr(0.1, 0.42);
        b(hx0, 0.74, dz0, hx1, 1.9, dz1, '#ecebe6'); b(sx0, 0.74, dz0, sx1, 1.9, dz0 + 0.03, '#c9a676'); b(sx0, 0.74, dz1 - 0.03, sx1, 1.9, dz1, '#c9a676'); b(sx0, 1.5, dz0, sx1, 1.54, dz1, '#c9a676'); b(sx0, 1.86, dz0, sx1, 1.9, dz1, '#c9a676');
        const [lx0, lx1] = xr(0.14, 0.36); b(lx0, 1.485, dz0 + 0.08, lx1, 1.5, dz1 - 0.08, '#ffe9bd', 1.7);     // the warm light under the shelf
        const [qx0, qx1] = xr(0.28, 0.56); b(qx0, 0.74, dz0 + 0.35, qx1, 0.755, dz0 + 0.75, '#b9bec4'); b(xr(0.26, 0.28)[0], 0.755, dz0 + 0.35, xr(0.26, 0.28)[1], 0.98, dz0 + 0.75, '#2b2d33'); // a laptop
        chair(xr(1.0, 1.0)[0], (dz0 + dz1) / 2, s > 0 ? 'e' : 'w', '#1f2126');
        if (deep > 5.6) { const [wz0, wz1] = zr(4.3, 5.3), [wx0, wx1] = xr(0.08, 0.68);         // wardrobe
          furn(wx0, 0, wz0, wx1, 1.9, wz1, '#c49a66'); const [fx0, fx1] = xr(0.68, 0.69);
          b(fx0, 0.5, (wz0 + wz1) / 2 - 0.006, fx1, 1.88, (wz0 + wz1) / 2 + 0.006, '#7a5a36'); b(fx0, 0.48, wz0, fx1, 0.5, wz1, '#7a5a36');
          for (const k of [-1, 1]) b(fx0, 1.05, (wz0 + wz1) / 2 + k * 0.07, xr(0.69, 0.705)[s > 0 ? 1 : 0], 1.25, (wz0 + wz1) / 2 + k * 0.07 + 0.015, '#d9dde1'); }
        const [kx0, kx1] = xr(1.25, 1.6), [kz0, kz1] = zr(2.75, 3.1); b(kx0, 0, kz0, kx1, 0.5, kz1, '#eeeeea');   // laundry basket
      }
      if (n === 1) { const [wz0, wz1] = zr(0.5, 1.5); furn(x1 - 0.68, 0, wz0, x1 - 0.08, 1.9, wz1, '#c49a66'); b(x1 - 0.69, 0.5, (wz0 + wz1) / 2 - 0.006, x1 - 0.68, 1.88, (wz0 + wz1) / 2 + 0.006, '#7a5a36'); }
      for (const k of n === 2 ? [-1, 1] : [1]) { const nx = cx + (n === 2 ? k * 0.28 : 0) - 0.24, [nz0, nz1] = zr(0.08, 0.55);                    // nightstands
        furn(nx, 0, nz0, nx + 0.48, 0.62, nz1, '#c49a66'); const f = far > 0 ? nz0 - 0.008 : nz1; for (const y of [0.2, 0.45]) b(nx + 0.14, y, f, nx + 0.34, y + 0.03, f + 0.008, '#d9dde1'); }
      const [rz0, rz1] = zr(0.9, 3.0); b(cx - 0.7, 0, rz0, cx + 0.7, 0.012, rz1, '#59606c');
      if (n === 2) L.posters.push({ x: x1 - 0.1, z: far > 0 ? z1 - 1.5 : z0 + 1.5 }); // a picture on the fabric panel over the bed by the east wall: rooms.js hangs a real painting there, clear of the panel (two surfaces in the same place flicker)
    };
    // a suite's own kitchenette: counter, microwave, mini fridge, two pans on the wall
    const kitchenette = (xa, xb, zw, dir) => {
      const z0 = zw + dir * 0.08, z1 = zw + dir * 0.66;
      furn(xa, 0, z0, xb - 0.7, 0.88, z1, '#e9e6de'); b(xa - 0.02, 0.88, z0, xb - 0.68, 0.92, z1 + dir * 0.02, '#8a8780'); furn(xb - 0.62, 0, z0, xb, 0.85, z1, '#dfe3e6');
      b(xa + 0.2, 0.92, z0 + dir * 0.08, xa + 0.72, 1.2, z1 - dir * 0.1, '#eceff1'); b(xa + 0.24, 0.96, z1 - dir * 0.1, xa + 0.56, 1.16, z1 - dir * 0.09, '#2b2d33');
      for (const k of [0, 1]) L.P.add(new THREE.CylinderGeometry(0.14 - k * 0.02, 0.14 - k * 0.02, 0.03, 14).rotateX(Math.PI / 2).translate(xa + 1.2 + k * 0.42, L.y + 1.55, zw + dir * 0.09), '#26282c');
      b(xa + 1.0, 1.72, zw + dir * 0.075, xa + 1.85, 1.75, zw + dir * 0.1, '#9aa0a6');
    };

    // ---- what every level has: floor, ceiling, lights, lining on the outer walls, the elevator core, the stair well
    const minus = (hole, y0, y1, col) => { // the floor plate, with a square left out for the stair
      if (!hole) return b(-XI, y0, -ZN, XI, y1, ZN, col);
      const x0 = WELL.x - WELL.h, x1 = WELL.x + WELL.h, z0 = WELL.z - WELL.h, z1 = WELL.z + WELL.h;
      b(-XI, y0, -ZN, XI, y1, z0, col); b(-XI, y0, z1, XI, y1, ZN, col); b(x1, y0, z0, XI, y1, z1, col); b(-XI, y0, z0, x0, y1, z1, col);
      for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) b(WELL.x + sx * 1.22, y0, WELL.z + sz * 1.22, WELL.x + sx * WELL.h, y1, WELL.z + sz * WELL.h, col);
    };
    minus(holed(i), -0.07, 0, floorCol); minus(holed(i + 1), CH, CH + 0.07, C.white);
    for (let x = -6.4; x < 7; x += 4.2) for (let z = -13.2; z < 14; z += 3.3) {
      if (x > CORE - 0.6 && Math.abs(z) < 4) continue;
      if (holed(i + 1) && Math.abs(x - WELL.x) < 2.5 && Math.abs(z - WELL.z) < 2.5) continue;
      b(x - 0.55, CH - 0.03, z - 0.13, x + 0.55, CH - 0.004, z + 0.13, '#ffffff', 1.7);
    }
    b(-XI - 0.03, 0, -ZN, -XI, CH, ZN, C.wall); b(XI, 0, -ZN, XI + 0.03, CH, ZN, C.wall); b(-XI, 0, -ZN - 0.03, XI, CH, -ZN, C.wall);
    block(-W, -D, -XI, D); block(XI, -D, W, D); block(-W, -D, W, -ZN);
    if (i < 0) { b(-XI, 0, ZN, XI, CH, ZN + 0.03, C.wall); block(-W, ZN, W, D); }
    else for (let k = 0, n = nyu.bays(i); k <= n; k++) { const x = -IN + k * nyu.bw(i); block(x - 0.08, D - 0.22, x + 0.08, D + 0.02); }
    // the elevator core: a front wall with two doorways, a car behind each, solid everywhere else. It stays one
    // solid block for collision; the player only goes in when the elevator sequence walks them in.
    const FW = 0.12, core = '#d7d3ca';
    block(CORE, -3.6, XI, 3.6);
    for (const [z0, z1] of [[-3.6, -2.7], [-1.1, 1.1], [2.7, 3.6]]) b(CORE, 0, z0, CORE + FW, CH, z1, core);
    for (const [z0, z1] of [[-3.6, -2.85], [-0.95, 0.95], [2.85, 3.6]]) b(CORE + FW, 0, z0, XI, CH, z1, core);
    L.doors = CARS.map(zc => {
      b(CORE, 2.2, zc - 0.8, CORE + FW, CH, zc + 0.8, core); b(CORE - 0.02, 2.2, zc - 0.88, CORE, 2.29, zc + 0.88, C.dark);
      for (const s of [-1, 1]) { b(CORE - 0.02, 0, zc + s * 0.8, CORE, 2.2, zc + s * 0.88, C.dark); b(CORE + FW, 0, zc + s * 0.93, XI, 2.36, zc + s * 0.95, '#b4bac0'); }
      b(XI - 0.04, 0, zc - 0.95, XI, 2.36, zc + 0.95, '#a9afb6'); b(CORE + FW, 2.36, zc - 0.95, XI, CH, zc + 0.95, '#e9e9e6'); b(CORE + FW, 0, zc - 0.95, XI, 0.012, zc + 0.95, '#3a3d44');
      b(CORE + 0.7, 2.33, zc - 0.5, XI - 0.5, 2.36, zc + 0.5, '#ffffff', 1.7); b(XI - 0.11, 0.95, zc - 0.8, XI - 0.05, 1.0, zc + 0.8, '#6f757c');
      b(CORE + FW, 1.0, zc + 0.82, CORE + FW + 0.025, 1.55, zc + 0.92, C.dark);
      for (let k = 0; k < 6; k++) b(CORE + FW + 0.025, 1.08 + k * 0.07, zc + 0.845, CORE + FW + 0.03, 1.11 + k * 0.07, zc + 0.895, '#ffffff', k === 2 ? 1.7 : 0.75);
      const leaves = [-1, 1].map(s => { const m = new THREE.Mesh(leafGeo, mat); m.position.set(CORE + 0.06, L.y + 1.1, zc + s * 0.4); m.layers.set(NO_CAST); m.userData = { zc, s }; L.group.add(m); return m; });
      return leaves;
    });
    b(CORE - 0.03, 1.0, -0.12, CORE, 1.3, 0.12, C.dark); b(CORE - 0.04, 1.18, -0.03, CORE - 0.03, 1.24, 0.03, '#ffffff', 1.7);
    sign([{ text: label(i) }], 0.62, 0.62, CORE - 0.035, 2.75, 0, -Math.PI / 2, { bg: '#2b2d33', font: '600 420px "Avenir Next", Arial, sans-serif' });
    if (welled(i)) { // the stair's own room: three walls and a gateway on the east side
      wx(WELL.z - WELL.h - T / 2, -XI, WELL.x + WELL.h + T); wx(WELL.z + WELL.h + T / 2, -XI, WELL.x + WELL.h + T);
      wz(WELL.x + WELL.h + T / 2, WELL.z - WELL.h, WELL.z + WELL.h, [WELL.z], C.wall, 1.5);
      room('Stairs', -XI, WELL.z - WELL.h, WELL.x + WELL.h, WELL.z + WELL.h);
    }
    return { L, b, block, wall, wx, wz, furn, room, sign, blob, table, chair, fakeDoor, photos, whiteboard, classroom, toilets, bed, bedroom, kitchenette, spare };
  }

  // ================================================================================================ B3
  {
    const { L, b, wx, wz, furn, room, sign, blob, table, toilets } = makeLevel(-3, C.concrete);
    wx(-3.8, -XI, XI, [3.4], C.wall, 1.5);
    wz(2.6, -ZN, -3.8, [-6.5]); wz(4.2, -ZN, -3.8, [-5.2, -8.1, -12.4]);
    wx(-6.6, 4.2, XI); wx(-9.5, 4.2, XI); wz(-3.5, -9.5, -3.8); wx(-9.5, -XI, 2.6);
    room('Entertainment room', -XI, -3.8, CORE, ZN); room('Hallway', 2.6, -ZN, 4.2, -3.8);
    room('Mailroom (a.k.a. the condom room)', -3.5, -9.5, 2.6, -3.8); room('Laundry room', 4.2, -ZN, XI, -9.5);
    toilets("Men's room", 4.2, -6.6, XI, -3.8); toilets("Women's room", 4.2, -9.5, XI, -6.6);
    // entertainment room: beanbags on the left, ping-pong in the middle, the bag at the back, printer and junk on the right
    for (const [x, z, col] of [[-1.5, 12.6, '#b8493f'], [0.4, 13.4, '#3f6fb8'], [2.2, 12.2, '#e0b23c'], [3.6, 13.6, '#5a9a62'], [-3.2, 13.5, '#7c58a8']]) { blob(x, 0.3, z, 0.55, 0.34, 0.55, col); L.walls.push([x - 0.4, z - 0.4, x + 0.4, z + 0.4]); }
    furn(-0.76, 0.7, 3.6, 0.76, 0.76, 6.34, '#1f6b4a'); b(-0.8, 0.76, 4.955, 0.8, 0.91, 4.985, C.white);
    for (const [x, z] of [[-0.6, 3.8], [0.5, 3.8], [-0.6, 6.0], [0.5, 6.0]]) b(x, 0, z, x + 0.08, 0.7, z + 0.08, C.dark);
    b(-0.2, 0.76, 3.9, -0.04, 0.78, 4.2, '#c0392b'); b(0.3, 0.76, 5.7, 0.46, 0.78, 6.0, '#2c3e50');
    furn(-8.4, 0, -3.6, -7.2, 1.25, -2.5, '#d7d9db'); b(-8.3, 1.25, -3.5, -7.3, 1.32, -2.9, C.dark); b(-8.0, 0.45, -2.5, -7.4, 0.5, -2.2, '#e9eaec');
    table(-0.4, -3.6, 2.2, -2.7, '#b9a98c');
    for (const [x, z, s, col] of [[0, -3.2, 0.3, '#6c7a89'], [0.8, -3.1, 0.24, '#a05a4a'], [1.6, -3.2, 0.28, '#d8d2c4'], [-1.0, -3.2, 0.34, '#4d5d53']]) blob(x, x < -0.5 ? 0.2 : 0.86, z, s * 1.3, s * 0.6, s, col);
    furn(-2.6, 0, -3.6, -1.5, 0.5, -2.9, '#9c8463'); furn(-2.5, 0.5, -3.5, -1.8, 0.85, -3.0, '#b79d77', false);
    room('The stinky corner', -2.8, -3.8, 2.4, -2.2);
    // the bag you can hit: a free-standing one on a weighted base
    const bag = new Parts();
    bag.add(new THREE.CylinderGeometry(0.42, 0.5, 0.3, 14).translate(0, 0.15, 0), C.dark);
    bag.add(new THREE.CylinderGeometry(0.05, 0.05, 0.5, 8).translate(0, 0.55, 0), C.steel);
    bag.add(new THREE.CylinderGeometry(0.26, 0.24, 1.15, 14).translate(0, 1.35, 0), '#b3261e');
    bag.add(new THREE.CylinderGeometry(0.265, 0.265, 0.12, 14).translate(0, 1.5, 0), C.white);
    const bagMesh = bag.mesh(mat); bagMesh.position.set(-7.2, L.y, 4.6); bagMesh.layers.set(NO_CAST); L.group.add(bagMesh);
    L.bag = { mesh: bagMesh, x: -7.2, z: 4.6, ax: 0, az: 0, vx: 0, vz: 0 }; L.walls.push([-7.55, 4.25, -6.85, 4.95]);
    // mailroom: a wall of steel boxes, the shelf of free stuff, the key return
    b(-3.42, 0.35, -9.3, -3.3, 2.3, -4.0, C.steel);
    for (let k = 0; k <= 13; k++) b(-3.3, 0.35 + k * 0.15, -9.3, -3.285, 0.362 + k * 0.15, -4.0, C.dark);
    for (let k = 0; k <= 26; k++) b(-3.3, 0.35, -9.3 + k * 0.2038, -3.285, 2.3, -9.288 + k * 0.2038, C.dark);
    furn(-2.6, 0, -9.35, 1.4, 0.9, -8.8, '#c9c2b2');
    for (let k = 0; k < 5; k++) { b(-2.4 + k * 0.32, 0.9, -9.25, -2.16 + k * 0.32, 1.02, -9.0, C.white); b(-0.6 + k * 0.3, 0.9, -9.25, -0.4 + k * 0.3, 1.1, -9.05, C.dark); }
    for (let k = 0; k < 6; k++) b(0.95 - (k % 3) * 0.16, 0.9 + (k > 2 ? 0.07 : 0), -9.2, 1.08 - (k % 3) * 0.16, 0.97 + (k > 2 ? 0.07 : 0), -9.02, ['#d94b6a', '#3d7ac9', '#e0a63c'][k % 3]);
    furn(2.2, 0.9, -8.9, 2.52, 1.4, -8.4, '#5a6570', false); sign([{ text: 'KEY RETURN' }], 0.5, 0.14, 2.19, 1.55, -8.65, -Math.PI / 2, { bg: '#2b2d33', font: '600 120px Arial, sans-serif' });
    // laundry: three washers with dryers stacked on top, the table of pods and orphaned clothes
    for (let k = 0; k < 3; k++) { const x = 4.7 + k * 1.25;
      furn(x, 0, -ZN + 0.04, x + 1.1, 0.95, -ZN + 0.9, '#eceff1'); b(x, 0.97, -ZN + 0.04, x + 1.1, 1.92, -ZN + 0.9, '#dfe3e6');
      b(x + 0.25, 0.25, -ZN + 0.9, x + 0.85, 0.8, -ZN + 0.92, '#3a4654'); b(x + 0.25, 1.2, -ZN + 0.9, x + 0.85, 1.75, -ZN + 0.92, '#2c3138'); b(x + 0.1, 0.84, -ZN + 0.9, x + 1.0, 0.9, -ZN + 0.915, C.dark); }
    table(5.6, -12.2, 7.6, -11.3, '#d6d0c2'); b(5.8, 0.74, -12.0, 6.15, 0.9, -11.7, '#e98a2b');
    for (const [x, z, col] of [[6.6, -11.8, '#5d6f8a'], [7.1, -11.6, '#8a5d5d'], [6.9, -12.0, '#d8d4c8']]) blob(x, 0.82, z, 0.3, 0.1, 0.22, col);
    blob(8.0, 0.12, -10.2, 0.4, 0.14, 0.3, '#4f5a50');
    sign([{ text: 'LAUNDRY' }], 1.2, 0.26, 4.2 - T / 2 - 0.012, 2.45, -12.4, -Math.PI / 2, { bg: '#2b2d33', font: '600 150px Arial, sans-serif' });
    levels[-3] = L;
  }
  // ================================================================================================ B2
  {
    const { L, wx, wz, furn, wall, room, b, photos, classroom } = makeLevel(-2, C.vinyl);
    wz(4.2, -9, 3.8, [0, -6.4]); wx(3.8, -XI, 4.2); wx(-3.8, -XI, 4.2); wx(-9, -XI, XI, [5.3]);
    wx(10.4, -XI + 3.9, XI, [-2, 5]); wz(1.5, 10.4, ZN); wall(CORE, 6.2, XI, 10.4 - T / 2); wall(CORE, -9 + T / 2, XI, -3.6);
    classroom('B205 · Writing as Exploration', -XI, -3.8, 4.2, 3.8, 'w', ['Writing as Exploration', 'Draft 3 is due. So is draft 2.']);
    classroom('B206', -XI, -9, 4.2, -3.8, 'w', ['Study room', 'Booked by nobody. Used by everybody.']);
    classroom('B201', -XI, 10.4, 1.5, ZN, 'w', ['Office hours', 'Nobody ever comes. Be the first.']);
    classroom('B202', 1.5, 10.4, XI, ZN, 'e', ['Free period', 'Write something. Everyone does.']);
    room('Staff room', -XI, -ZN, XI, -9); furn(-2, 0.69, -13.5, 2.5, 0.74, -11.5, C.wood); furn(-7.5, 0, -ZN + 0.1, -4.5, 0.85, -ZN + 0.7, '#5b4a7a');
    room('Hallway', 4.2, -9, CORE, 10.4); room('Piano hall', -4.9, 3.8, 4.2, 10.4);
    furn(-2.7, 0, 3.92, -0.9, 1.02, 4.62, '#cfc5ae'); b(-2.8, 0.96, 3.9, -0.8, 1.06, 4.7, '#d9d0ba'); b(-2.2, 0, 4.8, -1.4, 0.48, 5.15, '#cfc5ae'); L.walls.push([-2.2, 4.8, -1.4, 5.15]);
    furn(XI - 0.42, 0.72, 4.5, XI - 0.03, 1.02, 5.3, '#b8bcc0'); b(XI - 0.3, 1.02, 4.86, XI - 0.2, 1.12, 4.94, C.steel); room('Water fountain', CORE, 3.6, XI, 6.2);
    photos(CORE - 0.012, -8.6, CORE - 0.012, -4.0, 5, 'w');
    levels[-2] = L;
  }
  // ================================================================================================ B1
  {
    const { L, b, wx, wz, furn, room, table, chair, classroom, toilets, whiteboard } = makeLevel(-1, C.vinyl);
    wx(-3.8, -XI, XI, [-7, 3.4], C.wall, 1.5); wz(2.6, -ZN, -3.8); wz(4.2, -10.5, -3.8, [-5.4, -9.0]); wx(-7.2, 4.2, XI); wx(-10.5, 2.6, XI, [3.4]);
    toilets("Men's room", 4.2, -7.2, XI, -3.8); toilets("Women's room", 4.2, -10.5, XI, -7.2);
    classroom('B109', 2.6, -ZN, XI, -10.5, 'e', ['International Economics', 'Dr. Volpe · the one elective']);
    room('Hallway', 2.6, -10.5, 4.2, -3.8); room('Open space', -XI, -3.8, CORE, ZN);
    table(0.8, -0.9, 2.8, 0.9); for (const z of [-0.45, 0.45]) { chair(0.45, z, 'w'); chair(3.15, z, 'e'); }
    // auditorium: the speaker is at the bottom (west), the rows step up toward the back
    room('Auditorium', -XI, -ZN, 2.6, -3.8);
    for (let t = 1; t <= 4; t++) {
      const x0 = -5.0 + (t - 1) * 1.8, x1 = t === 4 ? 2.6 - T / 2 : x0 + 1.8, h = t * 0.22;
      b(x0, 0, -ZN, x1, h, -3.8 - T / 2, '#4b4f5c'); L.tiers.push({ x0, x1, z0: -ZN, z1: -3.8, h });
      for (let z = -14.4; z < -6.3; z += 0.62) { // cinema seats with a tablet arm folded at the side
        b(x0 + 0.75, h + 0.36, z - 0.24, x0 + 1.2, h + 0.44, z + 0.24, '#7a2f3a'); b(x0 + 1.2, h + 0.36, z - 0.24, x0 + 1.3, h + 1.0, z + 0.24, '#7a2f3a');
        b(x0 + 0.7, h, z + 0.25, x0 + 1.25, h + 0.6, z + 0.3, C.dark); b(x0 + 0.62, h + 0.3, z + 0.3, x0 + 0.66, h + 0.72, z + 0.56, '#c9b79c');
      }
      L.walls.push([x0 + 0.68, -14.7, x0 + 1.32, -6.0]);
    }
    furn(-7.6, 0, -10.2, -6.9, 1.1, -9.4, C.wood); whiteboard(['Final exam', 'No notes. No phones. No mercy.'], -XI + 0.01, -9.8, Math.PI / 2);
    levels[-1] = L;
  }
  // ================================================================================================ 1st floor
  {
    const { L, b, wx, wz, furn, room, sign, table, chair } = makeLevel(0, '#b9b4a8');
    wx(-9.5, -XI, XI, [0]); wz(-4, -ZN, -9.5); wz(4, -ZN, -9.5);
    room('Lobby', -XI, -9.5, XI, ZN); room('Vending room', -4, -ZN, 4, -9.5);
    furn(3.4, 0, 10.2, 7.6, 1.08, 10.95, '#4a4037'); b(3.3, 1.08, 10.1, 7.7, 1.13, 11.05, C.dark); room('Guard station', 3, 8.6, XI, 11.4);
    furn(-XI + 0.05, 0, -2.4, -XI + 0.95, 0.44, 2.4, '#5b4a7a'); b(-XI + 0.05, 0.44, -2.4, -XI + 0.28, 0.95, 2.4, '#5b4a7a');
    for (const [x, z] of [[-3.4, 3.6], [-3.6, -0.2], [0.4, -4.2], [-5.6, -4.6]]) { table(x - 0.55, z - 0.55, x + 0.55, z + 0.55, '#d9d2c2'); chair(x, z - 0.95, 'n'); chair(x, z + 0.95, 's'); chair(x - 0.95, z, 'w'); chair(x + 0.95, z, 'e'); }
    furn(-6.8, 0, -9.2, -2.4, 1.0, -8.6, '#c9c2b2'); for (const x of [-6.1, -4.6, -3.1]) chair(x, -8.15, 's'); room('Mail desk', -7.2, -9.5, -2, -7.6);
    sign([{ text: 'NYU', font: '700 260px "Avenir Next", "Helvetica Neue", Arial, sans-serif' }, { text: 'WASHINGTON, DC', font: '500 84px "Avenir Next", "Helvetica Neue", Arial, sans-serif', spacing: '14px', dy: -40 }], 4.2, 1.85, 4.6, 2.05, -9.5 + T / 2 + 0.012, 0);
    L.clocks = worldClocks(4.6, 1.85); L.clocks.mesh.position.set(-4.6, L.y + 2.05, -9.5 + T / 2 + 0.012); L.group.add(L.clocks.mesh); // the global network's clocks, over the mail desk: real time in every city
    for (const m of MACHINES) furn(m.x, 0, -ZN + 0.04, m.x + m.w, 1.98, -ZN + 0.85, m.body, true, 0.55); // faces and stock: vending.js
    { // the vestibule: side walls, a head over the inner glass, and in the corner the table where deliveries are left
      const zi = ZN - VEST.depth, V = VEST.half; wz(-V, zi, ZN); wz(V, zi, ZN); room('Vestibule', -V, zi, V, ZN);
      b(-V, 2.5, zi - 0.07, V, CH, zi + 0.07, C.wall); for (const x of [-V + 0.03, -VEST.door - 0.015, VEST.door + 0.015, V - 0.03]) b(x - 0.03, 0, zi - 0.05, x + 0.03, 2.5, zi + 0.05, C.dark);
      b(-V, 2.44, zi - 0.09, V, 2.52, zi + 0.09, C.dark);
      const t0 = ZN - 2.2, t1 = ZN - 1.1; // (along the side wall, a clear metre back from the front glass: a window broken beside the door is still a way in)
      furn(-V + 0.1, 0, t0, -V + 0.95, 0.06, t1, C.dark, false); furn(-V + 0.1, 0.72, t0, -V + 0.95, 0.78, t1, C.wood); for (const [x, z] of [[-V + 0.16, t0 + 0.06], [-V + 0.89, t0 + 0.06], [-V + 0.16, t1 - 0.06], [-V + 0.89, t1 - 0.06]]) b(x - 0.03, 0.06, z - 0.03, x + 0.03, 0.72, z + 0.03, C.dark);
      sign([{ text: 'FOOD' }, { text: 'DELIVERIES' }], 0.84, 0.36, -V + T / 2 + 0.012, 1.55, ZN - 1.65, Math.PI / 2, { bg: '#23252c', font: '700 150px "Avenir Next", "Helvetica Neue", Arial, sans-serif' });
      L.table = { x: -V + 0.52, z: ZN - 1.65, y: 0.78 }; }
    b(1.0, 0.95, D, 1.14, 1.3, D + 0.07, C.dark); b(1.04, 1.16, D + 0.07, 1.1, 1.22, D + 0.08, '#7dff9a', 1.7); // card reader by the door
    levels[0] = L;
  }
  // ================================================================================================ 2nd floor
  {
    const { L, b, wx, wall, furn, room, table, chair, fakeDoor, photos } = makeLevel(1, C.carpet);
    wall(-3, -9, 3.2, 6, '#e2ded5'); wall(-XI, -ZN, -4.8, WELL.z - WELL.h - T, '#e2ded5'); wall(-4.8, -ZN, XI, -10.8, '#e2ded5');
    wall(5, -10.8, XI, -3.6, '#e2ded5'); wall(CORE, 3.6, XI, 10.4 - T / 2, '#e2ded5');
    wx(10.4, -XI + 3.9, XI, [1.5]);
    for (const z of [-7, -3.5, 0, 3.5]) { fakeDoor(-3.03, z, 'w'); fakeDoor(-4.77, z - 1.6, 'e'); }
    for (const x of [-1.5, 1.5]) { fakeDoor(x, -9.03, 'n'); fakeDoor(x, 6.03, 's'); fakeDoor(x - 1, -10.77, 's'); }
    for (const z of [-7.5, -5]) fakeDoor(3.23, z, 'e'); fakeDoor(4.97, -8, 'w');
    photos(3.212, -3.2, 3.212, 5.4, 7, 'e'); photos(-3.012, -8.2, -3.012, 5.2, 4, 'w'); photos(-2.4, 6.012, 2.6, 6.012, 5, 's');
    room('Staff offices', -XI, -ZN, XI, 10.4); room('Meeting room', -XI, 10.4, XI, ZN);
    furn(-3.4, 0, 9.55, -0.8, 1.05, 10.25, '#c9c2b2');
    table(-3.2, 12.1, 3.2, 13.9, '#8a6f4d'); for (let x = -2.6; x < 3; x += 1.05) { chair(x, 11.65, 'n'); chair(x, 14.35, 's'); } chair(-3.7, 13, 'w'); chair(3.7, 13, 'e');
    b(-XI, 1.0, 11.6, -XI + 0.07, 2.2, 14.4, '#101114'); b(-XI + 0.07, 1.05, 11.65, -XI + 0.075, 2.15, 14.35, '#27364d');
    levels[1] = L;
  }
  // ================================================================================================ 3rd floor
  {
    const { L, b, wx, wz, furn, room, table, chair, classroom, toilets, whiteboard } = makeLevel(2, C.carpet);
    wx(3.8, -XI, XI, [2], C.wall, 1.6); wx(-3.8, -XI, XI, [4.1], C.wall, 1.5);
    wz(3.2, -ZN, -3.8, [-7]); wz(5.0, -ZN, -3.8, [-5.6, -11.5]); wx(-8.6, 5.0, XI);
    toilets("Men's room", 5.0, -8.6, XI, -3.8); toilets("Women's room", 5.0, -ZN, XI, -8.6);
    room('Hallway', 3.2, -ZN, 5.0, -3.8); room('3rd floor landing', -XI, -3.8, CORE, 3.8);
    classroom('Classroom · Global Works / Arts and Culture', -XI, -ZN, 3.2, -3.8, 'n', ['Global Works · Dr. Cheng', 'Then Arts and Culture · Dr. Rubin. Same seat.']);
    // the reading room: a seminar table, a seat and a small desk each along both sides, a lectern with a mic
    room('Reading room', -XI, 3.8, XI, ZN);
    table(-3.4, 8.7, 3.4, 10.3, '#8a6f4d');
    for (let x = -3.0; x < 3.3; x += 1.0) for (const [z, back] of [[7.0, 'n'], [12.0, 's']]) { chair(x, z, back); b(x - 0.3, 0.68, z + (back === 'n' ? 0.3 : -0.62), x + 0.3, 0.72, z + (back === 'n' ? 0.62 : -0.3), '#d9d2c2'); b(x - 0.02, 0, z + (back === 'n' ? 0.45 : -0.47), x + 0.02, 0.68, z + (back === 'n' ? 0.49 : -0.43), C.dark); }
    furn(-7.2, 0, 9.1, -6.6, 1.1, 9.9, C.wood); b(-6.9, 1.1, 9.45, -6.87, 1.38, 9.48, C.dark); b(-6.92, 1.36, 9.43, -6.82, 1.44, 9.5, C.dark);
    whiteboard(['Seminar', 'Sit anywhere. (Not there.)'], -XI + 0.01, 6.2, Math.PI / 2);
    furn(-2, 0, -0.4, 0.4, 0.45, 0.4, '#5b4a7a');
    levels[2] = L;
  }
  // ================================================================================================ dorm floors 4 to 8
  for (let i = 3; i <= 7; i++) {
    const { L, b, wx, wz, wall, furn, room, blob, table, chair, bedroom, kitchenette, spare } = makeLevel(i, C.carpet);
    const a = 6.3, LX0 = -3.5, LX1 = 2.8, LZ = 4.5, CW = -5.3;
    wall(CORE, 3.6, XI, a, '#d7d3ca'); wall(CORE, -a, XI, -3.6, '#d7d3ca');
    wx(a, -XI, XI, [-6.3, -1.8, 2.5]); wz(-4, a, ZN); wz(0.5, a, ZN); wx(8.8, 0.5, XI, [2.5, 6.6]); wz(4.55, 8.8, ZN);
    wx(-a, -XI, XI, [-5.5, 0, 5]); wz(-1.5, -ZN, -a); wz(1.5, -ZN, -a);
    wx(-8.8, -XI, -1.5, [-6.8, -3.2]); wz(-5.05, -ZN, -8.8); wx(-8.8, 1.5, XI, [3.2, 6.8]); wz(5.05, -ZN, -8.8);
    wz(CW, -a, a, [0]); wx(-LZ, LX0, LX1); wx(LZ, LX0, LX1, [1.6]); wz(LX0, -LZ, LZ); wz(LX1, -LZ, LZ);
    room('Hallway', CW, -a, CORE, a);
    room('Dorm room 1', -XI, a, -4, ZN); bedroom(-XI, a, -4, ZN, 1);
    room('RLA room', -4, a, 0.5, ZN); bedroom(-4, a, 0.5, ZN, 1, 1);
    room('Dorm room 2', 0.5, a, XI, ZN); bedroom(0.5, 8.8, 4.55, ZN, 1); bedroom(4.55, 8.8, XI, ZN, 1); kitchenette(4.2, 8.3, a + T / 2, 1);
    room('Dorm room 3', -XI, -ZN, -1.5, -a); bedroom(-XI, -ZN, -5.05, -8.8, -1); bedroom(-5.05, -ZN, -1.5, -8.8, -1); kitchenette(-4.6, -1.7, -a - T / 2, -1);
    room('Dorm room 4', -1.5, -ZN, 1.5, -a); bedroom(-1.5, -ZN, 1.5, -a, -1, 1);
    room('Dorm room 5', 1.5, -ZN, XI, -a); bedroom(1.5, -ZN, 5.05, -8.8, -1); bedroom(5.05, -ZN, XI, -8.8, -1); kitchenette(5.9, 8.5, -a - T / 2, -1);
    spare(-XI + 0.42, 0.95, -5.3, Math.PI / 2, -1.32); if (i % 2) spare(CW + 0.6, 0.95, -a + 0.35, 0, -1.3); // somebody's, propped where it was left
    room('Common room', -XI, -a, CW, a); furn(-XI + 0.05, 0, -3, -XI + 0.95, 0.44, 0.4, '#3f5d7a'); b(-XI + 0.05, 0.44, -3, -XI + 0.28, 0.95, 0.4, '#3f5d7a'); table(-7.6, 2.2, -6.2, 3.6, '#d9d2c2'); chair(-6.9, 1.8, 'n'); chair(-6.9, 4.0, 's');
    // the lounge: Mac and TV on the left as you come in, beanbags ahead, a table in the middle, chairs on the right
    room('Lounge', LX0, -LZ, LX1, LZ);
    table(LX0 + 0.12, 2.0, LX0 + 0.82, 3.3, '#d9d2c2'); b(LX0 + 0.2, 0.74, 2.3, LX0 + 0.26, 1.2, 3.0, '#c9ccd1'); b(LX0 + 0.3, 0.74, 2.45, LX0 + 0.55, 0.76, 2.85, '#c9ccd1'); chair(LX0 + 1.15, 2.65, 'e');
    b(LX0 + T / 2, 1.0, -1.6, LX0 + T / 2 + 0.06, 1.95, 0.4, '#101114'); b(LX0 + T / 2 + 0.06, 1.05, -1.55, LX0 + T / 2 + 0.065, 1.9, 0.35, '#27364d'); furn(LX0 + 0.1, 0, -1.2, LX0 + 0.5, 0.5, 0, '#3a3d44');
    b(LX0 + 0.14, 0.5, -0.75, LX0 + 0.42, 0.54, -0.45, '#e4002b');
    for (const [x, z, col] of [[-1.9, -3.5, '#b8493f'], [-0.4, -3.7, '#3f6fb8'], [1.0, -3.4, '#e0b23c']]) { blob(x, 0.3, z, 0.52, 0.33, 0.52, col); L.walls.push([x - 0.38, z - 0.38, x + 0.38, z + 0.38]); }
    chair(2.0, -3.5, 'n'); table(-1.1, -0.9, 0.5, 0.7, '#8a6f4d'); chair(-0.3, -1.3, 'n'); chair(-0.3, 1.1, 's'); chair(-1.5, -0.1, 'w'); chair(0.9, -0.1, 'e');
    for (const z of [-1.6, -0.5, 0.6]) chair(LX1 - 0.45, z, 'e');
    levels[i] = L;
  }
  // ================================================================================================ 9th floor
  {
    const { L, b, furn, room, sign, blob, spare } = makeLevel(8, C.concrete);
    room('The 9th floor', -XI, -ZN, XI, ZN);
    for (const [x, z] of [[-4.3, -8], [-4.3, 8.5], [3, -8], [3, 8.5]]) furn(x - 0.25, 0, z - 0.25, x + 0.25, CH, z + 0.25, '#bdb9b0');
    for (const [x, z, sx, sz] of [[-6, -11, 1.1, 0.7], [1, -12, 0.8, 1.2], [-5.5, 0.5, 0.9, 0.9]]) { blob(x, 0.45, z, sx, 0.5, sz, '#d9d6cc'); L.walls.push([x - sx * 0.8, z - sz * 0.8, x + sx * 0.8, z + sz * 0.8]); }
    // where the mattresses go: forty-odd of them, in piles by the street windows and stood along the walls. All of them can be carried.
    for (const [px, pz, n] of [[-1.2, 11.6, 9], [0.1, 12.6, 7], [-2.6, 12.4, 8], [1.6, 11.2, 5], [-4.4, 11.9, 6]]) for (let k = 0; k < n; k++) spare(px + ((k * 37) % 7 - 3) * 0.03, 0.1 + k * 0.2, pz + ((k * 53) % 5 - 2) * 0.04, ((k * 29) % 9 - 4) * 0.05);
    for (let k = 0; k < 6; k++) spare(-XI + 0.42, 0.95, -6 + k * 1.05, Math.PI / 2, -1.33 + (k % 2) * 0.05);
    for (let k = 0; k < 4; k++) spare(5.2 + k * 0.28, 0.95, 13.6, 0.1 * k, -1.3);
    b(2.4, 0.95, -3.5, 2.44, 1.05, 3.5, '#f2c40f'); for (const z of [-3.5, 3.5]) b(2.38, 0, z - 0.03, 2.46, 1.05, z + 0.03, C.dark);
    L.walls.push([2.38, -3.53, 2.46, -0.9]); L.walls.push([2.38, 0.9, 2.46, 3.53]);
    sign([{ text: 'FLOOR 9 IS CLOSED' }, { text: 'No students past this point. Yes, you.', font: '500 52px "Avenir Next", Arial, sans-serif' }], 2.6, 0.9, 2.37, 1.75, 0, -Math.PI / 2, { bg: '#f2c40f', fg: '#1c1c1c', font: '700 96px "Avenir Next", Arial, sans-serif' });
    levels[8] = L;
  }

  for (const L of Object.values(levels)) {
    const mesh = L.P.mesh(mat); mesh.layers.set(NO_CAST); L.group.add(mesh); L.group.visible = false; group.add(L.group); delete L.P;
  }

  // the spiral stair: rectangular treads round a post, one full turn a floor, B2 up to the 2nd floor
  {
    const S = new Parts(), N = 20;
    for (let k = -2; k <= 0; k++) for (let j = 0; j < N; j++) {
      const th = (j + 0.5) / N * TURN, top = Y(k) + FLOOR_H * (j + 1) / N;
      S.add(new THREE.BoxGeometry(1.42, FLOOR_H / N + 0.02, 0.5).translate(1.04, top - FLOOR_H / N / 2, 0).rotateY(-th).translate(WELL.x, 0, WELL.z), j % 2 ? '#8d8f94' : '#9a9ca1');
    }
    S.add(new THREE.CylinderGeometry(0.33, 0.33, Y(1) - Y(-2) + 1.1, 14).translate(WELL.x, (Y(1) + Y(-2) + 1.1) / 2, WELL.z), C.dark);
    const stair = S.mesh(mat); stair.layers.set(NO_CAST); group.add(stair);
  }

  // ---- queries (world coordinates in, building coordinates inside)
  const levelOf = y => Math.min(HIGH, Math.max(LOW, Math.round((y - 0.05) / FLOOR_H)));
  const inWell = (x, z) => Math.hypot(x - WELL.x, z - WELL.z) < WELL.r;
  const within = (x, z, pad = 0) => Math.abs(x - ox) < XI + pad && Math.abs(z - oz) < ZN + 0.3 + pad;
  const theta = (x, z) => (Math.atan2(z - WELL.z, x - WELL.x) + TURN) % TURN;

  function groundAt(wx_, wz_, y) {
    const x = wx_ - ox, z = wz_ - oz;
    if (Math.abs(x) < W && z > D && z < D + 1.4) return Y(2) <= y + 0.6 ? Y(2) : null;                // the balcony
    if (Math.abs(x) >= W || Math.abs(z) >= D) return null;
    const well = inWell(x, z); let best = Y(LOW);
    for (let i = LOW; i <= HIGH; i++) { const s = Y(i); if (s > y + 0.6) break; if (!(well && holed(i))) best = s; }
    if (well) { const t = theta(x, z) / TURN; for (let k = -2; k <= 0; k++) { const h = Y(k) + FLOOR_H * t; if (h <= y + 0.6 && h > best) best = h; } }
    const L = levels[levelOf(y)];
    for (const t of L.tiers) if (x >= t.x0 && x < t.x1 && z > t.z0 && z < t.z1 && L.y + t.h <= y + 0.6) best = Math.max(best, L.y + t.h);
    return best;
  }

  const push = (pos, R, x0, z0, x1, z1) => { // circle against a box, both in building coordinates
    const cx = Math.min(Math.max(pos.x, x0), x1), cz = Math.min(Math.max(pos.z, z0), z1), dx = pos.x - cx, dz = pos.z - cz, d = Math.hypot(dx, dz);
    if (d >= R) return;
    if (d > 1e-5) { pos.x = cx + dx / d * R; pos.z = cz + dz / d * R; return; }
    const l = pos.x - x0, r = x1 - pos.x, t = pos.z - z0, bt = z1 - pos.z, m = Math.min(l, r, t, bt);
    if (m === l) pos.x = x0 - R; else if (m === r) pos.x = x1 + R; else if (m === t) pos.z = z0 - R; else pos.z = z1 + R;
  };
  // The underside of whatever is over someone whose feet are at y: the ceiling of their floor, a door header or
  // anything else low enough to walk under, the next turn of the stair, the balcony from the street. Infinity outdoors.
  function ceilingAt(wx_, wz_, y) {
    const x = wx_ - ox, z = wz_ - oz; let head = Infinity;
    for (const g of panes) if (g.high && y < g.y0 - 0.6 && wx_ > g.x0 - 0.3 && wx_ < g.x1 + 0.3 && Math.abs(wz_ - g.z) < 0.5) head = g.y0 - 0.12; // the bar over the front door, under the transom
    if (Math.abs(x) < W && z > D && z < D + 1.4) return Math.min(head, y < Y(2) - 0.6 ? Y(2) - 0.3 : Infinity, z < D + 0.2 ? Y(levelOf(y + 0.3)) + CH - 0.08 : Infinity); // within a hand of the face, in a broken window's opening, the wall above the glass is overhead too
    if (Math.abs(x) >= W || Math.abs(z) >= D) return head;
    const i = levelOf(y + 0.3), well = inWell(x, z); let j = i;
    while (well && j < HIGH && holed(j + 1)) j++; // up the stair's own shaft the ceiling is the top of the shaft
    let c = Math.min(head, Y(j) + CH - 0.08);
    if (well) { const t = theta(x, z) / TURN; for (let k = -2; k <= 0; k++) { const h = Y(k) + FLOOR_H * t; if (h > y + 1.2) c = Math.min(c, h - 0.22); } } // the treads one turn up
    for (const l of levels[i].lows) if (x > l[0] - 0.3 && x < l[2] + 0.3 && z > l[1] - 0.3 && z < l[3] + 0.3) c = Math.min(c, levels[i].y + l[4]);
    return c;
  }

  const p = { x: 0, z: 0 };
  function collide(pos, R) {
    p.x = pos.x - ox; p.z = pos.z - oz;
    if (Math.abs(p.x) > W + 3 || Math.abs(p.z) > D + 4) return;
    const i = levelOf(pos.y + 0.3), L = levels[i];
    for (let pass = 0; pass < 2; pass++) {
      for (const w of L.walls) push(p, R, w[0], w[1], w[2], w[3]);
      for (const g of panes) { // glass stops whoever overlaps it, unless it is broken and the opening is one a standing body fits through
        if (g.level === undefined || pos.y + 1.8 <= g.y0 || pos.y >= g.y1) continue;
        if (g.broken && pos.y >= g.y0 - 0.1 && pos.y + 1.8 <= g.y1 + 0.02) continue; // (these sills are at floor level: anyone lower than that is falling past the floor's edge, and the wall pushes them clear of it)
        push(p, R, g.x0 - ox, g.z - oz - 0.07, g.x1 - ox, g.z - oz + 0.07);
      }
      if (i === 2) { push(p, R, -W, D + 1.3, W, D + 1.45); push(p, R, -W - 0.1, D, -W + 0.06, D + 1.4); push(p, R, W - 0.06, D, W + 0.1, D + 1.4); }
    }
    if (welled(i) && Math.abs(p.x - WELL.x) < WELL.h && Math.abs(p.z - WELL.z) < WELL.h) { // on the stair: stay between post and wall
      let dx = p.x - WELL.x, dz = p.z - WELL.z, r = Math.hypot(dx, dz) || 1e-3;
      const gate = dx > 0 && Math.abs(dz) < 0.75 - R * 0.5, lim = Math.min(Math.max(r, 0.33 + R), gate ? 99 : WELL.r - R * 0.9);
      if (lim !== r) { dx *= lim / r; dz *= lim / r; r = lim; }
      if (pos.y > Y(1) - 0.7 && r < WELL.r) { const t = theta(p.x, p.z); if (t > 0.03 && t < Math.PI) { dx = r * Math.cos(-0.1); dz = r * Math.sin(-0.1); } } // top landing: the only way on is down
      if (pos.y < Y(-2) + 0.4 && r < WELL.r && theta(WELL.x + dx, WELL.z + dz) > Math.PI) { dx = r * Math.cos(0.08); dz = r * Math.sin(0.08); } // bottom: no walking in under the treads
      p.x = WELL.x + dx; p.z = WELL.z + dz;
    }
    pos.x = p.x + ox; pos.z = p.z + oz;
  }

  // can the camera be here? (only asked while the player is indoors)
  function solid(wx_, y, wz_, py) {
    const x = wx_ - ox, z = wz_ - oz, i = levelOf(py + 0.3), L = levels[i];
    if (Math.abs(x) > XI - 0.12 || z < -ZN + 0.12 || z > (i < 0 ? ZN - 0.12 : D + 1.2)) return true;
    const open = welled(i) && Math.abs(x - WELL.x) < WELL.h && Math.abs(z - WELL.z) < WELL.h;
    if (!open && (y > L.y + CH - 0.14 || y < L.y + 0.12)) return true;
    for (const w of L.walls) if (x > w[0] - 0.13 && x < w[2] + 0.13 && z > w[1] - 0.13 && z < w[3] + 0.13) return true;
    return false;
  }

  const roomAt = pos => {
    const x = pos.x - ox, z = pos.z - oz, L = levels[levelOf(pos.y + 0.3)]; let best = null;
    for (const r of L.rooms) if (x > r.x0 && x < r.x1 && z > r.z0 && z < r.z1 && (!best || (r.x1 - r.x0) * (r.z1 - r.z0) < (best.x1 - best.x0) * (best.z1 - best.z0))) best = r;
    return best?.name || '';
  };

  let shown = '';
  function update(pos, dt) {
    const inside = within(pos.x, pos.z, 0.2), near = Math.hypot(pos.x - ox, pos.z - oz) < 320, onWell = inside && inWell(pos.x - ox, pos.z - oz), cur = levelOf(pos.y + 0.3);
    let key = '';
    for (let i = LOW; i <= HIGH; i++) {
      const v = inside ? (Math.abs(Y(i) - pos.y) < FLOOR_H * 0.93 || (welled(i) && welled(cur) && Math.abs(i - cur) <= 1 && Math.hypot(pos.x - ox - WELL.x, pos.z - oz - WELL.z) < 9)) : (near && i === 0);
      levels[i].group.visible = v; if (v) key += i;
      if (nyu.backdrops[i]) nyu.backdrops[i].visible = !v;
    }
    shown = key;
    if (levels[0].group.visible && near) levels[0].clocks.tick();
    const bag = levels[-3].bag; // the bag rocks on its base and settles
    if (levels[-3].group.visible && (bag.ax || bag.az || bag.vx || bag.vz)) {
      bag.vx += (-bag.ax * 38 - bag.vx * 2.2) * dt; bag.vz += (-bag.az * 38 - bag.vz * 2.2) * dt; bag.ax += bag.vx * dt; bag.az += bag.vz * dt;
      if (Math.abs(bag.ax) + Math.abs(bag.az) + Math.abs(bag.vx) + Math.abs(bag.vz) < 0.002) bag.ax = bag.az = bag.vx = bag.vz = 0;
      bag.mesh.rotation.set(bag.az, 0, -bag.ax);
    }
    return { inside, onWell, level: cur };
  }

  return {
    group, levels, mattresses, beds, addSpare, levelOf, Y, plan: { XI, ZN, WELL, CORE, CARS, welled },
    // the nearest empty bed frame on this floor, if the player is standing by one
    // the bed you are standing at, whatever is or is not on it: the nearest one within reach
    bedNear(pos) { const i = levelOf(pos.y + 0.3); let best = null, bd = 1.9; for (const b of beds) { if (b.level !== i) continue; const d = Math.hypot(b.x - (pos.x - ox), b.z - (pos.z - oz)); if (d < bd) { bd = d; best = b; } } return best; },
    freeBed(pos) { const i = levelOf(pos.y + 0.3); let best = null, bd = 1.9; for (const b of beds) { if (b.m || b.level !== i) continue; const d = Math.hypot(b.x - (pos.x - ox), b.z - (pos.z - oz)); if (d < bd) { bd = d; best = b; } } return best; }, groundAt, ceilingAt, collide, solid, roomAt, update,
    isInside: pos => within(pos.x, pos.z, 0.2),
    atLift: pos => within(pos.x, pos.z) && pos.x - ox > CORE - 2.0 && pos.x - ox < CORE && Math.abs(pos.z - oz) < 3.4 && Math.abs(pos.y - Y(levelOf(pos.y))) < 0.3,
    // elevators: which car is nearer, where to stand in front of it and inside it, and how far its doors are open
    carNear: pos => (pos.z - oz > 0 ? 1 : 0),
    carSpots: e => ({ front: [ox + CORE - 0.95, oz + CARS[e]], inside: [ox + CORE + 1.12, oz + CARS[e]], cam: [ox + XI - 0.3, oz + CARS[e] + (e ? -0.62 : 0.62)] }),
    setDoor(i, e, t) { for (const m of levels[i].doors[e]) m.position.z = m.userData.zc + m.userData.s * (0.4 + 0.79 * t); },
    vendZ: -ZN + 0.85,
    hole: [ox - XI, oz - ZN - 0.3, ox + XI, oz + D - 0.02],
    // the punching bag, if the player is close enough to hit it
    bagNear: pos => { const b = levels[-3].bag; return levelOf(pos.y + 0.3) === -3 && Math.hypot(pos.x - ox - b.x, pos.z - oz - b.z) < 1.5 ? b : null; },
    hitBag(pos) { const b = levels[-3].bag, dx = b.x - (pos.x - ox), dz = b.z - (pos.z - oz), d = Math.hypot(dx, dz) || 1; b.vx += dx / d * 2.6; b.vz += dz / d * 2.6; },
    toLocal: (v, out) => out.set(v.x - ox, v.y, v.z - oz),
  };
}
