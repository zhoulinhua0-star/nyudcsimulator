// minimap.js: the map. Outdoors it is the real downtown, drawn as shapes every time (so it is sharp at any size):
// blocks, parks, roads with their real names, landmarks, trees, the Metro. Indoors it becomes a floor plan of the floor
// you are on: walls, furniture, room names, the elevators, the stair, the way out, and who is about.
// The round one turns with the camera; the full one (M, or a tap) has north up and lets you leaf through the floors.
import { toPts } from './geom.js';

const FONT = '"Avenir Next", "Helvetica Neue", Arial, sans-serif';
const C = { bg: '#211b2b', paving: '#2b2536', park: '#2d5741', grass: '#29493a', water: '#27476a', path: '#4b4359', casing: '#15111c', road: '#5d566e', main: '#6e6684', line: '#d8bd72',
  bld: '#443d55', edge: '#696080', nyu: '#a05fe0', nyuEdge: '#ecd9ff', shop: '#4f8fd0', tree: 'rgba(96,160,114,0.5)', ink: '#e4dcf5', halo: 'rgba(18,12,28,0.88)', parkInk: '#a8e0b8',
  out: '#15101d', slab: '#2a2338', wall: '#ece5fb', furn: 'rgba(255,255,255,0.14)', furnEdge: 'rgba(255,255,255,0.3)', lift: '#ffd166', stair: '#8fd3ff', exit: '#7dff9a' };
const short = n => n.replace(/ Northwest$/, ' NW').replace(/ Street\b/, ' St').replace(/ Avenue\b/, ' Ave').replace(/ Place\b/, ' Pl').replace(/ Terrace\b/, ' Ter').replace(/ Alley\b/, ' Aly');
// what a room is for, by its name: the tint it gets on the plan
const TINT = [[/class|B\d\d\d|auditorium|reading|piano/i, 'rgba(255,209,102,0.2)'], [/dorm|RLA|9th/i, 'rgba(126,170,255,0.2)'], [/lounge|common|entertain|open space|meeting/i, 'rgba(125,255,154,0.16)'],
  [/staff|guard|mail desk|office/i, 'rgba(255,140,170,0.18)'], [/laundry|vending|mailroom|fountain|stinky/i, 'rgba(110,225,225,0.17)'], [/lobby|landing/i, 'rgba(190,150,255,0.14)']];
const tint = name => (TINT.find(t => t[0].test(name)) || [0, null])[1];
const roomShort = n => n.replace(/ \(.*\)$/, '').replace(/^Classroom · .*/, 'Classroom').replace(/ · .*/, '');

export function createMinimap({ data, field, nyuId, shopId, interior, people, origin, floors, rooms }) {
  const [ox, oz] = origin, plan = interior.plan;
  // ---- the city, sorted into a grid of 80 m cells so that the round map only touches what is near ----------------
  const CELL = 80, grid = new Map(), all = { areas: [], paths: [], blds: [], trees: [], labels: [], marks: [] };
  const put = (kind, f, x0, z0, x1, z1) => { all[kind].push(f); for (let i = Math.floor(x0 / CELL); i <= Math.floor(x1 / CELL); i++) for (let j = Math.floor(z0 / CELL); j <= Math.floor(z1 / CELL); j++) { const key = i + ',' + j; let c = grid.get(key); if (!c) grid.set(key, c = { areas: [], paths: [], blds: [], trees: [], labels: [], marks: [] }); c[kind].push(f); } };
  const box = pts => { let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9; for (const [x, z] of pts) { x0 = Math.min(x0, x); z0 = Math.min(z0, z); x1 = Math.max(x1, x); z1 = Math.max(z1, z); } return [x0, z0, x1, z1]; };
  const shape = rings => { const p = new Path2D(); for (const r of rings) { p.moveTo(r[0][0], r[0][1]); for (const q of r) p.lineTo(q[0], q[1]); p.closePath(); } return p; };
  const mid = b => [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2];
  for (const a of data.areas) { const rings = a.rings.map(toPts), b = box(rings[0]); put('areas', { k: a.k, path: shape(rings) }, ...b); if (a.name && a.k === 'park' && !/Lawn/.test(a.name)) { const [x, z] = mid(b); put('labels', { n: a.name, x, z, park: true, size: Math.hypot(b[2] - b[0], b[3] - b[1]) }, x, z, x, z); } }
  for (const p of data.paths) { const pts = toPts(p.p), path = new Path2D(); path.moveTo(pts[0][0], pts[0][1]); for (const q of pts) path.lineTo(q[0], q[1]); const b = box(pts); put('paths', { k: p.k, w: p.w, path }, b[0] - p.w, b[1] - p.w, b[2] + p.w, b[3] + p.w); }
  for (const bl of data.buildings) { const rings = bl.rings.map(toPts), b = box(rings[0]), size = Math.hypot(b[2] - b[0], b[3] - b[1]); put('blds', { id: bl.id, path: shape(rings) }, ...b);
    const name = bl.id === nyuId ? 'NYU DC' : bl.id === shopId ? "Domino's" : bl.name; if (name) { const [x, z] = mid(b); put('labels', { n: name, x, z, bld: true, own: bl.id === nyuId || bl.id === shopId, size }, x, z, x, z); } }
  for (let i = 0; i < data.trees.length; i += 2) put('trees', [data.trees[i], data.trees[i + 1]], data.trees[i], data.trees[i + 1], data.trees[i], data.trees[i + 1]);
  // street names arrive a moment later (a second, smaller file): one label per stretch, spaced out along each street
  function setLabels(extra) {
    if (!extra) return; const kept = [];
    for (const s of extra.streets) { const pts = toPts(s.p); let len = 0; for (let i = 1; i < pts.length; i++) len += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); if (len < 28) continue;
      let run = 0; for (let i = 1; i < pts.length; i++) { const d = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); if (run + d >= len / 2) { const f = (len / 2 - run) / (d || 1), x = pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * f, z = pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * f, n = short(s.n);
        if (!kept.some(q => q.n === n && Math.hypot(q.x - x, q.z - z) < 60)) kept.push({ n, x, z, a: Math.atan2(pts[i][1] - pts[i - 1][1], pts[i][0] - pts[i - 1][0]), street: true, big: /primary|trunk|secondary/.test(s.k) }); break; } run += d; } }
    for (const l of kept) put('labels', l, l.x, l.z, l.x, l.z);
    for (const s of extra.stations) put('marks', { n: s.n, x: s.x, z: s.z }, s.x, s.z, s.x, s.z);
  }
  let stamp = 0;
  const near = (kind, cx, cz, R) => { if (R > 900) return all[kind]; const out = []; stamp++; for (let i = Math.floor((cx - R) / CELL); i <= Math.floor((cx + R) / CELL); i++) for (let j = Math.floor((cz - R) / CELL); j <= Math.floor((cz + R) / CELL); j++) { const c = grid.get(i + ',' + j); if (c) for (const f of c[kind]) if (f._s !== stamp) { f._s = stamp; out.push(f); } } return out; };

  // text that is always the same size on screen, whatever the map's scale and turn. turn: the angle the text runs at on the map (null: level with the screen)
  const words = (g, text, x, z, px, rot, turn, font, fill, halo = 3) => {
    g.save(); g.translate(x, z); let a = turn == null ? -rot : turn; if (turn != null && Math.cos(turn + rot) < 0) a += Math.PI; g.rotate(a); g.scale(1 / px, 1 / px);
    g.font = font; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.lineWidth = halo; g.strokeStyle = C.halo; g.strokeText(text, 0, 0); g.fillStyle = fill; g.fillText(text, 0, 0); g.restore();
  };
  // The city around (cx, cz) out to R metres. g is already set so that one unit is one metre; px is device pixels per metre, u device pixels per CSS pixel.
  function city(g, px, u, rot, cx, cz, R, full) {
    for (const a of near('areas', cx, cz, R)) { g.fillStyle = a.k === 'water' ? C.water : a.k === 'paving' ? C.paving : a.k === 'park' ? C.park : C.grass; g.fill(a.path, 'evenodd'); }
    const paths = near('paths', cx, cz, R); g.lineCap = g.lineJoin = 'round';
    g.strokeStyle = C.path; for (const p of paths) if (p.k !== 'road') { g.lineWidth = Math.max(1.1 * u / px, p.w * 0.8); g.stroke(p.path); }
    g.strokeStyle = C.casing; for (const p of paths) if (p.k === 'road') { g.lineWidth = p.w + Math.max(2.2, 1.6 * u / px); g.stroke(p.path); }
    for (const p of paths) if (p.k === 'road') { g.strokeStyle = p.w >= 12 ? C.main : C.road; g.lineWidth = Math.max(p.w, 1.3 * u / px); g.stroke(p.path); }
    if (!full) { g.strokeStyle = C.line; g.globalAlpha = 0.45; g.lineWidth = 0.4; g.setLineDash([3, 4]); g.lineCap = 'butt'; for (const p of paths) if (p.k === 'road' && p.w >= 10) g.stroke(p.path); g.setLineDash([]); g.globalAlpha = 1; }
    g.lineWidth = 0.8 * u / px; for (const b of near('blds', cx, cz, R)) { const own = b.id === nyuId; g.fillStyle = own ? C.nyu : b.id === shopId ? C.shop : C.bld; g.fill(b.path, 'evenodd'); g.strokeStyle = own ? C.nyuEdge : C.edge; g.stroke(b.path); }
    if (!full) { g.fillStyle = C.tree; g.beginPath(); for (const t of near('trees', cx, cz, R)) { g.moveTo(t[0] + 2.3, t[1]); g.arc(t[0], t[1], 2.3, 0, Math.PI * 2); } g.fill(); }
    // names: the ones that matter most first, and none on top of another
    const rank = l => (l.own ? 9 : l.park ? 6 : l.street ? (l.big ? 5 : 4) : 0);
    const placed = [], labels = near('labels', cx, cz, R).filter(l => Math.hypot(l.x - cx, l.z - cz) < R).sort((p, q) => rank(q) - rank(p) || Math.hypot(p.x - cx, p.z - cz) - Math.hypot(q.x - cx, q.z - cz));
    for (const l of labels) {
      if (l.bld && !l.own && (l.size * px < (full ? 40 : 62) * u || l.n.length > 30)) continue; if (l.park && l.size * px < 30 * u) continue;
      const fs = (l.own ? (full ? 10.5 : 9) : l.street ? (full ? 9 : 8) : l.park ? 9 : 8) * u, rad = (l.n.length * fs * 0.3 + 5 * u) / px * (full && l.street ? 1.7 : 1);
      if (placed.some(q => Math.hypot(q[0] - l.x, q[1] - l.z) < q[2] + rad)) continue; placed.push([l.x, l.z, rad]);
      words(g, l.street ? l.n.toUpperCase() : l.n, l.x, l.z, px, rot, l.street ? l.a : null, `${l.own ? 700 : l.street ? 600 : 500} ${l.park ? 'italic ' : ''}${fs}px ${FONT}`, l.own ? '#ffffff' : l.park ? C.parkInk : l.street ? C.ink : 'rgba(228,220,245,0.72)', (l.own ? 3.5 : 3) * u);
    }
    for (const m of near('marks', cx, cz, R)) { g.save(); g.translate(m.x, m.z); g.rotate(-rot); g.scale(1 / px, 1 / px); g.beginPath(); g.arc(0, 0, 7.5 * u, 0, Math.PI * 2); g.fillStyle = '#1b2f55'; g.fill(); g.lineWidth = 1.5 * u; g.strokeStyle = '#ffffff'; g.stroke(); g.fillStyle = '#fff'; g.font = `800 ${9.5 * u}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('M', 0, 0.5 * u); g.restore();
      if (full || Math.hypot(m.x - cx, m.z - cz) < R * 0.8) words(g, m.n, m.x, m.z + 15 * u / px * Math.cos(rot), px, rot, null, `600 ${8.5 * u}px ${FONT}`, '#cfe0ff'); }
  }
  // One floor of the building, in its own metres (x east, z south, the middle of the building at 0, 0).
  function floor(g, px, u, rot, i, full) {
    const L = interior.levels[i], { XI, ZN } = plan; if (!L) return;
    g.fillStyle = C.slab; g.fillRect(-XI, -ZN, XI * 2, ZN * 2);
    for (const r of L.rooms) { const t = tint(r.name); if (t) { g.fillStyle = t; g.fillRect(r.x0, r.z0, r.x1 - r.x0, r.z1 - r.z0); } }
    // furniture first (soft), then walls (bright): a wall is anything long and thin
    const thin = w => Math.min(w[2] - w[0], w[3] - w[1]) <= 0.32 && !w.f;
    g.fillStyle = C.furn; g.strokeStyle = C.furnEdge; g.lineWidth = 0.7 * u / px; for (const w of L.walls) if (!thin(w)) { g.fillRect(w[0], w[1], w[2] - w[0], w[3] - w[1]); g.strokeRect(w[0], w[1], w[2] - w[0], w[3] - w[1]); }
    if (plan.welled(i)) { const W = plan.WELL; g.beginPath(); g.arc(W.x, W.z, W.r, 0, Math.PI * 2); g.fillStyle = 'rgba(143,211,255,0.16)'; g.fill(); g.strokeStyle = C.stair; g.lineWidth = 1.2 * u / px; g.stroke(); g.beginPath(); for (let k = 0; k < 12; k++) { const a = k * Math.PI / 6; g.moveTo(W.x + Math.cos(a) * 0.45, W.z + Math.sin(a) * 0.45); g.lineTo(W.x + Math.cos(a) * W.r, W.z + Math.sin(a) * W.r); } g.lineWidth = 0.7 * u / px; g.stroke(); }
    for (const cz of plan.CARS) { g.fillStyle = 'rgba(255,209,102,0.22)'; g.strokeStyle = C.lift; g.lineWidth = 1.2 * u / px; g.fillRect(plan.CORE + 0.1, cz - 0.95, XI - plan.CORE - 0.2, 1.9); g.strokeRect(plan.CORE + 0.1, cz - 0.95, XI - plan.CORE - 0.2, 1.9); }
    const minW = Math.max(0.14, 1.5 * u / px); g.fillStyle = C.wall; for (const w of L.walls) if (thin(w)) { const dx = w[2] - w[0], dz = w[3] - w[1]; if (dx < dz) g.fillRect((w[0] + w[2]) / 2 - Math.max(dx, minW) / 2, w[1], Math.max(dx, minW), dz); else g.fillRect(w[0], (w[1] + w[3]) / 2 - Math.max(dz, minW) / 2, dx, Math.max(dz, minW)); }
    g.strokeStyle = C.wall; g.lineWidth = Math.max(0.22, 2 * u / px); g.strokeRect(-XI, -ZN, XI * 2, ZN * 2);
    if (i === 0) { g.fillStyle = C.exit; g.fillRect(-1.1, ZN - 0.2, 2.2, 0.55); words(g, 'EXIT', 0, ZN + 1.5, px, rot, null, `700 ${8.5 * u}px ${FONT}`, C.exit); }
    // room names, where there is room for them
    const placed = [];
    for (const r of [...L.rooms].sort((p, q) => (q.x1 - q.x0) * (q.z1 - q.z0) - (p.x1 - p.x0) * (p.z1 - p.z0))) {
      const n = roomShort(r.name); if (/^(Hallway|Stairs)$/.test(n)) continue; const fs = (full ? 10 : 8.5) * u, wide = n.length * fs * 0.56 / px, x = (r.x0 + r.x1) / 2, z = (r.z0 + r.z1) / 2, span = Math.max(r.x1 - r.x0, r.z1 - r.z0);
      if (wide > span * 1.5 || placed.some(q => Math.hypot(q[0] - x, q[1] - z) < q[2] + wide / 2)) continue; placed.push([x, z, wide / 2]);
      words(g, n, x, z, px, rot, null, `600 ${fs}px ${FONT}`, C.ink);
    }
    const icon = (t, x, z, col) => words(g, t, x, z, px, rot, null, `700 ${(full ? 8 : 7) * u}px ${FONT}`, col, 2.5 * u);
    for (const cz of plan.CARS) icon('LIFT', (plan.CORE + XI) / 2, cz, C.lift); if (plan.welled(i)) icon('STAIRS', plan.WELL.x, plan.WELL.z, C.stair);
    if (rooms?.spots) for (const s of rooms.spots) if (s.levels.includes(i) && !s.secret) { g.save(); g.translate(s.x, s.z); g.rotate(Math.PI / 4 - rot); const d = 2.6 * u / px; g.fillStyle = '#d9b8ff'; g.fillRect(-d, -d, d * 2, d * 2); g.restore(); } // something to do here
    for (const p of people.people) if (p.level === i && !p.out) { g.beginPath(); g.arc(p.g.position.x, p.g.position.z, 3.2 * u / px, 0, Math.PI * 2); g.fillStyle = p.role === 'prof' ? '#ffd166' : p.role === 'staff' || p.role === 'guard' || p.role === 'rla' ? '#7fd1ff' : '#f2ecff'; g.globalAlpha = p.asleep ? 0.45 : 1; g.fill(); g.globalAlpha = 1; g.lineWidth = 1 * u / px; g.strokeStyle = C.out; g.stroke(); }
  }

  const mini = document.getElementById('mini'), mc = mini.getContext('2d'), dpr = Math.min(devicePixelRatio || 1, 3);
  const full = document.getElementById('map-canvas'), fc = full.getContext('2d');
  let last = 0, W = 0, was = '';
  const arrow = (g, x, y, a, s) => { g.save(); g.translate(x, y); g.rotate(a); g.beginPath(); g.moveTo(0, -s); g.lineTo(s * 0.72, s * 0.85); g.lineTo(0, s * 0.42); g.lineTo(-s * 0.72, s * 0.85); g.closePath(); g.fillStyle = '#ffffff'; g.fill(); g.lineWidth = s * 0.22; g.strokeStyle = 'rgba(20,9,31,0.9)'; g.stroke(); g.restore(); };
  const chip = (g, text, x, y, u, bg = 'rgba(20,9,31,0.85)', fg = '#fff') => { g.font = `700 ${10 * u}px ${FONT}`; const w = Math.max(17 * u, g.measureText(text).width + 10 * u), h = 17 * u; g.fillStyle = bg; g.beginPath(); g.roundRect ? g.roundRect(x - w / 2, y - h / 2, w, h, h / 2) : g.rect(x - w / 2, y - h / 2, w, h); g.fill(); g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, x, y + 0.5 * u); };
  return {
    setLabels,
    // the round one: the world turns, the arrow stays pointing up. where: { inside, level }
    draw(pos, camYaw, bodyYaw, t, mark = null, where = null) {
      const inside = !!(where && where.inside), key = inside ? 'in' + where.level : 'out';
      if (t - last < (inside ? 50 : 66) && key === was) return; last = t; was = key;
      const cw = mini.clientWidth || 168; if (cw !== W) { W = cw; mini.width = mini.height = Math.round(W * dpr); }
      const S = mini.width, r = S / 2, R = inside ? 13.5 : 62, px = r / R; // R: how many metres from you to the rim
      mc.save(); mc.clearRect(0, 0, S, S); mc.beginPath(); mc.arc(r, r, r - 1, 0, Math.PI * 2); mc.clip();
      mc.fillStyle = inside ? C.out : C.bg; mc.fillRect(0, 0, S, S);
      mc.translate(r, r); mc.rotate(camYaw); mc.scale(px, px);
      if (inside) { mc.translate(-(pos.x - ox), -(pos.z - oz)); floor(mc, px, dpr, camYaw, where.level, false); }
      else { mc.translate(-pos.x, -pos.z); city(mc, px, dpr, camYaw, pos.x, pos.z, R * 1.05, false); }
      mc.restore();
      if (mark) { // where the job is: a violet dot, held on the rim when it is off the map
        const vx = (mark.x - pos.x) * px, vz = (mark.z - pos.z) * px, cs = Math.cos(camYaw), sn = Math.sin(camYaw); let mx = vx * cs - vz * sn, my = vx * sn + vz * cs; const far = Math.hypot(mx, my), lim = r - 9 * dpr; if (far > lim) { mx *= lim / far; my *= lim / far; }
        mc.beginPath(); mc.arc(r + mx, r + my, 5.5 * dpr, 0, Math.PI * 2); mc.fillStyle = '#d9b8ff'; mc.fill(); mc.lineWidth = 2 * dpr; mc.strokeStyle = '#14091f'; mc.stroke(); }
      arrow(mc, r, r, camYaw - bodyYaw, 8 * dpr);
      const nx = r + Math.sin(camYaw) * (r - 13 * dpr), ny = r - Math.cos(camYaw) * (r - 13 * dpr); // where north is on the rim
      chip(mc, 'N', nx, ny, dpr);
      if (inside) chip(mc, floors(where.level), r, S - 15 * dpr, dpr, '#57068c'); // which floor this is a plan of
    },
    // the full map: north up. view: 'city', or a floor number; here: where you are ({ inside, level })
    drawFull(pos, bodyYaw, view, here) {
      const side = Math.min(full.clientWidth, full.clientHeight) || 600, S = Math.round(side * dpr); full.width = full.height = S;
      fc.save();
      if (view === 'city') {
        const ext = Math.max(field.W, field.D), px = S / ext; fc.fillStyle = C.bg; fc.fillRect(0, 0, S, S); fc.scale(px, px); fc.translate(-field.x0, -field.z0);
        city(fc, px, dpr, 0, field.x0 + field.W / 2, field.z0 + field.D / 2, 1e6, true); fc.restore();
        arrow(fc, (pos.x - field.x0) * px, (pos.z - field.z0) * px, -bodyYaw, 9 * dpr);
      } else {
        const { XI, ZN } = plan, px = Math.min(S / (XI * 2 + 5), S / (ZN * 2 + 7)); fc.fillStyle = C.out; fc.fillRect(0, 0, S, S); fc.translate(S / 2, S / 2); fc.scale(px, px);
        floor(fc, px, dpr, 0, view, true); fc.restore();
        if (here && here.inside && here.level === view) arrow(fc, S / 2 + (pos.x - ox) * px, S / 2 + (pos.z - oz) * px, -bodyYaw, 9 * dpr);
      }
    },
  };
}
