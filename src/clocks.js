// The wall of clocks in the lobby: one for every site in NYU's global network, each showing the real time there, now.
// Real time comes from the device's own clock, turned into each city's time by the browser's time-zone data.
import * as THREE from 'three';

export const DC = 'America/New_York';
export const SITES = [
  ['New York', 'America/New_York'], ['Abu Dhabi', 'Asia/Dubai'], ['Shanghai', 'Asia/Shanghai'], ['Accra', 'Africa/Accra'],
  ['Berlin', 'Europe/Berlin'], ['Buenos Aires', 'America/Argentina/Buenos_Aires'], ['Florence', 'Europe/Rome'], ['London', 'Europe/London'],
  ['Los Angeles', 'America/Los_Angeles'], ['Madrid', 'Europe/Madrid'], ['Paris', 'Europe/Paris'], ['Prague', 'Europe/Prague'],
  ['Sydney', 'Australia/Sydney'], ['Tel Aviv', 'Asia/Jerusalem'], ['Tulsa', 'America/Chicago'], ['Washington, DC', DC],
];

const fmts = {};
// the wall-clock time in a zone: { h, m, s, day } (day is 'Mon', 'Tue', ...)
export function zoneTime(zone, date = new Date()) {
  const f = fmts[zone] ||= new Intl.DateTimeFormat('en-US', { timeZone: zone, hourCycle: 'h23', hour: '2-digit', minute: '2-digit', second: '2-digit', weekday: 'short' });
  const o = {}; for (const p of f.formatToParts(date)) o[p.type] = p.value;
  return { h: +o.hour % 24, m: +o.minute, s: +o.second, day: o.weekday };
}
// the hour of the day in Washington as a number, 0 to 24
export const dcHour = date => { const t = zoneTime(DC, date); return t.h + t.m / 60 + t.s / 3600; };

const FONT = '"Avenir Next", "Helvetica Neue", Arial, sans-serif';
export function worldClocks(w, h) {
  const c = document.createElement('canvas'); c.width = 2048; c.height = Math.round(2048 * h / w);
  const x = c.getContext('2d'), COLS = 8, HEAD = 96, cw = c.width / COLS, ch = (c.height - HEAD) / 2, R = Math.min(cw * 0.36, ch * 0.3);
  const centre = i => [cw * (i % COLS + 0.5), HEAD + ch * Math.floor(i / COLS) + R + 26];
  const hand = (cx, cy, a, len, width, colour) => { x.strokeStyle = colour; x.lineWidth = width; x.lineCap = 'round'; x.beginPath(); x.moveTo(cx - Math.sin(a) * len * 0.14, cy + Math.cos(a) * len * 0.14); x.lineTo(cx + Math.sin(a) * len, cy - Math.cos(a) * len); x.stroke(); };
  function draw(date) {
    x.fillStyle = '#f4f1ea'; x.fillRect(0, 0, c.width, c.height);
    x.fillStyle = '#57068c'; x.fillRect(0, 0, c.width, HEAD);
    x.fillStyle = '#ffffff'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = `600 46px ${FONT}`; if ('letterSpacing' in x) x.letterSpacing = '10px';
    x.fillText('NYU GLOBAL NETWORK', c.width / 2, HEAD / 2 + 2); if ('letterSpacing' in x) x.letterSpacing = '0px';
    SITES.forEach(([name, zone], i) => {
      const t = zoneTime(zone, date), [cx, cy] = centre(i), night = t.h < 6 || t.h >= 19, here = name === 'Washington, DC';
      const face = night ? '#1d1830' : '#ffffff', ink = night ? '#f1ecff' : '#221a2e';
      x.beginPath(); x.arc(cx, cy, R, 0, Math.PI * 2); x.fillStyle = face; x.fill(); x.lineWidth = here ? 12 : 7; x.strokeStyle = here ? '#8a2be2' : '#3a3344'; x.stroke();
      for (let k = 0; k < 12; k++) { const a = k * Math.PI / 6, r0 = R * (k % 3 ? 0.86 : 0.78); x.strokeStyle = ink; x.lineWidth = k % 3 ? 3 : 6; x.lineCap = 'butt'; x.beginPath(); x.moveTo(cx + Math.sin(a) * r0, cy - Math.cos(a) * r0); x.lineTo(cx + Math.sin(a) * R * 0.93, cy - Math.cos(a) * R * 0.93); x.stroke(); }
      hand(cx, cy, (t.h % 12 + t.m / 60) * Math.PI / 6, R * 0.5, 9, ink); hand(cx, cy, (t.m + t.s / 60) * Math.PI / 30, R * 0.76, 6, ink); hand(cx, cy, t.s * Math.PI / 30, R * 0.82, 2.5, '#d3202f');
      x.beginPath(); x.arc(cx, cy, 6, 0, Math.PI * 2); x.fillStyle = '#d3202f'; x.fill();
      x.fillStyle = here ? '#57068c' : '#221a2e'; x.font = `700 31px ${FONT}`; x.fillText(name.toUpperCase(), cx, cy + R + 40, cw * 0.94);
      x.fillStyle = '#6b6477'; x.font = `500 27px ${FONT}`; x.fillText(`${t.day} ${String(t.h).padStart(2, '0')}:${String(t.m).padStart(2, '0')}`, cx, cy + R + 78);
    });
  }
  draw(new Date());
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex }));
  let at = -1;
  // once a second, and only when asked (the lobby is on screen): the second hands tick
  const tick = (date = new Date()) => { const s = Math.floor(date.getTime() / 1000); if (s === at) return false; at = s; draw(date); tex.needsUpdate = true; return true; };
  return { mesh, tick, canvas: c };
}
