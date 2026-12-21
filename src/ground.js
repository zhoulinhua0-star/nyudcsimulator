// ground.js: paint land cover into one canvas texture that the terrain shader samples in world space.
//
// Order matters (later paints over earlier): base ground, lawns and parks, woods, pitches, paving, water, then roads,
// paths and steps as round-capped strokes of their real width. Variation at two scales (big soft patches, small dabs)
// keeps large lawns from reading as flat fills. A second, coarse mask (1 px per metre) records where trees must not
// grow (paths, roads, water, pitches, paving); trees.js asks it through blocked(x, z).
import * as THREE from 'three';
import { palette } from './look.js';
import { toPts, rng } from './geom.js';

const AREA_ORDER = ['grass', 'park', 'wood', 'pitch', 'paving', 'water'];
const NO_TREES = new Set(['pitch', 'paving', 'water']);

function paint(ctx, data, field, s, mask) {
  const { x0, z0 } = field, X = x => (x - x0) * s, Z = z => (z - z0) * s;
  const ring = r => { ctx.moveTo(X(r[0][0]), Z(r[0][1])); for (const p of r) ctx.lineTo(X(p[0]), Z(p[1])); ctx.closePath(); };
  for (const k of AREA_ORDER) {
    if (mask && !NO_TREES.has(k)) continue;
    ctx.fillStyle = mask ? '#fff' : palette[k];
    for (const a of data.areas) if (a.k === k) { ctx.beginPath(); a.rings.map(toPts).forEach(ring); ctx.fill('evenodd'); }
  }
  ctx.lineCap = ctx.lineJoin = 'round';
  if (!mask) { // a curb line under every street, so the asphalt has an edge
    ctx.strokeStyle = palette.curb;
    for (const p of data.paths) if (p.k === 'road') {
      const pts = toPts(p.p);
      ctx.lineWidth = (p.w + 0.7) * s; ctx.beginPath(); ctx.moveTo(X(pts[0][0]), Z(pts[0][1]));
      for (const q of pts) ctx.lineTo(X(q[0]), Z(q[1]));
      ctx.stroke();
    }
  }
  for (const k of ['road', 'path', 'steps']) {
    ctx.strokeStyle = mask ? '#fff' : palette[k];
    for (const p of data.paths) if (p.k === k) {
      const pts = toPts(p.p);
      ctx.lineWidth = (p.w + (mask ? 2 : 0)) * s;
      ctx.beginPath(); ctx.moveTo(X(pts[0][0]), Z(pts[0][1]));
      for (const q of pts) ctx.lineTo(X(q[0]), Z(q[1]));
      ctx.stroke();
    }
  }
  if (!mask) { // a broken yellow line down the middle of the wider streets, white stop bars where they end
    ctx.save(); ctx.lineCap = 'butt'; ctx.strokeStyle = '#cdb95a'; ctx.setLineDash([3 * s, 4.5 * s]); ctx.lineWidth = Math.max(1, 0.22 * s);
    for (const p of data.paths) if (p.k === 'road' && p.w >= 9) { const pts = toPts(p.p); ctx.beginPath(); ctx.moveTo(X(pts[0][0]), Z(pts[0][1])); for (const q of pts) ctx.lineTo(X(q[0]), Z(q[1])); ctx.stroke(); }
    ctx.restore(); ctx.lineCap = ctx.lineJoin = 'round';
  }
}

export function paintGround(data, field, renderer, isBuilding = () => false) {
  const s = Math.min(3.4, 4096 / Math.max(field.W, field.D)); // pixels per metre
  const canvas = document.createElement('canvas');
  canvas.width = Math.ceil(field.W * s); canvas.height = Math.ceil(field.D * s);
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = palette.ground; ctx.fillRect(0, 0, canvas.width, canvas.height);
  paint(ctx, data, field, s, false);
  // variation: big soft patches, then small dabs, both faint so the palette still reads
  const r = rng(1);
  for (let i = 0; i < canvas.width * canvas.height / 9000; i++) {
    const x = r() * canvas.width, y = r() * canvas.height, rad = (8 + r() * 30) * s;
    const g = ctx.createRadialGradient(x, y, 0, x, y, rad);
    g.addColorStop(0, r() < 0.5 ? 'rgba(0,0,0,0.06)' : 'rgba(255,255,240,0.06)'); g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g; ctx.fillRect(x - rad, y - rad, rad * 2, rad * 2);
  }
  for (let i = 0; i < canvas.width * canvas.height / 120; i++) {
    ctx.fillStyle = r() < 0.5 ? 'rgba(0,0,0,0.035)' : 'rgba(255,255,255,0.035)';
    ctx.fillRect(r() * canvas.width, r() * canvas.height, 1 + r() * 2 * s, 1 + r() * 2 * s);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = renderer.capabilities.getMaxAnisotropy();

  // tree mask, 1 px per metre
  const m = document.createElement('canvas');
  m.width = Math.ceil(field.W); m.height = Math.ceil(field.D);
  const mc = m.getContext('2d', { willReadFrequently: true });
  paint(mc, data, field, 1, true);
  const px = mc.getImageData(0, 0, m.width, m.height).data;
  const blocked = (x, z) => {
    const i = Math.floor(x - field.x0), j = Math.floor(z - field.z0);
    return i < 0 || j < 0 || i >= m.width || j >= m.height || px[(j * m.width + i) * 4] > 127;
  };
  // street lamps: every ~34 m along the wider streets, alternating sides, never inside a building footprint
  const lamps = [];
  for (const p of data.paths) if (p.k === 'road' && p.w >= 8) {
    const pts = toPts(p.p); let carry = 17, side = 1;
    for (let i = 0; i < pts.length - 1; i++) {
      const [ax, az] = pts[i], [bx, bz] = pts[i + 1], L = Math.hypot(bx - ax, bz - az); if (L < 0.1) continue;
      const ux = (bx - ax) / L, uz = (bz - az) / L;
      for (; carry < L; carry += 34, side = -side) {
        const o = (p.w / 2 + 1.3) * side, x = ax + ux * carry - uz * o, z = az + uz * carry + ux * o;
        if (!isBuilding(x, z)) lamps.push([x, z, Math.atan2(ux * side, uz * side)]);
      }
      carry -= L;
    }
  }
  const lc = document.createElement('canvas'); lc.width = lc.height = 1024;
  const lx = lc.getContext('2d'), ls = 1024 / Math.max(field.W, field.D);
  lx.fillStyle = '#000'; lx.fillRect(0, 0, 1024, 1024); lx.globalCompositeOperation = 'lighter';
  for (const [x, z] of lamps) {
    const px = (x - field.x0) * ls, pz = (z - field.z0) * ls, rad = 15 * ls, g = lx.createRadialGradient(px, pz, 0, px, pz, rad);
    g.addColorStop(0, 'rgba(255,255,255,0.8)'); g.addColorStop(0.4, 'rgba(255,255,255,0.28)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    lx.fillStyle = g; lx.fillRect(px - rad, pz - rad, rad * 2, rad * 2);
  }
  const lampTexture = new THREE.CanvasTexture(lc);
  return { texture: tex, blocked, lamps, lampTexture };
}
