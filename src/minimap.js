// minimap.js: the map, painted once from the same data as the world, then shown two ways: a round minimap that
// turns with the camera, and a full map on M. Each frame only copies a rotated crop and draws the arrow.
import { toPts } from './geom.js';

export function createMinimap({ data, field, nyuId, shopId }) {
  const S = 1024, k = S / Math.max(field.W, field.D), X = x => (x - field.x0) * k, Z = z => (z - field.z0) * k;
  const base = document.createElement('canvas'); base.width = base.height = S;
  const c = base.getContext('2d');
  c.fillStyle = '#2a2433'; c.fillRect(0, 0, S, S);
  const ring = r => { c.moveTo(X(r[0][0]), Z(r[0][1])); for (const p of r) c.lineTo(X(p[0]), Z(p[1])); c.closePath(); };
  for (const a of data.areas) if (['grass', 'park', 'wood', 'pitch'].includes(a.k)) { c.fillStyle = '#3f5a44'; c.beginPath(); a.rings.map(toPts).forEach(ring); c.fill('evenodd'); }
  c.lineCap = c.lineJoin = 'round';
  for (const [kind, col, min] of [['path', '#3a3346', 1], ['road', '#655d73', 1.6]]) { c.strokeStyle = col; for (const p of data.paths) if (p.k === kind) { const pts = toPts(p.p); c.lineWidth = Math.max(min, p.w * k); c.beginPath(); c.moveTo(X(pts[0][0]), Z(pts[0][1])); for (const q of pts) c.lineTo(X(q[0]), Z(q[1])); c.stroke(); } }
  for (const b of data.buildings) { c.fillStyle = b.id === nyuId ? '#a05fe0' : b.id === shopId ? '#4f8fd0' : '#4a4358'; c.beginPath(); b.rings.map(toPts).forEach(ring); c.fill('evenodd'); }

  const mini = document.getElementById('mini'), mc = mini.getContext('2d'), dpr = Math.min(devicePixelRatio || 1, 2), W = 168;
  mini.width = mini.height = W * dpr;
  const full = document.getElementById('map-canvas'), fc = full.getContext('2d');
  let last = 0;
  const arrow = (g, x, y, a, s) => { g.save(); g.translate(x, y); g.rotate(a); g.beginPath(); g.moveTo(0, -s); g.lineTo(s * 0.72, s * 0.85); g.lineTo(0, s * 0.42); g.lineTo(-s * 0.72, s * 0.85); g.closePath(); g.fillStyle = '#ffffff'; g.fill(); g.lineWidth = s * 0.22; g.strokeStyle = 'rgba(20,9,31,0.9)'; g.stroke(); g.restore(); };
  return {
    // the round one: the world turns, the arrow stays pointing up
    draw(pos, camYaw, bodyYaw, t, mark = null) {
      if (t - last < 60) return; last = t;
      const r = W * dpr / 2, zoom = 1.35 * dpr / k * k; // px per metre on screen
      mc.save(); mc.clearRect(0, 0, W * dpr, W * dpr); mc.beginPath(); mc.arc(r, r, r - 1, 0, Math.PI * 2); mc.clip();
      mc.fillStyle = '#2a2433'; mc.fillRect(0, 0, W * dpr, W * dpr);
      mc.translate(r, r); mc.rotate(camYaw); mc.scale(zoom / k, zoom / k); mc.drawImage(base, -X(pos.x), -Z(pos.z));
      mc.restore();
      if (mark) { // where the job is: a violet dot, held on the rim when it is off the map
        const vx = (mark.x - pos.x) * zoom, vz = (mark.z - pos.z) * zoom, cs = Math.cos(camYaw), sn = Math.sin(camYaw); let mx = vx * cs - vz * sn, my = vx * sn + vz * cs; const far = Math.hypot(mx, my), lim = r - 9 * dpr; if (far > lim) { mx *= lim / far; my *= lim / far; }
        mc.beginPath(); mc.arc(r + mx, r + my, 5.5 * dpr, 0, Math.PI * 2); mc.fillStyle = '#d9b8ff'; mc.fill(); mc.lineWidth = 2 * dpr; mc.strokeStyle = '#14091f'; mc.stroke(); }
      arrow(mc, r, r, camYaw - bodyYaw, 8 * dpr);
      const nx = r + Math.sin(camYaw) * -(r - 13 * dpr) * -1, ny = r - Math.cos(camYaw) * (r - 13 * dpr); // where north is on the rim
      mc.fillStyle = 'rgba(20,9,31,0.85)'; mc.beginPath(); mc.arc(nx, ny, 8.5 * dpr, 0, Math.PI * 2); mc.fill();
      mc.fillStyle = '#fff'; mc.font = `600 ${10 * dpr}px "Avenir Next", Arial, sans-serif`; mc.textAlign = 'center'; mc.textBaseline = 'middle'; mc.fillText('N', nx, ny + 0.5 * dpr);
    },
    // the full map: north up, you as an arrow, your building in violet
    drawFull(pos, bodyYaw) {
      const side = Math.min(full.clientWidth, full.clientHeight) || 600; full.width = full.height = side * dpr;
      fc.drawImage(base, 0, 0, side * dpr, side * dpr);
      arrow(fc, X(pos.x) / S * side * dpr, Z(pos.z) / S * side * dpr, -bodyYaw, 9 * dpr);
    },
  };
}
