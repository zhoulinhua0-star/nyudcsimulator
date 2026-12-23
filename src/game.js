// game.js: the things you can do. Collision against the city, breaking street-level glass, and the sounds.
import * as THREE from 'three';
import { inside, closest, rng } from './geom.js';
import { NO_CAST } from './shadows.js';

// What the player and the camera can and cannot pass through: building footprints, plus a few extra boxes
// (storefronts that stand proud of their wall).
export function createWorld({ heightAt, buildings, blockers = [], interior, skipId, shop, canopy }) {
  const self = { focus: null, dynamic: [] };
  // the shop (Domino's): through its doorway you are in a room inside another building's footprint
  // ways in: the doorway, and any window that has been broken (you step over the sill)
  const gaps = p => [shop.door, ...shop.panes.filter(g => g.broken && (p.y === undefined || p.y + 1.8 <= g.y1 + 0.02)).map(g => [g.x0, g.x1])], gapAt = (p, pad = 0) => gaps(p).find(d => p.x > d[0] + pad && p.x < d[1] - pad); // a broken window is a way in for anyone whose head clears its top
  const paneBoxes = () => (shop ? shop.panes.filter(g => !g.broken).map(g => [g.x0 - 0.06, shop.zf - 0.62, g.x1 + 0.06, shop.zf + 0.25]) : []);
  const inDoor = (p, pad = 0) => !!gapAt(p, pad), inShop = p => !!shop && p.z > shop.zf - 0.75 && p.z < shop.z1 && p.x > shop.x0 - 0.2 && p.x < shop.x1 + 0.2 && (p.z > shop.zf + 0.3 || inDoor(p));
  const shopCollide = (p, R) => {
    const d = gapAt(p); if (p.z < shop.zf + 0.3 + R && d) { p.x = Math.min(Math.max(p.x, d[0] + R), d[1] - R); return; } // in the doorway, or climbing through a broken window
    p.z = Math.min(Math.max(p.z, shop.zf + 0.3 + R), shop.z1 - R); p.x = Math.min(Math.max(p.x, shop.x0 + R), shop.x1 - R);
    for (const [x0, z0, x1, z1] of shop.blocks) { const cx = Math.min(Math.max(p.x, x0), x1), cz = Math.min(Math.max(p.z, z0), z1), dx = p.x - cx, dz = p.z - cz, d = Math.hypot(dx, dz); if (d < R && d > 1e-4) { p.x = cx + dx / d * R; p.z = cz + dz / d * R; } }
  };
  const underCanopy = (x, z, pad = 0) => !!canopy && x > canopy[0] - pad && x < canopy[2] + pad && z > canopy[1] - pad && z < canopy[3] + pad; // the entrance canopy: [x0, z0, x1, z1, underside, top]
  const at = { x: 0, z: 0 }, spot = (x, z) => { at.x = x; at.z = z; return at; }; // one scratch point for the per-frame questions
  const near = (x, z, R) => { const s = new Set(); for (const [a, b] of [[R, R], [-R, R], [R, -R], [-R, -R]]) for (const r of buildings.grid.at(x + a, z + b)) s.add(r); return s; };
  return Object.assign(self, {
    groundAt: (x, z, y = 0.6) => Math.max(self.pile ? self.pile(x, z, y) : -1e9, underCanopy(x, z, 0.3) && y + 0.6 >= canopy[5] ? canopy[5] : -1e9, interior.groundAt(x, z, y) ?? (shop && z > shop.zf - 0.5 && z < shop.zf && x > shop.x0 && x < shop.door[0] - 0.1 ? 0.3 : heightAt(x, z))), // the window sill is a step; a pile of mattresses is a floor; so is the top of the canopy
    // what is overhead for someone whose feet are at y (Infinity under open sky): jumps stop here, the way falls stop at groundAt
    ceilingAt: (x, z, y) => Math.min(interior.ceilingAt(x, z, y), shop && inShop(spot(x, z)) ? shop.ceiling - 0.2 : Infinity, underCanopy(x, z, 0.3) && y + 0.6 < canopy[5] ? canopy[4] : Infinity),
    boom: () => (self.focus && (interior.isInside(self.focus) || (inShop(self.focus) && self.focus.z > shop.zf)) ? 2.5 : null),
    collide(pos, R) {
      for (let pass = 0; pass < 2; pass++) { // twice, so a corner between two buildings settles
        for (const b of near(pos.x, pos.z, R)) {
          if (b.id === skipId || (shop && b.id === shop.id && inShop(pos)) || pos.y + 1.8 < b.base - 2) continue; // no roof is a floor here, so being above one is no reason to pass through its walls
          let best = null;
          for (const r of b.rings) for (let i = 0; i < r.length; i++) {
            const c = closest(pos.x, pos.z, ...r[i], ...r[(i + 1) % r.length]);
            if (!best || c[2] < best[2]) best = c;
          }
          if (!best) continue;
          const d = Math.sqrt(best[2]), into = inside(b.rings, pos.x, pos.z);
          if (!into && d >= R) continue;
          const nx = (pos.x - best[0]) / (d || 1), nz = (pos.z - best[1]) / (d || 1), s = into ? -1 : 1;
          pos.x = best[0] + nx * s * R; pos.z = best[1] + nz * s * R;
        }
        for (const [x0, z0, x1, z1] of blockers.concat(self.dynamic, paneBoxes())) {
          const cx = Math.min(Math.max(pos.x, x0), x1), cz = Math.min(Math.max(pos.z, z0), z1), dx = pos.x - cx, dz = pos.z - cz, d = Math.hypot(dx, dz);
          if (d >= R) continue;
          if (d > 1e-4) { pos.x = cx + dx / d * R; pos.z = cz + dz / d * R; }
          else if (Math.min(pos.x - x0, x1 - pos.x) < Math.min(pos.z - z0, z1 - pos.z)) pos.x = pos.x - x0 < x1 - pos.x ? x0 - R : x1 + R;
          else pos.z = pos.z - z0 < z1 - pos.z ? z0 - R : z1 + R;
        }
      }
      interior.collide(pos, R);
      if (shop && inShop(pos)) shopCollide(pos, R);
      if (self.soft) self.soft(pos, R);
    },
    inShop: p => inShop(p) && p.z > shop.zf,
    noRide: p => interior.isInside(p) || (inShop(p) && p.z > shop.zf - 0.3),
    solid: (x, y, z) => (self.focus && interior.isInside(self.focus) ? interior.solid(x, y, z, self.focus.y)
      : shop && inShop(self.focus) && self.focus.z > shop.zf ? (y > shop.ceiling - 0.15 || y < 0.15 || x < shop.x0 + 0.15 || x > shop.x1 - 0.15 || z > shop.z1 - 0.15 || z < shop.zf - 1.5 || shop.blocks.some(b => y < 1.9 && x > b[0] - 0.12 && x < b[2] + 0.12 && z > b[1] - 0.12 && z < b[3] + 0.12))
      : y < heightAt(x, z) + 0.25
      || buildings.grid.at(x, z).some(b => y < b.top + 0.7 && y > b.base - 3 && inside(b.rings, x, z))
      || blockers.some(b => y < 4.2 && x > b[0] - 0.2 && x < b[2] + 0.2 && z > b[1] - 0.2 && z < b[3] + 0.2)),
  });
}

// ---- sound: all synthesised, nothing to download
export function createAudio() {
  let ctx = null, on = true, street = true, cityGain = null, pat = null, music = null, musicKind = ''; const next = { siren: 80, horn: 4, voices: 3 }; let patDist = 1e9, patUntil = 0;
  const ready = () => { if (!ctx) { try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { return null; } } if (ctx.state === 'suspended') ctx.resume(); return on ? ctx : null; };
  return {
    set on(v) { on = v; if (music) music.gain.gain.setTargetAtTime(v ? 0.5 : 0, ctx.currentTime, 0.08); else if (v && musicKind) this.music(musicKind); }, get on() { return on; }, // sound off is the earbuds off too, and back on brings the station back
    set street(v) { street = v; }, get street() { return street; }, // the city's own noise, separately from the game's sounds
    unlock: () => { ready(); },
    // Earbuds: three stations, made here a bar at a time and scheduled a quarter of a second ahead. null is off.
    get musicKind() { return musicKind; },
    music(kind) {
      if (music) { clearInterval(music.timer); const g = music.gain; g.gain.setTargetAtTime(0, ctx.currentTime, 0.08); setTimeout(() => g.disconnect(), 500); music = null; }
      musicKind = kind || ''; const c = kind && ready(); if (!c) return;
      const out = c.createGain(); out.gain.value = 0.0001; out.gain.setTargetAtTime(0.5, c.currentTime, 0.4); out.connect(c.destination);
      const note = (f, t, len, type, vol) => { const o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.value = f; g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + len); o.connect(g).connect(out); o.start(t); o.stop(t + len + 0.05); };
      const drum = (t, f0, f1, len, vol) => { const o = c.createOscillator(), g = c.createGain(); o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + len); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + len); o.connect(g).connect(out); o.start(t); o.stop(t + len + 0.02); };
      const play = {
        lofi: Object.assign((k, t) => { const bar = Math.floor(k / 8) % 4, root = [174.6, 164.8, 146.8, 130.8][bar]; if (k % 8 === 0) for (const m of [1, 1.25, 1.5, 1.875]) note(root * m, t, 3.0, 'triangle', 0.035); if (k % 4 === 0) drum(t, 110, 45, 0.24, 0.22); if (k % 2) note(6200, t, 0.03, 'square', 0.006); if (k % 8 === 5 || k % 16 === 11) note(root * [3, 3.375, 4, 4.5][(k * 7) % 4], t, 0.5, 'sine', 0.04); }, { dt: 60 / 72 / 2 }),
        gogo: Object.assign((k, t) => { const s = k % 16; if ([0, 3, 6, 8, 10, 11, 14].includes(s)) drum(t, s % 3 ? 310 : 235, 190, 0.09, 0.14); if (s === 0 || s === 8) drum(t, 95, 48, 0.2, 0.26); if ([2, 6, 10, 14].includes(s)) { note(800, t, 0.05, 'square', 0.022); note(540, t, 0.05, 'square', 0.018); } if ([0, 7, 8, 15].includes(s)) note(73.4 * (Math.floor(k / 16) % 2 ? 1.335 : 1), t, 0.17, 'sawtooth', 0.05); }, { dt: 60 / 104 / 4 }),
        strings: Object.assign((k, t) => { const bar = Math.floor(k / 8) % 4, root = [261.6, 220, 174.6, 196][bar], third = bar === 1 ? 1.2 : 1.26, arp = [1, third, 1.5, 2, 1.5, third, 1, 0.75][k % 8]; note(root * arp, t, 0.55, 'triangle', 0.045); if (k % 8 === 0) note(root / 2, t, 2.6, 'sine', 0.05); }, { dt: 60 / 84 / 2 }),
      }[kind];
      let step = 0, next = c.currentTime + 0.1; const tick = () => { while (next < c.currentTime + 0.25) { play(step++, next); next += play.dt; } };
      music = { timer: setInterval(tick, 80), gain: out }; tick();
    },
    glass() { // the crack (sharp, at once), the sheet letting go, and then a long rain of small pieces on a hard floor
      const c = ready(); if (!c) return;
      const t = c.currentTime, burst = (at, len, hz, vol, curve) => { const buf = c.createBuffer(1, Math.ceil(c.sampleRate * len), c.sampleRate), d = buf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, curve);
        const src = c.createBufferSource(), hp = c.createBiquadFilter(), g = c.createGain(); src.buffer = buf; hp.type = 'highpass'; hp.frequency.value = hz; g.gain.value = vol; src.connect(hp).connect(g).connect(c.destination); src.start(at); };
      burst(t, 0.035, 3800, 0.7, 1.2); burst(t + 0.014, 0.03, 5200, 0.45, 1.5); burst(t + 0.16, 1.25, 2600, 0.34, 2.1);
      const thud = c.createOscillator(), tg = c.createGain(); thud.frequency.setValueAtTime(150, t); thud.frequency.exponentialRampToValueAtTime(52, t + 0.12);
      tg.gain.setValueAtTime(0.42, t); tg.gain.exponentialRampToValueAtTime(0.001, t + 0.16); thud.connect(tg).connect(c.destination); thud.start(t); thud.stop(t + 0.2);
      for (let i = 0; i < 30; i++) { // single pieces landing, thinning out
        const o = c.createOscillator(), og = c.createGain(), at = t + 0.2 + Math.pow(Math.random(), 1.6) * 1.5, vol = 0.07 * (1 - (at - t) / 2.0);
        o.type = 'triangle'; o.frequency.value = 2600 + Math.random() * 5200;
        og.gain.setValueAtTime(0.0001, at); og.gain.exponentialRampToValueAtTime(Math.max(0.004, vol), at + 0.004); og.gain.exponentialRampToValueAtTime(0.0001, at + 0.07);
        o.connect(og).connect(c.destination); o.start(at); o.stop(at + 0.1);
      }
    },
    thud() {
      const c = ready(); if (!c) return;
      const t = c.currentTime, o = c.createOscillator(), g = c.createGain();
      o.frequency.setValueAtTime(120, t); o.frequency.exponentialRampToValueAtTime(42, t + 0.14);
      g.gain.setValueAtTime(0.6, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.2);
      o.connect(g).connect(c.destination); o.start(t); o.stop(t + 0.22);
    },
    fwump() { // cloth catching air: a soft low thump with a breath after it
      const c = ready(); if (!c) return;
      const t = c.currentTime, o = c.createOscillator(), g = c.createGain();
      o.type = 'sine'; o.frequency.setValueAtTime(96, t); o.frequency.exponentialRampToValueAtTime(58, t + 0.3);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.5, t + 0.03); g.gain.exponentialRampToValueAtTime(0.001, t + 0.42);
      o.connect(g).connect(c.destination); o.start(t); o.stop(t + 0.45);
    },
    ding() { for (const [f, d] of [[1046, 0], [784, 0.16]]) { const c = ready(); if (!c) return; const t = c.currentTime + d, o = c.createOscillator(), g = c.createGain(); o.type = 'sine'; o.frequency.value = f; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.12, t + 0.015); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.7); o.connect(g).connect(c.destination); o.start(t); o.stop(t + 0.75); } },
    door() { // elevator doors: a soft rush of air
      const c = ready(); if (!c) return;
      const t = c.currentTime, buf = c.createBuffer(1, c.sampleRate * 0.8, c.sampleRate), d = buf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.sin(Math.PI * i / d.length);
      const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = buf; f.type = 'bandpass'; f.frequency.value = 520; f.Q.value = 0.7; g.gain.value = 0.16;
      s.connect(f).connect(g).connect(c.destination); s.start(t);
    },
    hum(dur) { // the car moving
      const c = ready(); if (!c) return;
      const t = c.currentTime, o = c.createOscillator(), g = c.createGain(); o.type = 'sine'; o.frequency.setValueAtTime(58, t); o.frequency.linearRampToValueAtTime(74, t + dur * 0.5); o.frequency.linearRampToValueAtTime(58, t + dur);
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.14, t + 0.3); g.gain.setValueAtTime(0.14, t + dur - 0.3); g.gain.linearRampToValueAtTime(0.0001, t + dur);
      o.connect(g).connect(c.destination); o.start(t); o.stop(t + dur + 0.05);
    },
    fizz() { // a can opening
      const c = ready(); if (!c) return;
      const t = c.currentTime, buf = c.createBuffer(1, c.sampleRate * 0.45, c.sampleRate), d = buf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 1.6);
      const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = buf; f.type = 'highpass'; f.frequency.value = 5200; g.gain.value = 0.22;
      s.connect(f).connect(g).connect(c.destination); s.start(t);
    },
    gulp(wet = true) { // one swallow, or one crunch
      const c = ready(); if (!c) return;
      const t = c.currentTime, o = c.createOscillator(), g = c.createGain();
      o.type = wet ? 'sine' : 'square'; o.frequency.setValueAtTime(wet ? 210 : 900, t); o.frequency.exponentialRampToValueAtTime(wet ? 95 : 300, t + 0.11);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(wet ? 0.2 : 0.05, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);
      o.connect(g).connect(c.destination); o.start(t); o.stop(t + 0.18);
    },
    // The city outside: a bed of traffic, and now and then a siren passing, a horn, voices. `out` is 0 indoors and 1 on
    // the street; everything hangs off one gain so stepping through the door fades the whole city down to nothing.
    city(dt, out, hour = 12) {
      const c = ready(); if (!c) { if (ctx && cityGain) cityGain.gain.setTargetAtTime(0, ctx.currentTime, 0.2); return; }
      if (!cityGain) {
        cityGain = c.createGain(); cityGain.gain.value = 0; cityGain.connect(c.destination);
        const buf = c.createBuffer(1, c.sampleRate * 4, c.sampleRate), d = buf.getChannelData(0); let last = 0;
        for (let i = 0; i < d.length; i++) { last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02; d[i] = last * 3.2; } // brown noise
        for (let i = 0; i < 2000; i++) { const k = i / 2000; d[i] = d[i] * k + d[d.length - 2000 + i] * (1 - k); }       // loop without a click
        const rumble = c.createBufferSource(), lp = c.createBiquadFilter(), rg = c.createGain(); rumble.buffer = buf; rumble.loop = true; lp.type = 'lowpass'; lp.frequency.value = 380; rg.gain.value = 0.55;
        rumble.connect(lp).connect(rg).connect(cityGain); rumble.start();
        const hiss = c.createBufferSource(), bp = c.createBiquadFilter(), hg = c.createGain(), lfo = c.createOscillator(), lg = c.createGain(); // tyres on the road, coming and going
        hiss.buffer = buf; hiss.loop = true; hiss.playbackRate.value = 2.6; bp.type = 'bandpass'; bp.frequency.value = 1500; bp.Q.value = 0.6; hg.gain.value = 0.1; lfo.frequency.value = 0.11; lg.gain.value = 0.07;
        lfo.connect(lg).connect(hg.gain); hiss.connect(bp).connect(hg).connect(cityGain); hiss.start(); lfo.start();
      }
      cityGain.gain.setTargetAtTime(street ? out * 0.2 : 0, c.currentTime, 0.35); // kept low: a city heard, not a city in your ear
      if (out < 0.05 || !street) return;
      const t = c.currentTime, pan = () => { const p = c.createStereoPanner?.() || c.createGain(); if (p.pan) p.pan.value = Math.random() * 1.6 - 0.8; p.connect(cityGain); return p; };
      // Sirens, at about the rate you would really hear them downtown. DC Fire and EMS alone make roughly 1,200 vehicle
      // responses a day across the city; within earshot of one downtown corner, with police added, that works out to a
      // handful an hour. So: one every 6 to 14 minutes of play, closer together in the 4 to 8 pm peak, and never constant.
      if ((next.siren -= dt) < 0 && patDist < 240) { next.siren = (360 + Math.random() * 480) * (hour >= 16 && hour < 20 ? 0.6 : 1); patUntil = t + 18 + Math.random() * 10; } // the police car nearby takes this call
      else if (next.siren < 0) { // otherwise it is somewhere across town: rises, passes, drops in pitch, fades
        next.siren = (360 + Math.random() * 480) * (hour >= 16 && hour < 20 ? 0.6 : 1);
        const dur = 9 + Math.random() * 6, o = c.createOscillator(), g = c.createGain(), lp = c.createBiquadFilter(), lfo = c.createOscillator(), lg = c.createGain(), yelp = Math.random() < 0.35, p = pan();
        o.type = 'sawtooth'; o.frequency.setValueAtTime(980, t); o.frequency.linearRampToValueAtTime(900, t + dur); lfo.type = yelp ? 'triangle' : 'sine'; lfo.frequency.value = yelp ? 3.2 : 0.28; lg.gain.value = 330;
        lfo.connect(lg).connect(o.frequency); lp.type = 'lowpass'; lp.frequency.value = 2300;
        g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.05 + Math.random() * 0.05, t + dur * 0.45); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        if (p.pan) { const from = Math.random() < 0.5 ? -0.9 : 0.9; p.pan.setValueAtTime(from, t); p.pan.linearRampToValueAtTime(-from, t + dur); }
        o.connect(lp).connect(g).connect(p); o.start(t); lfo.start(t); o.stop(t + dur + 0.1); lfo.stop(t + dur + 0.1);
      }
      if ((next.horn -= dt) < 0) {
        next.horn = 25 + Math.random() * 55; const len = 0.18 + Math.random() * 0.5, g = c.createGain(), p = pan(), base = 380 + Math.random() * 90;
        g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.03 + Math.random() * 0.03, t + 0.02); g.gain.setValueAtTime(0.04, t + len); g.gain.exponentialRampToValueAtTime(0.0001, t + len + 0.08); g.connect(p);
        for (const f of [base, base * 1.26]) { const o = c.createOscillator(); o.type = 'square'; o.frequency.value = f; o.connect(g); o.start(t); o.stop(t + len + 0.1); }
      }
      if ((next.voices -= dt) < 0) { // people talking as they pass: no words, just the shape of it
        next.voices = 14 + Math.random() * 26; const p = pan(), f0 = 140 + Math.random() * 160, n = 4 + Math.floor(Math.random() * 7);
        for (let k = 0; k < n; k++) { const at = t + k * (0.13 + Math.random() * 0.08), o = c.createOscillator(), g = c.createGain(), lp = c.createBiquadFilter(); o.type = 'triangle'; o.frequency.setValueAtTime(f0 * (0.85 + Math.random() * 0.4), at); lp.type = 'lowpass'; lp.frequency.value = 800;
          g.gain.setValueAtTime(0.0001, at); g.gain.linearRampToValueAtTime(0.022, at + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, at + 0.11); o.connect(lp).connect(g).connect(p); o.start(at); o.stop(at + 0.13); }
      }
    },
    clatter() { // a bike going over: metal on pavement, a rattle after
      const c = ready(); if (!c) return;
      const t = c.currentTime;
      for (const [d, f, g0] of [[0, 620, 0.16], [0.07, 1480, 0.1], [0.16, 910, 0.07], [0.27, 1900, 0.04]]) {
        const buf = c.createBuffer(1, c.sampleRate * 0.12, c.sampleRate), ch = buf.getChannelData(0); for (let i = 0; i < ch.length; i++) ch[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / ch.length, 2);
        const s = c.createBufferSource(), bp = c.createBiquadFilter(), g = c.createGain(); s.buffer = buf; bp.type = 'bandpass'; bp.frequency.value = f; bp.Q.value = 6; g.gain.value = g0; s.connect(bp).connect(g).connect(c.destination); s.start(t + d);
      }
    },
    patrol(dist) { // the police car in traffic: silent on patrol; on a call, its siren is as loud as it is close. Returns whether it is on a call.
      patDist = dist; const c = ready(); if (!c || !cityGain) return false;
      if (!pat) { const o = c.createOscillator(), lfo = c.createOscillator(), lg = c.createGain(), lp = c.createBiquadFilter(), g = c.createGain(); o.type = 'sawtooth'; o.frequency.value = 960; lfo.frequency.value = 0.31; lg.gain.value = 340; lp.type = 'lowpass'; lp.frequency.value = 2400; g.gain.value = 0;
        lfo.connect(lg).connect(o.frequency); o.connect(lp).connect(g).connect(cityGain); o.start(); lfo.start(); pat = g; }
      const live = c.currentTime < patUntil; pat.gain.setTargetAtTime(live && dist < 240 ? 0.11 * Math.pow(1 - dist / 240, 2) : 0, c.currentTime, 0.25); return live;
    },
    boing() { // a mattress taking the landing
      const c = ready(); if (!c) return;
      const t = c.currentTime, o = c.createOscillator(), g = c.createGain(); o.type = 'sine'; o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(520, t + 0.12); o.frequency.exponentialRampToValueAtTime(210, t + 0.45);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.22, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.5); o.connect(g).connect(c.destination); o.start(t); o.stop(t + 0.55);
    },
    bell() { const c = ready(); if (!c) return; const t = c.currentTime; for (const [f, d] of [[2090, 0], [2640, 0.004], [2090, 0.17], [2640, 0.174]]) { const o = c.createOscillator(), g = c.createGain(); o.type = 'sine'; o.frequency.value = f; g.gain.setValueAtTime(0.0001, t + d); g.gain.exponentialRampToValueAtTime(0.09, t + d + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t + d + 0.5); o.connect(g).connect(c.destination); o.start(t + d); o.stop(t + d + 0.55); } },
    blip(f = 220) { // a syllable of someone talking: no words, just the rhythm of a voice
      const c = ready(); if (!c) return;
      const t = c.currentTime, o = c.createOscillator(), g = c.createGain(), lp = c.createBiquadFilter();
      o.type = 'triangle'; o.frequency.setValueAtTime(f * (0.92 + Math.random() * 0.2), t); o.frequency.linearRampToValueAtTime(f * 0.86, t + 0.07);
      lp.type = 'lowpass'; lp.frequency.value = 900; g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.045, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.085);
      o.connect(lp).connect(g).connect(c.destination); o.start(t); o.stop(t + 0.1);
    },
    tick(f = 520) { // a soft blip for menus
      const c = ready(); if (!c) return;
      const t = c.currentTime, o = c.createOscillator(), g = c.createGain();
      o.type = 'sine'; o.frequency.value = f; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.05, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.12);
      o.connect(g).connect(c.destination); o.start(t); o.stop(t + 0.14);
    },
  };
}

// ---- breaking glass
export function createGlass({ scene, panes, player, audio, world, interior, onBreak }) {
  const mat = new THREE.MeshBasicMaterial({ color: '#e2f2ee', transparent: true, opacity: 0.78, side: THREE.DoubleSide, depthWrite: false }); // broken tempered glass is pale and nearly opaque
  const live = [], rand = rng(7), q = new THREE.Quaternion(), v = new THREE.Vector3();
  let count = 0;

  // The pane the player could hit right now: close, at body height, and roughly ahead.
  function target() {
    const p = player.pos, f = player.fwd; let best = null, bd = 1.7;
    for (const g of panes) {
      if (g.broken || p.y + 1.9 < g.y0 || p.y + 0.3 > g.y1) continue;
      const cx = Math.min(Math.max(p.x, g.x0), g.x1), dx = cx - p.x, dz = g.z - p.z, d = Math.hypot(dx, dz);
      if (d < bd && (d < 0.7 || (dx * f.x + dz * f.z) / d > 0.25)) { bd = d; best = g; }
    }
    return best;
  }

  // How it breaks. This is safety glass, tempered: it does not crack into long blades. The whole pane crazes at once
  // (the crack front in tempered glass runs at about 1.5 km a second, so across a window in two thousandths of one),
  // turns white with a net of tiny fractures, hangs together for a moment as a sheet, and then lets go and falls as
  // thousands of small blunt dice that bounce and scatter. So: an overlay of crazing first, then the fall.
  const crazeTex = (() => {
    const cv = document.createElement('canvas'), N = 18, S = 256; cv.width = cv.height = S; const x = cv.getContext('2d'), r = rng(11), P = [];
    x.fillStyle = 'rgba(236,246,244,0.46)'; x.fillRect(0, 0, S, S); x.strokeStyle = 'rgba(255,255,255,0.95)'; x.lineWidth = 1;
    for (let i = 0; i < N; i++) { P.push([]); for (let j = 0; j < N; j++) P[i].push([(r() - 0.5) * 0.85, (r() - 0.5) * 0.85]); } // the same jitter at both edges, so it tiles
    const at = (i, j) => [(i + 0.5 + P[(i + N) % N][(j + N) % N][0]) * S / N, (j + 0.5 + P[(i + N) % N][(j + N) % N][1]) * S / N];
    x.beginPath(); for (let i = -1; i < N; i++) for (let j = -1; j < N; j++) { const a = at(i, j), b = at(i + 1, j), c2 = at(i, j + 1), d = at(i + 1, j + 1); x.moveTo(...a); x.lineTo(...b); x.moveTo(...a); x.lineTo(...c2); if (r() < 0.5) { x.moveTo(...a); x.lineTo(...d); } else { x.moveTo(...b); x.lineTo(...c2); } } x.stroke();
    const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; return t;
  })();
  const crazeGeo = new THREE.PlaneGeometry(1, 1), crazing = [];
  function shatter(g, punch = true) {
    g.broken = true; count++;
    const w = g.x1 - g.x0, h = g.y1 - g.y0, hit = { x: Math.min(g.x1, Math.max(g.x0, player.pos.x)), y: Math.min(g.y1, Math.max(g.y0, player.pos.y + 1.3)) }, away = Math.sign(g.z - player.pos.z) || g.n * -1; // the pieces go away from the fist
    const tex = crazeTex.clone(); tex.repeat.set(w / 0.55, h / 0.55); tex.needsUpdate = true;
    const ov = new THREE.Mesh(crazeGeo, new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide }));
    ov.position.set((g.x0 + g.x1) / 2, (g.y0 + g.y1) / 2, g.z + away * 0.02); ov.scale.set(w, h, 1); ov.layers.set(NO_CAST); ov.renderOrder = 3; scene.add(ov);
    crazing.push({ g, ov, tex, t: 0, dur: punch ? 0.17 : 0.06, hit, away }); // (going through it at a run, there is no moment to watch)
    audio.glass();
    if (punch) { player.state.punch = 1; player.state.yaw = Math.atan2(-((g.x0 + g.x1) / 2 - player.pos.x) * 0.3, -(g.z - player.pos.z)); } // face the glass
    onBreak?.(g, count);
  }
  function fall(g, hit, away) { // the sheet lets go: from the bottom up, in clumps that come apart on the way down
    g.mesh.visible = false;
    const w = g.x1 - g.x0, h = g.y1 - g.y0, n = Math.round(Math.min(520, Math.max(120, w * h * 60)));
    const pos = new Float32Array(n * 9), geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const shards = [];
    for (let i = 0; i < n; i++) {
      const c = new THREE.Vector3(g.x0 + rand() * w, g.y0 + rand() * h, g.z), s = rand() < 0.12 ? 0.09 + rand() * 0.12 : 0.02 + rand() * 0.045; // mostly dice, now and then a clump that held together
      const fromHit = Math.hypot(c.x - hit.x, c.y - hit.y), k = Math.floor(c.x / 0.4) * 7.13 + Math.floor(c.y / 0.4) * 3.71, cx = Math.sin(k * 12.9898) * 0.5, cz = Math.sin(k * 78.233) * 0.5; // pieces from the same patch start out moving together
      shards.push({
        c, o: [0, 1, 2].map(j => new THREE.Vector3(Math.cos(j * 2.1 + rand() * 0.9) * s, Math.sin(j * 2.1 + rand() * 0.9) * s, 0)),
        v: new THREE.Vector3((rand() - 0.5) * 0.7 + cx * 0.6, -rand() * 0.7, away * (0.12 + rand() * 1.9 / (1 + fromHit * 1.3)) + cz * 0.25),
        axis: new THREE.Vector3(rand() - 0.5, rand() - 0.5, rand() - 0.5).normalize(), spin: (rand() - 0.5) * 16, delay: rand() * 0.09 + (c.y - g.y0) / h * 0.11, rest: false, bounced: false,
      });
    }
    const mesh = new THREE.Mesh(geo, mat); mesh.frustumCulled = false; mesh.layers.set(NO_CAST); mesh.renderOrder = 3;
    scene.add(mesh);
    live.push({ mesh, shards, pos, t: 0 }); last = live[live.length - 1];
    write(last, 0);
  }
  let last = null;

  function write(L, dt) {
    let moving = false;
    L.shards.forEach((s, i) => {
      if (!s.rest && L.t >= s.delay) {
        s.v.y -= 9.81 * dt; s.c.addScaledVector(s.v, dt);
        q.setFromAxisAngle(s.axis, s.spin * dt); for (const o of s.o) o.applyQuaternion(q);
        const floor = s.v.y < 0 ? world.groundAt(s.c.x, s.c.z, s.c.y - 0.55) + 0.02 : -1e3; // the floor under it, never the one above (pieces from the top of a pane used to stick to the ceiling)
        if (s.c.y <= floor && !s.bounced && s.v.y < -2.2) { s.bounced = true; s.c.y = floor + 0.004; s.v.y *= -0.22; s.v.x *= 0.55; s.v.z *= 0.55; s.spin *= 0.4; } // one small bounce off a hard floor
        else if (s.c.y <= floor) { // lie flat where it lands
          s.c.y = floor + i * 0.00002; s.rest = true;
          for (const o of s.o) { const r = Math.hypot(o.x, o.y, o.z), a = Math.atan2(o.z, o.x); o.set(Math.cos(a) * r, 0, Math.sin(a) * r); }
        }
      }
      if (!s.rest) moving = true;
      s.o.forEach((o, k) => { v.copy(s.c).add(o); L.pos[i * 9 + k * 3] = v.x; L.pos[i * 9 + k * 3 + 1] = v.y; L.pos[i * 9 + k * 3 + 2] = v.z; });
    });
    L.mesh.geometry.attributes.position.needsUpdate = true;
    return moving;
  }

  return {
    target, get count() { return count; },
    smash(g) { if (!g.broken) shatter(g, false); },
    // someone in the air, at a run, about to meet a pane they would fit through: it breaks, and they keep going
    crash(pos, z0) {
      for (const g of panes) {
        if (g.broken || pos.x < g.x0 || pos.x > g.x1 || (g.z - z0) * (pos.z - z0) <= 0) continue;
        if (g.z < Math.min(z0, pos.z) - 0.45 || g.z > Math.max(z0, pos.z) + 0.45 || pos.y < g.y0 - (g.level === undefined ? 0.5 : 0.1) || pos.y + 1.8 > g.y1 + 0.02) continue; // the shop's sill is a step up; the building's are at floor level
        shatter(g, false); return g;
      }
      return null;
    },
    // a broken opening too low to walk through (the transom over the door) that someone in the air is heading for: they dive through it
    slot(pos, want) {
      for (const g of panes) {
        const dz = g.z - pos.z;
        if (g.broken && g.y1 - g.y0 < 1.9 && Math.abs(dz) < 0.95 && want.z * Math.sign(dz) > 0.6 && pos.x > g.x0 + 0.3 && pos.x < g.x1 - 0.3 && pos.y > g.y0 - 1.7 && pos.y < g.y1 + 1.2) return g;
      }
      return null;
    },
    hit() {
      const g = target(); player.state.punch = 1;
      if (g) { shatter(g); return 'glass'; }
      if (interior.bagNear(player.pos)) { interior.hitBag(player.pos); audio.thud(); return 'bag'; }
      return null;
    },
    get crazing() { return crazing.length; }, get last() { return last; },
    update(dt) {
      for (let i = crazing.length - 1; i >= 0; i--) { const k = crazing[i]; k.t += dt; k.ov.material.opacity = Math.min(1, k.t / 0.03); k.ov.position.y -= dt * 0.12; // white all at once, and already starting to sag
        if (k.t >= k.dur) { crazing.splice(i, 1); scene.remove(k.ov); k.ov.material.dispose(); k.tex.dispose(); if (k.g.broken) fall(k.g, k.hit, k.away); } }
      for (let i = live.length - 1; i >= 0; i--) { const L = live[i]; L.t += dt; if (!write(L, dt) && L.t > 0.5) live.splice(i, 1); } },
    reset() { for (const k of crazing.splice(0)) { scene.remove(k.ov); k.ov.material.dispose(); k.tex.dispose(); } for (const g of panes) { g.broken = false; g.slid = false; g.mesh.visible = true; g.mesh.position.x = (g.x0 + g.x1) / 2; } },
  };
}
