// checks.js: the game checking itself, in the page, through window.toolkit. No dependencies.
//
//   (await import('/tools/checks.js')).run('hud')    runs one group; run() runs them all
//
// Each check returns true, or a string saying what it got instead. Frames are driven by toolkit.step, so nothing here
// depends on how fast the tab is drawing.
const groups = {};
export const check = (group, name, fn) => { (groups[group] ||= []).push({ name, fn }); };
export const $ = id => document.getElementById(id);
export const T = () => window.toolkit;
export const sleep = ms => new Promise(r => setTimeout(r, ms));
// step frames until a promise settles (conversations and tweens run on the game's own clock)
export const drain = async (promise, max = 700) => {
  let done = false, value; promise.then(v => { done = true; value = v; }, e => { done = true; value = e; });
  for (let i = 0; i < max && !done; i++) { T().step(10); await sleep(0); }
  return done ? value : 'drain: never settled';
};
// the HUD refreshes four times a second on the wall clock
export const settle = async (frames = 2) => { await sleep(270); T().step(frames); await sleep(0); };
export const shown = id => { const s = getComputedStyle($(id)); return s.display !== 'none' && s.visibility !== 'hidden' && +s.opacity > 0.05; };
export const street = () => { const [x, z] = T().nyu.front; T().go(x + 9, z + 7, 0.6); T().look(0, -0.1); };
export const fresh = async () => {
  document.body.classList.add('touch');
  if (T().state() !== 'play') T().play();
  T().reset?.();
  street(); await settle();
};
const BUTTONS = ['t-use', 't-hit', 't-jump', 't-cam', 't-chat'];

check('hud', 'busy class follows hold/release', async () => {
  await fresh();
  const t = T().talk(T().people.people[0], [9]); T().step(5);
  const on = document.body.classList.contains('busy');
  await drain(t);
  return (on && !document.body.classList.contains('busy')) || `busy during: ${on}, after: ${document.body.classList.contains('busy')}`;
});
check('hud', 'buttons hidden while talking', async () => {
  await fresh();
  const before = BUTTONS.filter(id => !shown(id));
  if (before.length) return `not visible in play: ${before}`;
  const t = T().talk(T().people.people[0], [9]); T().step(30); await sleep(0);
  const during = BUTTONS.filter(shown);
  await drain(t);
  return !during.length || `still visible while talking: ${during}`;
});
check('hud', 'use button names the action', async () => {
  await fresh();
  const s = T().shop; T().go(s.till[0], s.till[1] - 0.9, 0.6); await settle();
  return $('t-use').textContent.trim() === 'Order' || `got "${$('t-use').textContent.trim()}"`;
});
check('hud', 'use button dims with nothing to do', async () => {
  await fresh();
  return $('t-use').classList.contains('idle') || `classes: ${$('t-use').className}`;
});
check('hud', 'hit button says Break at glass', async () => {
  await fresh();
  const g = T().panes.find(p => p.level === 0 && !p.door && !p.high && !p.broken);
  T().go((g.x0 + g.x1) / 2, g.z + 1.0, 0.6); T().look(0, -0.1); await settle();
  return $('t-hit').textContent.trim() === 'Break' || `got "${$('t-hit').textContent.trim()}"`;
});
check('hud', 'prompt chip is not shown on touch', async () => {
  await fresh();
  const s = T().shop; T().go(s.till[0], s.till[1] - 0.9, 0.6); await settle();
  return !shown('prompt') || 'prompt chip visible';
});
check('hud', 'button press does not cancel the stick', async () => {
  await fresh();
  const c = $('view'), ev = (el, type, id, x, y) => el.dispatchEvent(new PointerEvent(type, { pointerId: id, pointerType: 'touch', clientX: x, clientY: y, bubbles: true, cancelable: true }));
  ev(c, 'pointerdown', 11, 60, innerHeight * 0.7); ev(c, 'pointermove', 11, 60, innerHeight * 0.7 - 40);
  const r = $('t-jump').getBoundingClientRect();
  ev($('t-jump'), 'pointerdown', 12, r.x + r.width / 2, r.y + r.height / 2); T().step(3);
  const stick = $('stick').classList.contains('on'), air = T().player.state.ground === false;
  ev($('t-jump'), 'pointerup', 12, r.x + 5, r.y + 5); ev(c, 'pointerup', 11, 60, innerHeight * 0.7 - 40); T().step(60);
  return (stick && air) || `stick on: ${stick}, in the air: ${air}`;
});
check('hud', 'settings never scroll sideways, on any tab', async () => {
  await fresh();
  const menu = $('menu'), bad = [];
  $('gear').click();
  if (!menu.open) return 'menu did not open';
  for (const b of menu.querySelectorAll('.tabs button')) { b.click(); b.focus(); await sleep(0); if (menu.scrollWidth > menu.clientWidth + 1 || menu.scrollLeft) bad.push(`${b.dataset.tab}: ${menu.scrollWidth} > ${menu.clientWidth}`); }
  const over = BUTTONS.filter(id => $(id) && shown(id));
  menu.close(); T().step(2);
  return (!bad.length && !over.length) || `${bad.join('; ')} ${over.length ? `buttons showing behind the dialog: ${over}` : ''}`;
});

// ---- layout: run this group at 390x844 and again at 844x390
const rect = id => $(id).getBoundingClientRect();
const hits = (a, b) => a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1;
const clashes = ids => { const live = ids.filter(id => $(id) && shown(id)), bad = []; for (let i = 0; i < live.length; i++) for (let j = i + 1; j < live.length; j++) if (hits(rect(live[i]), rect(live[j]))) bad.push(`${live[i]}×${live[j]}`); return bad; };
const onScreen = r => r.left >= -1 && r.top >= -1 && r.right <= innerWidth + 1 && r.bottom <= innerHeight + 1;
const openTalk = async () => { const t = T().talk(T().people.people[0]); for (let i = 0; i < 400 && !$('opts').classList.contains('on'); i++) { T().step(10); await sleep(0); } await sleep(700); return { t }; }; // wrapped: returning the bare promise from an async function would wait for the whole conversation
const leaveTalk = async ({ t }) => { [...$('opts').children].at(-1).click(); await drain(t); };
check('hud', 'dialogue rows are at least 48px, on screen, and none overlap', async () => {
  await fresh(); const t = await openTalk();
  const rows = [...$('opts').children].map(b => b.getBoundingClientRect()), bad = [];
  rows.forEach((r, i) => { if (r.height < 48) bad.push(`row ${i} is ${r.height}px`); if (!onScreen(r)) bad.push(`row ${i} off screen`); rows.slice(i + 1).forEach((q, j) => { if (hits(r, q)) bad.push(`row ${i}×${i + 1 + j}`); }); });
  if (innerHeight > innerWidth && new Set(rows.map(r => Math.round(r.left))).size > 1) bad.push('more than one column in portrait');
  await leaveTalk(t); return !bad.length || bad.join('; ');
});
check('hud', 'subtitle sits above the choices', async () => {
  await fresh(); const t = await openTalk();
  const sub = rect('sub'), top = Math.min(...[...$('opts').children].map(b => b.getBoundingClientRect().top));
  await leaveTalk(t); return (sub.bottom <= top + 1 && sub.top >= 0) || `subtitle ${Math.round(sub.top)}–${Math.round(sub.bottom)}, choices start ${Math.round(top)}`;
});
const HUD = ['minimap', 'gear', 'clock', 'online', 'place', 'stats', 't-cam', 't-menu', 't-chat', 't-use', 't-hit', 't-jump', 't-drop', 'chat-log', 'toast'];
check('hud', 'nothing on the HUD overlaps, with every chip showing', async () => {
  await fresh(); T().fakeOnline(); const [x, z] = T().nyu.front; T().go(x, z + 4, 0.6); await settle();
  $('stats').classList.add('on'); $('t-drop').hidden = false; T().chatLine('Sam', 'is anyone on the 9th floor right now, asking for a friend', false); T().toast('A long toast, the longest the game ever shows, about your knees and L Street.'); await sleep(700);
  const bad = clashes(HUD), off = HUD.filter(id => $(id) && shown(id) && !onScreen(rect(id)));
  $('stats').classList.remove('on'); $('t-drop').hidden = true;
  return (!bad.length && !off.length) || `overlap: ${bad.join(', ')} off screen: ${off.join(', ')}`;
});
check('hud', 'chat control sits on the top edge, and the old pill is gone on touch', async () => {
  await fresh();
  if (!$('t-chat') || !shown('t-chat')) return 'no chat button';
  const r = rect('t-chat');
  return (r.bottom < innerHeight * 0.3 && !shown('chat-open')) || `button bottom ${Math.round(r.bottom)} of ${innerHeight}; pill showing: ${shown('chat-open')}`;
});
check('hud', 'chat field opens in the top third at 16px, a quick phrase sends and closes', async () => {
  await fresh(); T().fakeOnline(); $('t-chat').click(); await sleep(50);
  if (!shown('chat-form')) return 'field did not open';
  const r = rect('chat-form'), q = rect('chat-quick'), size = getComputedStyle($('chat-in')).fontSize;
  const b = [...$('chat-quick').children].find(x => x.textContent === 'Who took my mattress?'); if (!b) return 'no quick phrase';
  b.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true })); b.click(); await sleep(50); T().step(2);
  const sent = [...$('chat-log').children].some(p => p.textContent.includes('Who took my mattress?'));
  return (r.bottom < innerHeight / 3 + 1 && q.bottom <= innerHeight * 0.5 && size === '16px' && sent && !shown('chat-form') && !document.body.classList.contains('busy')) || `form bottom ${Math.round(r.bottom)}, quick bottom ${Math.round(q.bottom)}, font ${size}, sent ${sent}, still open ${shown('chat-form')}, busy ${document.body.classList.contains('busy')}`;
});
check('hud', 'a line from someone else marks the chat button unread; opening clears it', async () => {
  await fresh(); T().fakeOnline(); T().chatLine('Sam', 'hello', false);
  const on = $('t-chat').classList.contains('unread'); $('t-chat').click(); await sleep(30);
  const off = !$('t-chat').classList.contains('unread'); $('chat-in').blur(); await sleep(30); T().step(2);
  return (on && off) || `unread after a line: ${on}, cleared on open: ${off}`;
});
check('hud', 'my own line shows over my head and is gone after 5 s', async () => {
  await fresh(); T().fakeOnline(); const rig = T().player.rig, n = () => rig.children.filter(o => o.isSprite).length;
  T().chatLine('Me', 'hello campus', true); const during = n(); T().step(140); await sleep(0); const late = n(); T().step(20); await sleep(0); const after = n();
  return (during === 1 && late === 1 && after === 0) || `sprites: at once ${during}, at 4.7 s ${late}, at 5.3 s ${after}`;
});

// ---- jumping, and never through anything
const HEAD = 1.8;
const key = (type, code, target = window) => target.dispatchEvent(new KeyboardEvent(type, { code, key: code === 'Space' ? ' ' : code, bubbles: true, cancelable: true }));
// jump now and follow it: o.release / o.second / o.third are frame numbers; o.each(frame) is called after every frame
const hop = (o = {}) => {
  const P = T().player, y0 = P.pos.y; let max = 0;
  P.jump();
  for (let f = 0; f < (o.frames || 120); f++) {
    if (o.release === f) P.jumpEnd(); if (o.second === f || o.third === f) { P.jumpEnd(); P.jump(); }
    T().step(1); o.each?.(f); max = Math.max(max, P.pos.y - y0);
    if (P.state.ground && f > 3 && !o.frames) break;
  }
  P.jumpEnd(); return max;
};
// a spot on a floor with room around it and nobody near
const clearSpot = i => {
  const I = T().interior, [ox, oz] = T().nyu.centre, y = I.Y(i);
  for (let x = -6; x <= 6; x += 0.5) for (let z = -13; z <= 13; z += 0.5) {
    let ok = true;
    for (const [a, b] of [[0, 0], [0.7, 0], [-0.7, 0], [0, 0.7], [0, -0.7], [0.5, 0.5], [-0.5, -0.5], [0.5, -0.5], [-0.5, 0.5]]) if (I.solid(ox + x + a, y + 1, oz + z + b, y) || Math.abs(I.groundAt(ox + x + a, oz + z + b, y + 0.2) - y) > 0.01 || I.ceilingAt(ox + x + a, oz + z + b, y) < y + 3) ok = false;
    if (ok && !T().people.people.some(p => p.level === i && Math.hypot(p.g.position.x - x, p.g.position.z - z) < 2.5)) return [ox + x, oz + z, y];
  }
  return null;
};
const indoorJump = (i, mode = 'third') => {
  const I = T().interior, P = T().player, s = clearSpot(i); if (!s) return { err: `no clear spot on level ${i}` };
  P.go(s[0], s[1], s[2] + 0.1); P.state.mode = mode; T().step(20);
  const ceil = I.ceilingAt(s[0], s[1], s[2]), levels = new Set(), cam = T().camera; let maxHead = -1e9, camBad = 0;
  hop({ second: 9, frames: 70, each: () => { maxHead = Math.max(maxHead, P.pos.y + HEAD); levels.add(I.levelOf(P.pos.y + 0.3)); if (T().world.solid(cam.position.x, cam.position.y, cam.position.z)) camBad++; } });
  P.state.mode = 'auto';
  return { maxHead, ceil, levels: levels.size, camBad, rose: maxHead - HEAD - s[2] };
};
const LEVELS = [-3, -2, -1, 0, 1, 2, 3, 5, 8];
check('jump', 'held jump reaches 0.9–1.1 m', async () => { await fresh(); const h = hop(); return (h > 0.9 && h < 1.1) || `${h.toFixed(2)} m`; });
check('jump', 'tapped jump is a hop under 0.45 m', async () => { await fresh(); const h = hop({ release: 2 }); return (h > 0.15 && h < 0.45) || `${h.toFixed(2)} m`; });
check('jump', 'double jump adds height, a third press does nothing', async () => {
  await fresh(); const two = hop({ second: 12 }); T().step(10); const three = hop({ second: 12, third: 20 });
  return (two > 1.5 && two < 1.95 && Math.abs(three - two) < 0.03) || `double ${two.toFixed(2)} m, with a third press ${three.toFixed(2)} m`;
});
check('jump', 'air jump comes back on landing', async () => { await fresh(); const a = hop({ second: 12 }); T().step(10); const b = hop({ second: 12 }); return (Math.abs(a - b) < 0.03 && T().player.state.jumps === 0) || `${a.toFixed(2)} then ${b.toFixed(2)}, jumps ${T().player.state.jumps}`; });
check('jump', 'coyote: a jump three frames after walking off the canopy still fires from the ground', async () => {
  await fresh(); const P = T().player, [fx, fz] = T().nyu.front; P.go(fx, fz + 0.8, 3.2); T().look(0, -0.1); T().step(5);
  if (Math.abs(P.pos.y - 2.8) > 0.02) return `not standing on the canopy: y ${P.pos.y.toFixed(2)}`;
  key('keydown', 'KeyS'); let f = 0; for (; f < 90 && P.state.ground; f++) T().step(1); T().step(2); P.jump(); T().step(1); key('keyup', 'KeyS');
  const ok = P.state.vy > 0 && P.state.jumps === 0; P.jumpEnd(); T().step(90);
  return ok || `left the edge after ${f} frames; vy ${P.state.vy.toFixed(2)}, air jumps used ${P.state.jumps}`;
});
check('jump', 'buffer: a press just before landing jumps on landing', async () => {
  await fresh(); const P = T().player; let pressed = -1, relaunched = false;
  hop({ second: 12, frames: 80, each: f => { if (pressed < 0 && P.state.jumps === 1 && P.state.vy < -3 && P.pos.y < 0.3) { P.jumpEnd(); P.jump(); pressed = f; } else if (pressed >= 0 && f > pressed && P.state.vy > 2) relaunched = true; } });
  T().step(60); return (pressed >= 0 && relaunched) || `pressed at frame ${pressed}, relaunched ${relaunched}`;
});
check('jump', 'head never passes a ceiling, and the level never changes, on any floor', async () => {
  await fresh(); const bad = [];
  for (const i of LEVELS) { const r = indoorJump(i); if (r.err) bad.push(r.err); else if (r.maxHead > r.ceil + 1e-3 || r.levels !== 1 || r.rose < 0.9) bad.push(`level ${i}: head ${r.maxHead.toFixed(2)} ceiling ${r.ceil.toFixed(2)} levels ${r.levels} rose ${r.rose.toFixed(2)}`); }
  return !bad.length || bad.join('; ');
});
check('jump', 'camera stays out of solids during a double jump, third and first person', async () => {
  await fresh(); const bad = [];
  for (const mode of ['third', 'first']) for (const i of [0, 2, 5, -3]) { const r = indoorJump(i, mode); if (r.err || r.camBad) bad.push(`level ${i} ${mode}: ${r.err || r.camBad + ' frames inside something'}`); }
  return !bad.length || bad.join('; ');
});
check('jump', 'head stops under the canopy and under the Domino\'s ceiling', async () => {
  await fresh(); const P = T().player, [fx, fz] = T().nyu.front, s = T().shop, bad = [];
  P.go(fx + 1.2, fz + 0.55, 0.6); T().step(5); let top = 0; hop({ second: 6, frames: 60, each: () => { top = Math.max(top, P.pos.y + HEAD); } });
  if (top > 2.7 + 1e-3 || top < 2.3) bad.push(`canopy: head reached ${top.toFixed(2)}`);
  P.go(s.till[0], s.till[1] - 0.9, 0.6); T().step(5); top = 0; hop({ second: 9, frames: 70, each: () => { top = Math.max(top, P.pos.y + HEAD); } });
  if (top > s.ceiling + 1e-3 || top < 2.5) bad.push(`Domino's: head reached ${top.toFixed(2)} under ${s.ceiling}`);
  return !bad.length || bad.join('; ');
});
check('jump', 'a jump toward a doorway never puts the head through its header', async () => {
  await fresh(); const I = T().interior, P = T().player, [ox, oz] = T().nyu.centre, bad = []; let tried = 0;
  for (const i of [3, 0, -2]) for (const low of I.levels[i].lows.filter(l => l[4] < 2.3).slice(0, 6)) {
    const cx = (low[0] + low[2]) / 2, cz = (low[1] + low[3]) / 2, alongX = low[2] - low[0] > low[3] - low[1], y = I.Y(i);
    for (const side of [-1, 1]) {
      const sx = ox + cx + (alongX ? 0 : side * 1.5), sz = oz + cz + (alongX ? side * 1.5 : 0);
      if (I.solid(sx, y + 1, sz, y)) continue;
      P.go(sx, sz, y + 0.1); T().look(alongX ? (side > 0 ? 0 : Math.PI) : (side > 0 ? Math.PI / 2 : -Math.PI / 2), -0.1); T().step(3); tried++;
      key('keydown', 'KeyW'); key('keydown', 'ShiftLeft');
      hop({ second: 8, frames: 50, each: () => { const x = P.pos.x - ox, z = P.pos.z - oz; if (x > low[0] && x < low[2] && z > low[1] && z < low[3] && P.pos.y + HEAD > y + low[4] + 0.02) bad.push(`level ${i} header at ${cx.toFixed(1)},${cz.toFixed(1)}: head ${(P.pos.y + HEAD - y).toFixed(2)} > ${low[4]}`); } });
      key('keyup', 'KeyW'); key('keyup', 'ShiftLeft'); T().step(20);
    }
  }
  return (tried > 6 && !bad.length) || `tried ${tried}; ${[...new Set(bad)].slice(0, 4).join('; ')}`;
});
check('jump', 'jump does nothing while talking, lying down, riding, or typing', async () => {
  await fresh(); const P = T().player, st = P.state, bad = [], still = why => { T().step(3); if (!st.ground || st.vy > 0) bad.push(why); T().step(40); };
  const t = T().talk(T().people.people[0], [9]); T().step(3); P.jump(); P.jumpEnd(); still('talking'); await drain(t); street(); T().step(5);
  st.lying = 1; P.jump(); P.jumpEnd(); still('lying'); st.lying = 0;
  st.ride = { wheels: [] }; P.jump(); P.jumpEnd(); still('riding'); st.ride = null; st.speed = 0; T().step(5);
  const input = document.body.appendChild(document.createElement('input')); input.focus(); key('keydown', 'Space', input); key('keyup', 'Space', input); still('typing'); input.remove();
  return !bad.length || `jumped while ${bad}`;
});
check('jump', 'no air jump once a scored Drop has started', async () => {
  await fresh(); const P = T().player, st = P.state; P.pos.y = 22; st.ground = false; st.vy = -5; T().step(6);
  if (!T().drop()) return 'no Drop started';
  P.jump(); T().step(1); const vy = st.vy; P.jumpEnd();
  for (let k = 0; k < 60; k++) { T().step(10); await sleep(0); } T().endDrop(); street(); T().step(5);
  return vy < 0 || `vy ${vy.toFixed(2)} after pressing jump mid-fall`;
});
check('jump', 'no building can be entered from the street at the top of a jump', async () => {
  await fresh(); const { inside } = await import('/src/geom.js'), P = T().player, [fx, fz] = T().nyu.front, bad = []; let tried = 0;
  const near = T().buildings.records.filter(b => b.id !== T().nyuId && Math.hypot((b.box[0] + b.box[2]) / 2 - fx, (b.box[1] + b.box[3]) / 2 - fz) < 160);
  for (const b of near) { if (tried >= 40) break; const r = b.rings[0];
    for (let k = 0; k < r.length && tried < 40; k += Math.max(1, Math.floor(r.length / 2))) {
      const [ax, az] = r[k], [bx, bz] = r[(k + 1) % r.length], len = Math.hypot(bx - ax, bz - az); if (len < 3) continue;
      const mx = (ax + bx) / 2, mz = (az + bz) / 2; let nx = -(bz - az) / len, nz = (bx - ax) / len; if (inside(b.rings, mx + nx * 1.2, mz + nz * 1.2)) { nx = -nx; nz = -nz; }
      const sx = mx + nx * 1.6, sz = mz + nz * 1.6; if (T().buildings.records.some(o => inside(o.rings, sx, sz)) || T().interior.isInside({ x: sx, z: sz })) continue; // only from places a player can actually stand
      P.go(sx, sz, 0.6); T().look(Math.atan2(nx, nz), -0.1); T().step(2); tried++;
      key('keydown', 'KeyW'); key('keydown', 'ShiftLeft'); let got = false;
      hop({ second: 9, frames: 45, each: () => { if (inside(b.rings, P.pos.x, P.pos.z)) got = true; } });
      key('keyup', 'KeyW'); key('keyup', 'ShiftLeft'); T().step(15); if (got) bad.push(`${b.name || b.id} (top ${b.top.toFixed(1)})`);
    } }
  return (tried >= 20 && !bad.length) || `tried ${tried}; got inside: ${bad.slice(0, 5).join(', ')}`;
});

// ---- glass: every broken window is a way through, and nothing else is
const facade = () => T().panes.find(g => g.high);                       // the transom over the front door
const openDoors = () => { for (const g of T().panes) if (g.door) { g.broken = true; g.mesh.visible = false; } };
const mend = () => { T().glass.reset(); T().endDrop(); const st = T().player.state; st.dive = null; st.flat = 0; };
const walk = (yaw, frames, each, run = false) => { T().look(yaw, -0.1); key('keydown', 'KeyW'); if (run) key('keydown', 'ShiftLeft'); for (let f = 0; f < frames; f++) { T().step(1); if (each?.(f) === false) break; } key('keyup', 'KeyW'); key('keyup', 'ShiftLeft'); };
const NORTH = 0, SOUTH = Math.PI; // yaw 0 walks toward the building from the street; the facade faces south (+z)
check('glass', 'the door head stops a jump in the open doorway', async () => {
  await fresh(); mend(); openDoors(); const P = T().player, g = facade(), x = (g.x0 + g.x1) / 2; let top = 0;
  P.go(x, g.z, 0.1); T().step(5); hop({ second: 6, frames: 50, each: () => { top = Math.max(top, P.pos.y + HEAD); } }); mend();
  return (top <= 2.5 + 1e-3 && top > 2.2) || `head reached ${top.toFixed(2)} under a door head at 2.50`;
});
check('glass', 'nobody walks through the transom from the canopy, broken or not', async () => {
  await fresh(); const P = T().player, g = facade(), x = (g.x0 + g.x1) / 2, bad = [];
  for (const broken of [false, true]) { mend(); if (broken) T().glass.smash(g); P.go(x, g.z + 0.8, 3.2); T().step(5); let min = 9; walk(NORTH, 50, () => { min = Math.min(min, P.pos.z - g.z); }); if (min < 0.25 || Math.abs(P.pos.y - 2.8) > 0.05) bad.push(`${broken ? 'broken' : 'whole'}: got to ${min.toFixed(2)} m of the glass, y ${P.pos.y.toFixed(2)}`); }
  mend(); return !bad.length || bad.join('; ');
});
const diveOut = () => { // from the lobby: run at the door, jump twice, and go out over the door through the broken transom
  const P = T().player, g = facade(), x = (g.x0 + g.x1) / 2; let dived = false, clipped = 0;
  P.go(x, g.z - 3.2, 0.1); T().step(5); let jumps = 0;
  walk(SOUTH, 140, f => { if (P.state.dive) dived = true; if (!P.state.dive && !P.state.flat && P.pos.y + HEAD > T().world.ceilingAt(P.pos.x, P.pos.z, P.pos.y) + 0.03) clipped++;
    if (jumps === 0 && g.z - P.pos.z < 1.7) { P.jump(); jumps = 1; } else if (jumps === 1 && P.state.vy < 1.2 && !P.state.ground) { P.jumpEnd(); P.jump(); jumps = 2; }
    if (dived && !P.state.dive && P.state.ground) return false; });
  P.jumpEnd(); return { dived, clipped, P, g };
};
check('glass', 'broken transom: a double jump at the door dives out onto the canopy', async () => {
  await fresh(); mend(); T().glass.smash(facade()); const { dived, clipped, P, g } = diveOut(); T().step(20);
  const ok = dived && !clipped && P.pos.z > g.z + 0.3 && Math.abs(P.pos.y - 2.8) < 0.03 && P.state.ground && !P.state.flat;
  const got = `dived ${dived}, clipped frames ${clipped}, z past glass ${(P.pos.z - g.z).toFixed(2)}, y ${P.pos.y.toFixed(2)}, ground ${P.state.ground}, flat ${P.state.flat}`; mend(); return ok || got;
});
check('glass', 'from the canopy, a jump at the broken transom dives back in and lands on the lobby floor', async () => {
  await fresh(); mend(); const P = T().player, g = facade(), x = (g.x0 + g.x1) / 2; T().glass.smash(g); P.go(x, g.z + 0.9, 3.2); T().step(5); let dived = false, pressed = false;
  walk(NORTH, 150, f => { if (P.state.dive) dived = true; if (!pressed && f === 4) { P.jump(); pressed = true; } if (dived && P.state.ground) return false; }); P.jumpEnd();
  for (let k = 0; k < 12; k++) { T().step(10); await sleep(0); }
  const ok = dived && P.pos.z < g.z - 0.3 && Math.abs(P.pos.y - T().interior.Y(0)) < 0.03 && !P.state.flat, got = `dived ${dived}, z ${(P.pos.z - g.z).toFixed(2)}, y ${P.pos.y.toFixed(2)}, flat ${P.state.flat}`; mend(); return ok || got;
});
check('glass', 'no dive at an unbroken transom', async () => { await fresh(); mend(); openDoors(); const { dived, P, g } = diveOut(); const y = P.pos.y; mend(); return (!dived && y < 1) || `dived ${dived}, ended at y ${y.toFixed(2)}`; });
check('glass', 'every pane can be walked through once broken, and not before', async () => {
  await fresh(); const P = T().player, I = T().interior, bad = [];
  for (const g of T().panes) { if (g.high || g.door) continue; const shopPane = g.level === undefined, x = (g.x0 + g.x1) / 2, y = shopPane ? 0 : I.Y(g.level), out = shopPane ? SOUTH : NORTH;
    for (const broken of [false, true]) { mend(); if (broken) T().glass.smash(g);
      // level 0 and the shop from the street; upper floors from inside, walking out
      const fromStreet = shopPane || g.level === 0, z0 = shopPane ? g.z - 1.3 : fromStreet ? g.z + 1.3 : g.z - 0.7, yaw = shopPane ? SOUTH : fromStreet ? NORTH : SOUTH;
      P.go(x, z0, y + 0.1); T().step(3); if (Math.abs(P.pos.x - x) > 0.5 || Math.abs(P.pos.z - z0) > 0.5) { if (broken) bad.push(`${g.place} L${g.level}: could not stand at the start`); continue; }
      let crossed = false; walk(yaw, 32, () => { if ((P.pos.z - g.z) * (z0 - g.z) < 0 && Math.abs(P.pos.z - g.z) > 0.3) { crossed = true; return false; } });
      if (crossed !== broken) bad.push(`${g.place} L${g.level ?? 'shop'} x ${x.toFixed(1)}: ${broken ? 'broken but blocked' : 'whole but passed'}`);
      T().endDrop(); street(); T().step(2); } }
  mend(); return !bad.length || `${bad.length} panes: ${bad.slice(0, 5).join('; ')}`;
});
const runAt = (g, jump) => { const P = T().player, x = (g.x0 + g.x1) / 2; P.go(x, g.z + 7, 0.1); T().step(3); let done = false; walk(NORTH, 70, () => { if (jump && !done && P.pos.z - g.z < 2.0) { P.jump(); done = true; } }, true); P.jumpEnd(); return P; };
check('glass', 'a running jump into unbroken glass breaks it and carries you through', async () => {
  await fresh(); mend(); const g = T().panes.find(p => p.level === 0 && !p.door && !p.high), n = T().glass.count, P = runAt(g, true);
  const ok = g.broken && P.pos.z < g.z - 0.3 && T().glass.count === n + 1, got = `broken ${g.broken}, z ${(P.pos.z - g.z).toFixed(2)}, count ${T().glass.count - n}`; mend(); return ok || got;
});
check('glass', 'running into glass without jumping does not break it', async () => {
  await fresh(); mend(); const g = T().panes.find(p => p.level === 0 && !p.door && !p.high), P = runAt(g, false);
  const ok = !g.broken && P.pos.z > g.z + 0.3, got = `broken ${g.broken}, z ${(P.pos.z - g.z).toFixed(2)}`; mend(); return ok || got;
});
check('glass', 'crashing through an upper window starts a Drop', async () => {
  await fresh(); mend(); const P = T().player, st = P.state, g = T().panes.find(p => p.level === 5), x = (g.x0 + g.x1) / 2;
  P.go(x, g.z - 0.9, T().interior.Y(5) + 0.1); T().step(3); P.vel.set(0, 0, 9); st.vy = 3; st.ground = false; let dropped = false;
  for (let f = 0; f < 80 && !dropped; f++) { T().step(1); dropped = !!T().drop(); }
  const ok = g.broken && dropped, got = `broken ${g.broken}, drop ${dropped}, z ${(P.pos.z - g.z).toFixed(2)}`; mend(); street(); T().step(5); return ok || got;
});

// ---- hitting people: a reaction, a memory, and a few surprises
const whereIs = p => { const [ox, oz] = T().nyu.centre; return [p.g.position.x + ox, T().interior.Y(p.level), p.g.position.z + oz]; };
// stand in front of someone (or on side k of them), looking at them; false if there is nowhere to stand
const faceUp = (p, k = null) => {
  const I = T().interior, P = T().player, [x, y, z] = whereIs(p);
  for (const j of k === null ? [0, 1, 2, 3] : [k]) { const a = j * Math.PI / 2, sx = x + Math.sin(a) * 1.05, sz = z + Math.cos(a) * 1.05;
    if (I.solid(sx, y + 1, sz, y) || I.solid((sx + x) / 2, y + 1, (sz + z) / 2, y)) continue;
    P.go(sx, sz, y + 0.1); T().look(Math.atan2(sx - x, sz - z), -0.1); T().step(3);
    if (Math.hypot(P.pos.x - sx, P.pos.z - sz) < 0.3) return true; }
  return false;
};
const who = role => T().people.people.find(p => p.role === role && !p.seated && !p.wheelchair) || T().people.people.find(p => p.role === role);
const calm = () => { for (const p of T().people.people) { p.grudge = 0; p.blamed = false; } T().heat?.reset(); document.body.classList.remove('bark'); };
const said = () => $('sub-line').textContent.trim();
check('hit', 'a hit on someone lands, in their own words, and they hold a grudge', async () => {
  await fresh(); calm(); const bad = [];
  for (const [role, grudge] of [['guard', 2], ['peer', 1], ['prof', 2], ['rla', 1]]) { const p = who(role); if (!faceUp(p)) { bad.push(`${role}: nowhere to stand`); continue; }
    const r = T().hitAnything(); T().step(2);
    if (r !== 'person' || p.grudge !== grudge || !T().people.pool(p, 'hit').some(l => said() === l)) bad.push(`${role}: result ${r}, grudge ${p.grudge}, said "${said()}"`); await sleep(0); T().step(100); await sleep(0); }
  calm(); return !bad.length || bad.join('; ');
});
check('hit', 'a person in reach is hit before the glass beside them, and the button says Hit', async () => {
  await fresh(); calm(); mend(); const P = T().player, [ox, oz] = T().nyu.centre, g = T().panes.find(q => q.level === 0 && !q.door && !q.high), p = T().people.people.find(q => q.level === 0 && !q.seated), keep = p.g.position.clone(), x = (g.x0 + g.x1) / 2;
  P.go(x - 0.3, g.z - 0.85, 0.1); T().look(SOUTH, -0.1); p.g.position.set(x + 0.42 - ox, keep.y, g.z - 0.42 - oz); await settle(3);
  const label = $('t-hit').textContent.trim(), r = T().hitAnything(), broken = g.broken; T().step(90); await sleep(0); p.g.position.copy(keep); calm(); mend();
  return (r === 'person' && !broken && label === 'Hit') || `result ${r}, glass broken ${broken}, button "${label}"`;
});
check('hit', 'nobody is knocked into a wall, from any side', async () => {
  await fresh(); calm(); const I = T().interior, [ox, oz] = T().nyu.centre, bad = []; let tried = 0;
  for (const p of T().people.people) { const keep = p.g.position.clone(), y = I.Y(p.level);
    for (let k = 0; k < 4; k++) { p.g.position.copy(keep); if (!faceUp(p, k)) continue; tried++;
      if (T().hitAnything() !== 'person') { bad.push(`${p.name}: not hit from side ${k}`); continue; } T().step(40); await sleep(0);
      const moved = Math.hypot(p.g.position.x - keep.x, p.g.position.z - keep.z);
      if (I.solid(p.g.position.x + ox, y + 1, p.g.position.z + oz, y) || moved > 0.56 || ((p.seated || p.wheelchair) && moved > 0.01)) bad.push(`${p.name} side ${k}: moved ${moved.toFixed(2)}, in a wall ${I.solid(p.g.position.x + ox, y + 1, p.g.position.z + oz, y)}`);
      T().step(60); await sleep(0); calm(); }
    p.g.position.copy(keep); }
  return (tried > 30 && !bad.length) || `tried ${tried}; ${bad.slice(0, 4).join('; ')}`;
});
check('hit', 'next time they greet you with the grudge, Apologise comes first, and it clears it', async () => {
  await fresh(); calm(); const p = who('peer'); faceUp(p); T().hitAnything(); T().step(100); await sleep(0);
  const heard = await drain(T().talk(p, [0, 9])), pool = t => T().people.pool(p, t);
  const ok = Array.isArray(heard) && pool('grudge').includes(heard[0]) && pool('sorry').includes(heard[1]) && p.grudge === 0; calm();
  return ok || `heard ${JSON.stringify(heard).slice(0, 160)}, grudge ${p.grudge}`;
});
check('hit', 'some people need more than one apology', async () => {
  await fresh(); calm(); const p = who('prof'); faceUp(p); T().hitAnything(); T().step(100); await sleep(0);
  const heard = await drain(T().talk(p, [0, 9])), once = p.grudge; const again = await drain(T().talk(p, [0, 9])), twice = p.grudge; calm();
  return (once === 1 && twice === 0 && T().people.pool(p, 'sorryNot').includes(heard[1]) && T().people.pool(p, 'sorry').includes(again[1])) || `grudge after one ${once}, after two ${twice}; "${heard[1]}" / "${again[1]}"`;
});
check('hit', 'a mattress bonk gets its own line and no grudge', async () => {
  await fresh(); calm(); const p = who('peer'), line = T().people.hit(p, { carrying: true }); T().step(60);
  return (T().people.pool(p, 'bonk').includes(line) && !p.grudge) || `"${line}", grudge ${p.grudge}`;
});
const withRandom = async (v, fn) => { const real = Math.random; Math.random = () => v; try { return await fn(); } finally { Math.random = real; } };
check('hit', 'a vending machine gives up a can one time in six', async () => {
  await fresh(); calm(); const P = T().player, I = T().interior, [ox, oz] = T().nyu.centre; let spot = null;
  for (let x = -8; x <= 8 && !spot; x += 0.25) { P.pos.set(ox + x, I.Y(0), oz + I.vendZ + 0.8); if (T().vend.near(P.pos)) spot = x + 0.3; }
  if (spot === null) return 'no vending machine found';
  P.go(ox + spot, oz + I.vendZ + 0.8, I.Y(0) + 0.1); T().look(NORTH, -0.1); T().step(3); const n = T().vend.holding;
  const miss = await withRandom(0.9, async () => { const r = T().hitAnything(); T().step(5); await sleep(0); return [r, $('toast').textContent, T().vend.holding - n]; });
  const win = await withRandom(0.1, async () => { const r = T().hitAnything(); for (let k = 0; k < 12; k++) { T().step(10); await sleep(0); } return [r, T().vend.holding - n]; });
  return (miss[0] === 'vend' && miss[1] === 'It kept your dollar and your dignity.' && miss[2] === 0 && win[0] === 'vend' && win[1] === 1) || `miss ${JSON.stringify(miss)}, win ${JSON.stringify(win)}`;
});
check('hit', 'hit the Domino\'s clerk and you are banned from ordering for one game hour', async () => {
  await fresh(); calm(); const P = T().player, s = T().shop, n = T().vend.holding;
  P.go(s.staff[0], s.staff[1] - 1.9, 0.1); T().look(SOUTH, -0.1); T().step(5);
  const r = T().hitAnything(), line = said(), ban = T().ban(); T().step(100); await sleep(0);
  const o = await drain(T().order(0)), got = T().vend.holding - n, refused = said(); T().step(1500); await sleep(0); const after = T().ban();
  return (r === 'clerk' && line === "You're banned. For one hour." && ban > 40 && ban <= 50 && got === 0 && refused === 'Still banned. I have a clock.' && after === 0) || `result ${r}, "${line}", ban ${ban}, got food ${got}, refusal "${refused}", ban after an hour ${after}`;
});
check('hit', 'a bark is not a conversation: you can still move, and it fades after 2.6 s', async () => {
  await fresh(); calm(); const p = who('peer'); faceUp(p); T().hitAnything(); T().step(2);
  const on = document.body.classList.contains('bark'), busy = document.body.classList.contains('busy'), buttons = shown('t-jump'); T().step(84); await sleep(0);
  const off = !document.body.classList.contains('bark'); calm(); return (on && !busy && buttons && off) || `bark ${on}, busy ${busy}, buttons ${buttons}, cleared ${off}`;
});
check('hit', 'no hitting during a conversation', async () => {
  await fresh(); calm(); const p = who('peer'); faceUp(p); const t = T().talk(p, [9]); T().step(5); const r = T().hitAnything(), g = p.grudge; await drain(t); calm();
  return (r === null && !g) || `result ${r}, grudge ${g}`;
});

export async function run(group) {
  const out = [], renderer = T().renderer, draw = renderer.render;
  renderer.render = () => {}; // nothing here looks at pixels, and thousands of frames are stepped: skip the drawing
  try {
  for (const [g, list] of Object.entries(groups)) {
    if (group && g !== group) continue;
    for (const c of list) {
      let got; try { got = await Promise.race([c.fn(), sleep(20000).then(() => 'timed out after 20 s')]); } catch (e) { got = `threw: ${e.message}`; }
      if (got === 'timed out after 20 s') { out.push({ group: g, name: c.name, ok: false, got }); break; } // whatever hung is still running: nothing after it can be trusted
      out.push({ group: g, name: c.name, ok: got === true, got: got === true ? '' : String(got) });
    }
  }
  } finally { renderer.render = draw; document.body.classList.toggle('touch', matchMedia('(pointer: coarse)').matches); }
  return out;
}
