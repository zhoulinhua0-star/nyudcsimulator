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
  let done = false, value; Promise.resolve(promise).then(v => { done = true; value = v; }, e => { done = true; value = `threw: ${e && e.message}`; });
  for (let i = 0; i < max && !done; i++) { T().step(10); await sleep(0); }
  return done ? value : 'drain: never settled';
};
// the HUD refreshes four times a second on the wall clock
export const settle = async (frames = 2) => { await sleep(270); T().step(frames); await sleep(0); };
export const shown = id => { const s = getComputedStyle($(id)); return s.display !== 'none' && s.visibility !== 'hidden' && +s.opacity > 0.05; };
export const street = () => { const [x, z] = T().nyu.front; T().go(x + 9, z + 7, 0.6); T().look(0, -0.1); };
export const fresh = async () => {
  document.body.classList.add('touch'); if (T().rooms) T().rooms.happenings = false; if (T().traffic) T().traffic.hits = false; if (T().delivery) T().delivery.auto = false; if (T().carjack) { T().carjack.reset(); T().carjack.off = true; } if (T().honey) T().honey.reset(); T().player.state.hurt = 0; T().real(false); T().setTime(17.6); /* nothing turns up by chance in the middle of a check; the checks move the clock themselves, and each starts after the last class of the day, so no school bell or missed-class message lands in the middle of one */
  if (T().state() !== 'play') { T().play(); T().step(70); } // and let the camera finish coming down from the title flyover
  if (T().heat) { T().heat.muted = true; T().heat.reset(); }
  if (T().life) { T().life.reset(); T().life.auto = false; if (T().player.state.ride) T().street.dismount(T().player); } // nobody's opinion of you, no jobs, and no being hunted, left over from another check
  { const st = T().player.state; st.jumpBoost = 1; st.boost = 1; st.carry = false; st.slow = 1; } // no energy drink left over from an earlier check
  if (T().people.roll) { for (const p of T().people.people) if (p.resident) { p.grudge = 0; p.talking = false; } const real = Math.random; Math.random = () => 0.9; try { T().people.roll(14); } finally { Math.random = real; } } // the dorm residents all out, so that who happens to be home does not decide a check (the dorm group sets its own night and day)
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
check('hud', 'the stick lets go however the touch ends (finger lifted over a chip, touch taken by the browser, page hidden), and nothing on the page can be selected', async () => {
  await fresh(); const c = $('view'), on = () => $('stick').classList.contains('on'), bad = [];
  const ev = (el, type, id, x, y) => el.dispatchEvent(new PointerEvent(type, { pointerId: id, pointerType: 'touch', clientX: x, clientY: y, bubbles: true, cancelable: true })), push = id => { ev(c, 'pointerdown', id, 60, innerHeight * 0.7); ev(c, 'pointermove', id, 60, innerHeight * 0.7 - 40); };
  push(21); if (!on()) return 'the stick did not come on'; ev($('toast'), 'pointerup', 21, 200, 300); if (on()) bad.push('still on after the finger lifted over a chip');
  push(22); ev(document.body, 'pointercancel', 22, 60, 300); if (on()) bad.push('still on after the browser cancelled the touch');
  push(23); dispatchEvent(new Event('blur')); if (on()) bad.push('still on after the page lost focus');
  push(24); document.dispatchEvent(new TouchEvent('touchend', { touches: [], bubbles: true })); if (on()) bad.push('still on with no finger on the glass');
  push(25); if (!on()) bad.push('a new touch could not take the stick afterwards'); ev(c, 'pointerup', 25, 60, 300); T().step(2);
  const st = getComputedStyle(document.documentElement), sel = st.userSelect || st.webkitUserSelect; if (sel !== 'none') bad.push(`page text selectable (${sel})`); if (getComputedStyle($('chat-in')).userSelect === 'none') bad.push('the chat field cannot be selected in');
  const e1 = new Event('selectstart', { bubbles: true, cancelable: true }); $('toast').dispatchEvent(e1); const e2 = new Event('contextmenu', { bubbles: true, cancelable: true }); $('view').dispatchEvent(e2); if (!e1.defaultPrevented || !e2.defaultPrevented) bad.push(`selection ${e1.defaultPrevented ? 'blocked' : 'allowed'}, long-press menu ${e2.defaultPrevented ? 'blocked' : 'allowed'}`);
  return !bad.length || bad.join('; ');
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
const HUD = ['minimap', 'gear', 'clock', 'online', 'place', 'stats', 't-cam', 't-menu', 't-chat', 't-use', 't-hit', 't-jump', 't-drop', 't-alt', 't-phone', 'goal', 'chat-log', 'toast', 'hand'];
check('hud', 'nothing on the HUD overlaps, with every chip showing', async () => {
  await fresh(); T().fakeOnline(); const [x, z] = T().nyu.front; T().go(x, z + 4, 0.6); await settle();
  $('stats').classList.add('on'); $('stat-heat-wrap').hidden = false; $('stat-gpa-wrap').hidden = false; $('stat-gpa').textContent = '3.4'; $('stat-glass').textContent = '164'; if ($('goal')) { $('goal').textContent = 'Bring a pizza to Maya · Room 3, floor 6 ▲ · 1:42'; $('goal').classList.add('on'); } $('t-drop').hidden = false; if ($('t-alt')) $('t-alt').hidden = false; $('hand-text').textContent = 'Eat the pepperoni pizza  (+2)'; $('hand').classList.add('on'); T().chatLine('Sam', 'is anyone on the 9th floor right now, asking for a friend', false); T().toast('A long toast, the longest the game ever shows, about your knees and L Street.'); await sleep(700);
  const bad = clashes(HUD), off = HUD.filter(id => $(id) && shown(id) && !onScreen(rect(id))); if ($('stats').scrollWidth > $('stats').clientWidth + 1) off.push('stats (cut off)');
  $('stats').classList.remove('on'); $('t-drop').hidden = true; if ($('goal')) $('goal').classList.remove('on'); $('hand').classList.toggle('on', T().vend.holding > 0);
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
// someone of a role, chosen so that a swing meant for them cannot land on somebody else: the one whose spot is furthest
// from everyone else on their floor (people walk beats, so their far ends count too)
const who = role => {
  const all = T().people.people, spots = q => [q.home, ...(q.beat ? [q.beat] : [])];
  const room = p => Math.min(9, ...all.filter(q => q !== p && q.level === p.level).flatMap(q => spots(q).map(s => Math.hypot(s[0] - p.home[0], s[1] - p.home[1]))));
  const fits = all.filter(p => p.role === role && !p.resident), free = fits.filter(p => !p.seated && !p.wheelchair); // (not the dorm residents: they may be asleep, or out)
  return (free.length ? free : fits).sort((a, b) => room(b) - room(a))[0];
};
const calm = () => { for (const p of T().people.people) { p.grudge = 0; p.blamed = false; p.sorryFor = null; p.woken = 0; } T().heat?.reset(); document.body.classList.remove('bark'); };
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
  for (const p of T().people.people) { if (p.wheelchair || p.asleep || p.out) continue; const keep = p.g.position.clone(), y = I.Y(p.level); // (Dr. Rubin is not a target: see the review group)
    for (let k = 0; k < 4; k++) { p.g.position.copy(keep); p.off = false; if (!faceUp(p, k)) continue; tried++;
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

check('hit', 'a passer-by on the street answers a hit and hurries off; the neighbours by the tents are left alone', async () => {
  await fresh(); calm(); const P = T().player, w = T().street.walkers[0], g = w.fig.group, keep = g.position.clone(); street(); T().step(3);
  g.position.set(P.pos.x, 0, P.pos.z - 1.0); T().look(NORTH, -0.1); await settle(3);
  const label = $('t-hit').textContent.trim(), r = T().hitAnything(); T().step(2); const name = $('sub-who').textContent, line = said(); T().step(60); const ran = Math.hypot(g.position.x - P.pos.x, g.position.z - P.pos.z);
  const [cx] = T().nyu.centre, tz = T().shop.zf - 1.3; P.go(cx - 22 - 1.9, tz - 1.3, 0.1); T().look(SOUTH, -0.1); T().step(100); await sleep(0); const tent = T().hitAnything(); T().step(100); await sleep(0); g.position.copy(keep);
  return (r === 'passer' && label === 'Hit' && name === 'Passer-by' && line.length > 3 && ran > 3 && tent !== 'passer') || `result ${r}, button "${label}", "${name}: ${line}", ${ran.toFixed(1)} m away after 2 s; at the tent: ${tent}`;
});

// ---- heat: write-ups, being confronted, being walked out
const hot = async () => { await fresh(); calm(); mend(); T().heat.muted = false; T().heat.reset(); };
const alone = (p, fn) => { const moved = T().people.people.filter(q => q !== p && q.level === p.level); for (const q of moved) q.level = 99; try { return fn(); } finally { for (const q of moved) q.level = p.level; } };
const settleDown = async (frames = 200) => { for (let k = 0; k < frames / 10; k++) { T().step(10); await sleep(0); } };
const rla = () => T().people.people.find(p => p.role === 'rla');
check('heat', 'the counter stops at three and fades one per five quiet minutes', async () => {
  await hot(); const H = T().heat, got = []; H.add(5); got.push(H.n); H.reset(); H.add(2); H.tick(299); got.push(H.n); H.tick(2); got.push(H.n); H.add(1); H.tick(299); got.push(H.n); H.tick(2); got.push(H.n); H.reset();
  return got.join() === '3,2,1,2,1' || `got ${got}`;
});
check('heat', 'nobody saw it: a grudge, but no write-up and no confrontation', async () => {
  await hot(); const p = who('peer'), n = T().confronts(); const r = await alone(p, async () => { faceUp(p); const r = T().hitAnything(); await settleDown(150); return r; });
  const ok = r === 'person' && p.grudge === 1 && T().heat.n === 0 && T().confronts() === n && !document.body.classList.contains('busy'); const got = `result ${r}, grudge ${p.grudge}, write-ups ${T().heat.n}, confrontations ${T().confronts() - n}`; calm(); return ok || got;
});
check('heat', 'confronted, you apologise: exactly one write-up', async () => {
  await hot(); const a = rla(); faceUp(a); const out = await drain(T().confront(a, 'hit', [0])), n = T().heat.n, chip = $('stat-heat').textContent; calm();
  return (out === 'sorry' && n === 1 && chip === '★☆☆' && !document.body.classList.contains('busy')) || `outcome ${out}, write-ups ${n}, chip "${chip}"`;
});
check('heat', 'a lie is believed half the time and costs two the other half', async () => {
  await hot(); const a = rla(); faceUp(a);
  const good = await withRandom(0.1, () => drain(T().confront(a, 'hit', [1]))), n1 = T().heat.n; faceUp(a);
  const bad = await withRandom(0.9, () => drain(T().confront(a, 'hit', [1]))), n2 = T().heat.n; calm();
  return (good === 'believed' && n1 === 0 && bad === 'caught-lying' && n2 === 2) || `${good} → ${n1}, ${bad} → ${n2}`;
});
check('heat', 'blaming your roommate works once per person', async () => {
  await hot(); const a = rla(); faceUp(a); const first = await drain(T().confront(a, 'hit', [2])), n = T().heat.n; faceUp(a);
  const t = T().confront(a, 'hit'); for (let i = 0; i < 300 && !$('opts').classList.contains('on'); i++) { T().step(10); await sleep(0); }
  const labels = [...$('opts').children].map(b => b.textContent.replace(/^\d/, '').trim()); $('opts').children[0].click(); await drain(t); calm();
  return (first === 'blamed' && n === 0 && labels.length === 3 && !labels.some(l => /roommate/i.test(l))) || `first ${first} → ${n}; second time offered: ${labels}`;
});
check('heat', 'run and get caught: two write-ups', async () => {
  await hot(); const a = rla(); faceUp(a); const out = await drain(T().confront(a, 'hit', [9])), n = T().heat.n; await settleDown(60); calm();
  return (out === 'caught' && n === 2 && !document.body.classList.contains('busy')) || `outcome ${out}, write-ups ${n}`;
});
check('heat', 'run and leave the floor: you lose them, and they remember', async () => {
  await hot(); const a = rla(); faceUp(a); T().player.go(...clearSpotFar(a)); T().step(3);
  const t = T().confront(a, 'hit', [9]); for (let i = 0; i < 400 && !(a.busy && a.busy.kind === 'chase'); i++) { T().step(5); await sleep(0); }
  const chasing = !!a.busy; street(); const out = await drain(t), n = T().heat.n, g = a.grudge; calm();
  return (chasing && out === 'lost' && n === 0 && g >= 1) || `chase started ${chasing}, outcome ${out}, write-ups ${n}, grudge ${g}`;
});
// a clear spot on someone's floor a few metres from them
const clearSpotFar = (p, want = 6) => { const I = T().interior, [ox, oz] = T().nyu.centre, y = I.Y(p.level); let best = null, bd = 1e9;
  for (let x = -6; x <= 6; x += 0.5) for (let z = -13; z <= 13; z += 0.5) { const d = Math.hypot(x - p.g.position.x, z - p.g.position.z); if (d < want - 2 || d > want + 3 || Math.abs(d - want) >= bd) continue; let ok = true; for (const [a, b] of [[0, 0], [0.6, 0], [-0.6, 0], [0, 0.6], [0, -0.6]]) if (I.solid(ox + x + a, y + 1, oz + z + b, y)) ok = false; if (ok) { bd = Math.abs(d - want); best = [ox + x, oz + z, y + 0.1]; } }
  return best; };
check('heat', 'hit the guard: three write-ups at once, and you are walked out', async () => {
  await hot(); openDoors(); const g = who('guard'), e = T().escorts(); faceUp(g); const r = T().hitAnything(); await settleDown(300);
  const P = T().player, [fx, fz] = T().nyu.front, out = Math.hypot(P.pos.x - fx, P.pos.z - fz - 5.5) < 0.6, shut = T().panes.filter(q => q.door).every(q => !q.broken && q.mesh.visible);
  const ok = r === 'person' && out && shut && T().heat.n === 0 && T().escorts() === e + 1 && !document.body.classList.contains('busy') && !document.body.classList.contains('ko'); const got = `result ${r}, on L Street ${out}, doors shut ${shut}, write-ups ${T().heat.n}, escorts +${T().escorts() - e}, busy ${document.body.classList.contains('busy')}`; calm(); mend(); return ok || got;
});
check('heat', 'a window broken in sight of an RLA: one write-up and a word, no conversation', async () => {
  await hot(); const a = rla(), P = T().player, [ox, oz] = T().nyu.centre, g = T().panes.find(q => q.level === a.level), keep = a.g.position.clone(), x = (g.x0 + g.x1) / 2;
  a.g.position.set(x - ox + 2.5, keep.y, g.z - oz - 3); P.go(x, g.z - 0.9, T().interior.Y(a.level) + 0.1); T().look(SOUTH, -0.1); T().step(3);
  const r = T().hitAnything(); T().step(3); const line = said(), n = T().heat.n, busy = document.body.classList.contains('busy'); await settleDown(100); a.g.position.copy(keep); calm(); mend();
  return (r === 'glass' && n === 1 && !busy && T().people.pool(a, 'sawGlass').includes(line)) || `result ${r}, write-ups ${n}, busy ${busy}, said "${line}"`;
});
check('heat', 'ten hits in a second: one confrontation, never more than three write-ups, one escort at most', async () => {
  await hot(); const a = rla(), c0 = T().confronts(), e0 = T().escorts(); let max = 0; faceUp(a); // the RLA is their own witness
  for (let k = 0; k < 10; k++) { T().hitAnything(); T().step(3); max = Math.max(max, T().heat.n); }
  for (let i = 0; i < 300 && !$('opts').classList.contains('on'); i++) { T().step(10); await sleep(0); max = Math.max(max, T().heat.n); }
  const opened = $('opts').classList.contains('on'); if (opened) $('opts').children[0].click(); await settleDown(300); max = Math.max(max, T().heat.n);
  const c = T().confronts() - c0, e = T().escorts() - e0; calm();
  return (c === 1 && max <= 3 && e <= 1 && !document.body.classList.contains('busy')) || `confrontations ${c} (panel opened ${opened}), most write-ups ${max}, escorts ${e}, busy ${document.body.classList.contains('busy')}`;
});
check('heat', 'the seated guard deals with you from the desk', async () => {
  await hot(); const g = T().people.people.find(p => p.role === 'guard'), keep = g.g.position.clone(); T().player.go(...clearSpotFar(g)); T().step(3);
  const out = await drain(T().confront(g, 'hit', [0])), moved = g.g.position.distanceTo(keep); calm();
  return (out === 'sorry' && moved < 0.01) || `outcome ${out}, guard moved ${moved.toFixed(2)} m`;
});
check('heat', 'leave by the street while they are walking over: nothing is left stuck', async () => {
  await hot(); const a = rla(), I = T().interior, [ox, oz] = T().nyu.centre; T().player.go(...clearSpotFar(a)); T().step(3);
  const t = T().confront(a, 'hit'); T().step(8); await sleep(0); const walking = !!a.busy; street(); const out = await drain(t); await settleDown(60);
  const inWall = I.solid(a.g.position.x + ox, I.Y(a.level) + 1, a.g.position.z + oz, I.Y(a.level)); const ok = walking && out === 'lost' && !a.busy && !inWall && !document.body.classList.contains('busy') && !document.body.classList.contains('talking'); calm();
  return ok || `was walking over ${walking}, outcome ${out}, still busy ${!!a.busy}, in a wall ${inWall}, player busy ${document.body.classList.contains('busy')}`;
});
check('heat', 'whoever chases you never passes through a wall, and goes home afterwards', async () => {
  await hot(); const a = rla(), I = T().interior, [ox, oz] = T().nyu.centre, y = I.Y(a.level), home = [...a.home]; faceUp(a); let through = 0, far = 0;
  const t = T().confront(a, 'hit', [9]); for (let i = 0; i < 400 && !(a.busy && a.busy.kind === 'chase'); i++) { T().step(5); await sleep(0); }
  T().player.go(...clearSpotFar(a)); let done = false; t.then(() => { done = true; });
  for (let f = 0; f < 320 && !done; f++) { T().step(1); if (I.solid(a.g.position.x + ox, y + 1, a.g.position.z + oz, y)) through++; far = Math.max(far, Math.hypot(a.g.position.x - home[0], a.g.position.z - home[1])); if (f % 10 === 0) await sleep(0); }
  const out = await drain(t); street(); await settleDown(700); const back = Math.hypot(a.g.position.x - home[0], a.g.position.z - home[1]); calm();
  return (through === 0 && far > 1 && back < 0.1 && (out === 'caught' || out === 'lost')) || `frames inside a wall ${through}, got ${far.toFixed(1)} m from home, ended ${back.toFixed(2)} m from home, outcome ${out}`;
});

// ---- found by the whole-branch review
const touchTap = (el, x, y) => { const r = el.getBoundingClientRect(), o = { pointerId: 31, pointerType: 'touch', clientX: x ?? r.x + r.width / 2, clientY: y ?? r.y + r.height / 2, bubbles: true, cancelable: true }; el.dispatchEvent(new PointerEvent('pointerdown', o)); el.dispatchEvent(new PointerEvent('pointerup', o)); }; // a tap as iOS delivers it with another finger down: pointer events, and no click
check('review', 'Use and the dialogue rows work with a thumb still on the stick', async () => {
  await fresh(); calm(); const c = $('view'), s = T().shop; T().player.go(s.till[0], s.till[1] - 0.9, 0.6); await settle();
  c.dispatchEvent(new PointerEvent('pointerdown', { pointerId: 30, pointerType: 'touch', clientX: 60, clientY: innerHeight * 0.7, bubbles: true }));
  touchTap($('t-use')); T().step(5); const started = document.body.classList.contains('busy');
  for (let i = 0; i < 300 && !$('opts').classList.contains('on'); i++) { T().step(10); await sleep(0); } await sleep(450);
  const rows = [...$('opts').children]; if (rows.length) touchTap(rows.at(-1)); T().step(3); const picked = !$('opts').classList.contains('on');
  c.dispatchEvent(new PointerEvent('pointerup', { pointerId: 30, pointerType: 'touch', clientX: 60, clientY: innerHeight * 0.7, bubbles: true })); await settleDown(300);
  return (started && picked && !document.body.classList.contains('busy')) || `Use started the order ${started}, row tap picked ${picked}, busy after ${document.body.classList.contains('busy')}`;
});
check('review', 'a row tapped the instant the choices appear is ignored (no saying a line unread)', async () => {
  await fresh(); calm(); const t = T().talk(T().people.people[0]); for (let i = 0; i < 300 && !$('opts').classList.contains('on'); i++) { T().step(10); await sleep(0); }
  touchTap($('opts').children[0]); T().step(2); const early = $('opts').classList.contains('on'); await sleep(450); touchTap([...$('opts').children].at(-1)); await drain(t);
  return early || 'a tap in the first instant picked a line';
});
check('review', 'run to the elevator: the chaser cannot catch you inside it, and you come out of it normally', async () => {
  await hot(); const a = rla(), P = T().player, I = T().interior; T().heat.add(1); faceUp(a);
  const t = T().confront(a, 'hit', [9]); for (let i = 0; i < 400 && !(a.busy && a.busy.kind === 'chase'); i++) { T().step(5); await sleep(0); }
  const spot = I.carSpots(I.carNear(P.pos)).front; P.go(spot[0] - 0.6, spot[1], I.Y(a.level) + 0.1); T().step(2);
  const ride = T().useLift(0), out = await drain(t); await drain(ride); await settleDown(100);
  const ok = out === 'lost' && T().heat.n === 1 && !P.state.noclip && !P.state.auto && !document.body.classList.contains('busy') && I.isInside(P.pos) && I.levelOf(P.pos.y + 0.3) === 0 && !document.querySelector('dialog[open]');
  const got = `outcome ${out}, write-ups ${T().heat.n}, noclip ${P.state.noclip}, busy ${document.body.classList.contains('busy')}, inside ${I.isInside(P.pos)} on level ${I.levelOf(P.pos.y + 0.3)}, dialog open ${!!document.querySelector('dialog[open]')}`; calm(); return ok || got;
});
check('review', 'three write-ups while you are in a conversation: the escort waits until it is over', async () => {
  await hot(); const p = who('peer'), e = T().escorts(); faceUp(p); const t = T().talk(p, [9]); T().step(5); T().heat.add(3); T().step(20); await sleep(0);
  const during = document.body.classList.contains('ko') || !document.body.classList.contains('talking'); await drain(t); await settleDown(300);
  const P = T().player, [fx, fz] = T().nyu.front, out = Math.hypot(P.pos.x - fx, P.pos.z - fz - 5.5) < 0.6; calm();
  return (!during && out && T().escorts() === e + 1 && !document.body.classList.contains('busy') && !document.body.classList.contains('talking')) || `interrupted the conversation ${during}, escorted afterwards ${out}, escorts +${T().escorts() - e}`;
});
check('review', 'three write-ups reached while someone is walking over, then you leave: you are still escorted', async () => {
  await hot(); const a = rla(), e = T().escorts(); T().heat.add(2); T().player.go(...clearSpotFar(a)); T().step(3);
  const t = T().confront(a, 'hit'); T().step(8); await sleep(0); T().heat.add(1); street(); const out = await drain(t); await settleDown(300); const n = T().heat.n, d = T().escorts() - e; calm();
  return (out === 'lost' && n === 0 && d === 1) || `outcome ${out}, write-ups left ${n}, escorts +${d}`;
});
check('review', 'Settings opened while someone walks over: the confrontation waits for it to close', async () => {
  await hot(); const a = rla(); T().player.go(...clearSpotFar(a)); T().step(3);
  const t = T().confront(a, 'hit'); T().step(5); $('gear').click(); await settleDown(200);
  const under = document.body.classList.contains('talking'); $('menu').close(); await sleep(30);
  for (let i = 0; i < 300 && !$('opts').classList.contains('on'); i++) { T().step(10); await sleep(0); }
  const began = document.body.classList.contains('talking'), frozen = T().player.state.active === false; if ($('opts').children.length) $('opts').children[0].click(); await drain(t); calm();
  return (!under && began && frozen) || `started under the menu ${under}, started after it closed ${began}, player held still ${frozen}`;
});
check('review', 'someone knocked to the far side of a wall does not walk home through it', async () => {
  await hot(); T().heat.muted = true; const I = T().interior, [ox, oz] = T().nyu.centre, P = T().player; let p = null, spot = null;
  for (const q of T().people.people) { if (q.beat || q.seated || q.wheelchair) continue; const y = I.Y(q.level);
    for (let a = 0; a < 6.28 && !spot; a += 0.4) for (const r of [2, 2.6, 3.2]) { const x = q.home[0] + Math.cos(a) * r, z = q.home[1] + Math.sin(a) * r; let wall = false;
      if ([[0, 0], [0.4, 0], [-0.4, 0], [0, 0.4], [0, -0.4]].some(([u, v]) => I.solid(ox + x + u, y + 1, oz + z + v, y))) continue;
      for (let k = 0.15; k < 0.9; k += 0.05) if (I.solid(ox + q.home[0] + (x - q.home[0]) * k, y + 1, oz + q.home[1] + (z - q.home[1]) * k, y)) wall = true;
      if (wall) { p = q; spot = [x, z]; break; } }
    if (spot) break; }
  if (!p) return 'found nobody with a wall near their spot';
  const y = I.Y(p.level); p.g.position.x = spot[0]; p.g.position.z = spot[1]; P.go(ox + spot[0] + 0.9, oz + spot[1], y + 0.1); T().step(3); T().people.hit(p, {}, P.pos); p.shove = null;
  P.go(...clearSpotFar(p)); let through = 0; for (let f = 0; f < 400; f++) { T().step(1); if (I.solid(p.g.position.x + ox, y + 1, p.g.position.z + oz, y)) through++; if (f % 20 === 0) await sleep(0); }
  street(); await settleDown(100); P.go(...clearSpotFar(p)); T().step(5); const back = Math.hypot(p.g.position.x - p.home[0], p.g.position.z - p.home[1]); calm();
  return (through === 0 && back < 0.1) || `${p.name}: ${through} frames inside a wall on the way back; ${back.toFixed(2)} m from their spot once nobody was looking`;
});
check('review', 'what people say in chat does not block the stick underneath it', async () => {
  await fresh(); T().fakeOnline(); T().chatLine('Sam', 'is anyone on the 9th floor right now', false); await sleep(60);
  const r = $('chat-log').firstElementChild.getBoundingClientRect(), el = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
  return el === $('view') || `a touch there lands on ${el && (el.id || el.tagName)}`;
});
check('review', 'on a phone, the hints do not name keys', async () => {
  await fresh(); calm(); const n = T().vend.holding; await drain(T().order(0)); const food = $('toast').textContent; T().vend.consume(); await settleDown(200);
  return (T().vend.holding > n - 1 && !/Press Q|\bQ to\b/.test(food)) || `after ordering: "${food}"`;
});
check('review', 'Dr. Rubin is not a target', async () => {
  await fresh(); calm(); const p = T().people.people.find(q => q.wheelchair); if (!faceUp(p)) return 'nowhere to stand'; const r = T().hitAnything(); T().step(60); const g = p.grudge; calm();
  return (r !== 'person' && !g) || `result ${r}, grudge ${g}`;
});

// ---- rooms and the people in them
// is this line one of theirs on that topic? (lines can carry {day} and the like, filled in when spoken)
const inPool = (p, topic, line) => T().people.pool(p, topic).some(l => new RegExp('^' + l.replace(/[.*+?^$()|[\]\\]/g, '\\$&').replace(/\{\w+\}/g, '.+') + '$').test(line));
const person = id => T().people.people.find(p => p.id === id);
const roomOf = p => { const [x, y, z] = whereIs(p); return T().interior.roomAt({ x, y, z }); };
check('rooms', 'each professor waits in their own classroom, with their subject, and does not wander', async () => {
  await fresh(); calm(); const I = T().interior, [ox, oz] = T().nyu.centre, bad = [];
  for (const [id, name, subject, room, level] of [['volpe', 'Dr. Volpe', 'International Economics', /^B109/, -1], ['sam', 'Professor Sam', 'Writing as Exploration', /^B205/, -2], ['cheng', 'Dr. Cheng', 'Global Works', /^Classroom/, 2], ['rubin', 'Dr. Rubin', 'Arts and Culture', /^Classroom/, 2]]) {
    const p = person(id); if (!p) { bad.push(`${name} is missing`); continue; }
    const y = I.Y(p.level), inWall = [[0, 0], [0.35, 0], [-0.35, 0], [0, 0.35], [0, -0.35]].some(([a, b]) => I.solid(p.g.position.x + ox + a, y + 1, p.g.position.z + oz + b, y));
    if (p.name !== name || p.subject !== subject || p.level !== level || !room.test(roomOf(p)) || p.beat || inWall) bad.push(`${name}: "${p.name}", ${p.subject}, level ${p.level}, in "${roomOf(p)}", walks ${!!p.beat}, in something ${inWall}`); }
  return !bad.length || bad.join('; ');
});
check('rooms', 'a name shows over someone\'s head when you are near, and not from across the floor', async () => {
  await fresh(); calm(); const p = who('peer'); if (!faceUp(p)) return 'nowhere to stand'; T().step(5); const near = !!p.tag && p.tag.visible;
  T().player.go(...clearSpotFar(p, 11)); T().step(5); const d = Math.hypot(T().player.pos.x - whereIs(p)[0], T().player.pos.z - whereIs(p)[2]), far = !!p.tag && p.tag.visible;
  return (near && d > 8 && !far) || `shown when near ${near}; shown at ${d.toFixed(1)} m ${far}`;
});
check('rooms', 'the second button fist-bumps a student, waves to staff, and is left hanging by someone you hit', async () => {
  await fresh(); calm(); const out = [], bad = [];
  for (const [role, verb, kind] of [['peer', 'Bump', 'bump'], ['staff', 'Wave', 'wave'], ['prof', 'Wave', 'wave']]) { const p = role === 'prof' ? person('rubin') : who(role); if (!faceUp(p)) { bad.push(`${role}: nowhere to stand`); continue; } await settle(3);
    const label = $('t-alt').textContent.trim(), vis = shown('t-alt'), a = T().altAction(); if (!a) { bad.push(`${role}: no action`); continue; } a[1](); T().step(3);
    if (label !== verb || !vis || p.grudge || !inPool(p, kind, said())) bad.push(`${role}: button "${label}" shown ${vis}, grudge ${p.grudge}, said "${said()}"`); T().step(100); await sleep(0); }
  const p = who('peer'); faceUp(p); T().hitAnything(); T().step(100); await sleep(0); T().altAction()[1](); T().step(3); if (!T().people.pool(p, 'leftHanging').includes(said())) bad.push(`after a hit: "${said()}"`); T().step(100); await sleep(0);
  street(); await settle(3); if (shown('t-alt')) bad.push('button still showing with nobody near'); calm();
  return !bad.length || bad.join('; ');
});
check('rooms', 'G does what the second button does, and can be rebound like any other key', async () => {
  await desk(); const p = who('peer'); faceUp(p); key('keydown', 'KeyG'); key('keyup', 'KeyG'); T().step(3); const line = said(); T().step(100); await sleep(0);
  $('gear').click(); [...$('menu').querySelectorAll('.tabs button')].find(b => b.dataset.tab === 'controls').click(); const row = !!$('m-keys').querySelector('button[data-act="alt"]'); $('menu').close(); await sleep(30); T().step(3); calm();
  return (T().people.pool(p, 'bump').includes(line) && row) || `said "${line}", rebind row ${row}`;
});

// ---- something to do in every room
const R_ = () => T().rooms, spot = id => R_().spots.find(s => s.id === id);
const standAt = (s, level) => { const [ox, oz] = T().nyu.centre; T().player.go(ox + s.x, oz + s.z, T().interior.Y(level) + 0.1); T().step(4); return Math.hypot(T().player.pos.x - ox - s.x, T().player.pos.z - oz - s.z); };
const emptyFloor = async (level, fn) => { const moved = T().people.people.filter(q => q.level === level); for (const q of moved) q.level = 99; try { return await fn(); } finally { for (const q of moved) q.level = level; } };
const quiet = async () => { await fresh(); calm(); mend(); R_().reset(); };
const everyoneOut = () => { const real = Math.random; Math.random = () => 0.9; try { T().people.roll(14); } finally { Math.random = real; } T().step(2); }; // the residents re-roll themselves every 40 s on floors you are not on; a check about a bed wants that bed empty
const ROOMS_WITH_THEIR_OWN = [/^Dorm room/, /^Vending room$/]; // beds to nap on and mattresses to take; the machines
check('rooms', 'every room on every floor has something to do in it', async () => {
  await quiet(); const I = T().interior, bad = [];
  for (let i = -3; i <= 8; i++) for (const r of I.levels[i].rooms) { if (ROOMS_WITH_THEIR_OWN.some(x => x.test(r.name))) continue; if (!R_().spots.some(s => s.levels.includes(i) && s.room === r.name)) bad.push(`L${i} ${r.name}`); }
  return !bad.length || `nothing to do in: ${bad.join(', ')}`;
});
check('rooms', 'every spot can be walked to, is in the room it says, and Use names it', async () => {
  await quiet(); const I = T().interior, bad = []; let n = 0;
  for (const s of R_().spots) for (const level of s.levels) { n++;
    await emptyFloor(level, async () => { const off = standAt(s, level); T().step(2); const a = T().action(), near = R_().near(T().player.pos, { inside: true, level }), room = I.roomAt(T().player.pos);
      if (off > 0.5 || !near || near.spot.id !== s.id || !a || a[3] !== s.verbNow() || (s.strict !== false && room !== s.room)) bad.push(`${s.id} L${level}: ${off.toFixed(2)} m off, nearest ${near?.spot.id}, Use "${a?.[3]}" want "${s.verbNow()}", in "${room}"`); }); }
  return (n > 40 && !bad.length) || `${n} spots; ${bad.slice(0, 6).join(' | ')}`;
});
check('rooms', 'every interaction runs to its end and leaves you free to move', async () => {
  await quiet(); T().heat.muted = true; const bad = [];
  for (const s of R_().spots) { const level = s.levels[0]; standAt(s, level); T().step(3);
    for (let pass = 0; pass < (s.twice ? 2 : 1); pass++) { const r = await Promise.race([drain(R_().run(s, [0, 0, 0, 0, 0, 0]), 1500), sleep(15000).then(() => 'stuck')]); await settleDown(60);
      if (r === 'stuck' || r === 'drain: never settled' || document.body.classList.contains('busy') || document.body.classList.contains('talking') || !T().player.state.active || document.querySelector('dialog[open]') || shown('game')) { bad.push(`${s.id}: ${r === 'stuck' ? 'never finished' : 'left you held'}`); break; } } }
  R_().reset(); street(); await settleDown(100); return !bad.length || bad.join('; ');
});
check('rooms', 'a class: the professor asks, a good answer is a 4.0, and the GPA is kept', async () => {
  await quiet(); const s = spot('class-volpe'); standAt(s, -1); T().step(3); const before = T().gpa().n; const out = await drain(R_().run(s, [0]), 1500); const g = T().gpa();
  return (out === 4 && g.n === Math.min(12, before + 1) && // (the last twelve grades are the ones that count)
    /GPA/.test($('stats').textContent) && JSON.parse(localStorage.getItem('nyudc')).grades.length === g.n) || `grade ${out}, grades kept ${g.n - before}, chip "${$('stats').textContent}"`;
});
check('rooms', 'the printer jams, and a hit unjams it', async () => {
  await quiet(); const s = spot('printer'); standAt(s, -3); T().look(Math.PI * 0.75, -0.1); T().step(3); await withRandom(0.1, () => drain(R_().run(s)));
  const jam = R_().state.jam, verb = $('t-hit') && (await settle(3), $('t-hit').textContent.trim()), r = T().hitAnything(); T().step(3);
  return (jam === true && verb === 'Hit' && r === 'printer' && R_().state.jam === false) || `jammed ${jam}, button "${verb}", hit result ${r}, jam after ${R_().state.jam}`;
});
check('rooms', 'laundry: start a wash, come back late, and someone has moved it', async () => {
  await quiet(); const s = spot('laundry'); standAt(s, -3); await drain(R_().run(s, [0])); const going = R_().state.wash > 0, v1 = s.verbNow(); R_().update(200); const v2 = s.verbNow(); await drain(R_().run(s, [0])); const t = $('toast').textContent;
  return (going && v1 === 'Wait' && v2 === 'Collect' && /sock|moved|table/i.test(t) && !(R_().state.wash > 0)) || `started ${going}, verbs ${v1} → ${v2}, "${t}"`;
});
check('rooms', 'the desk bell: the guard runs out of patience, and the fourth ring is a write-up', async () => {
  await quiet(); T().heat.muted = false; T().heat.reset(); const s = spot('bell'), g = person('guard'), heard = []; standAt(s, 0);
  for (let k = 0; k < 4; k++) { await drain(R_().run(s)); T().step(3); heard.push(said()); T().step(90); await sleep(0); }
  const n = T().heat.n; calm(); return (new Set(heard).size === 4 && n === 1 && $('sub-who').textContent === g.name) || `write-ups ${n}; heard ${JSON.stringify(heard)}`;
});
check('rooms', 'the water fountain: a drink alone, a splash when someone is beside you', async () => {
  await quiet(); const s = spot('fountain'), p = T().people.people.find(q => q.role === 'peer' && q.level === -2), keep = [p.g.position.clone(), p.level]; standAt(s, -2); const alone = await emptyFloor(-2, async () => s.verbNow());
  p.g.position.set(s.x - 1.2, T().interior.Y(-2), s.z + 0.4); T().step(3); const withOne = s.verbNow(); await drain(R_().run(s)); T().step(3); const f = p.flinch > 0, g = p.grudge; T().step(90); await sleep(0); p.g.position.copy(keep[0]); p.level = keep[1]; calm();
  return (alone === 'Drink' && withOne === 'Splash' && f && !g) || `alone "${alone}", with someone "${withOne}", they flinched ${f}, grudge ${g}`;
});
check('rooms', 'the second button naps on a bed that has its mattress, never one through a wall: three hours pass', async () => {
  await quiet(); everyoneOut(); const I = T().interior, [ox, oz] = T().nyu.centre, b = I.beds.find(q => q.level === 5 && q.m), P = T().player; P.go(ox + b.x + 0.95, oz + b.z, I.Y(5) + 0.1); T().step(4); await settle(3);
  const a = T().altAction(), label = $('t-alt').textContent.trim(), h0 = T().clock.hour; if (!a) return 'no nap offered'; await drain(a[1]()); const dh = (T().clock.hour - h0 + 24) % 24;
  const m = b.m; b.m = null; T().step(3); const gone = (T().altAction() || [])[2] === 'Nap'; b.m = m;
  return (label === 'Nap' && Math.abs(dh - 3) < 0.2 && !gone && !document.body.classList.contains('busy')) || `button "${label}", ${dh.toFixed(2)} h passed, offered on a bare frame ${gone}`;
});
check('rooms', 'popcorn in the common room brings people into the room, around the walls, and they go home', async () => {
  await quiet(); const s = spot('popcorn'), I = T().interior, [ox, oz] = T().nyu.centre, y = I.Y(5), here = T().people.people.filter(p => p.level === 5), n = T().vend.holding; standAt(s, 5); T().step(3);
  const t = R_().run(s); let inRoom = 0, through = 0, profs = 0; for (let f = 0; f < 520; f++) { T().step(1); inRoom = Math.max(inRoom, here.filter(p => p.g.position.x < -5.45 && Math.hypot(p.g.position.x - s.x, p.g.position.z - s.z) < 3.2).length); for (const p of here) { if (I.solid(p.g.position.x + ox, y + 1, p.g.position.z + oz, y)) through++; if (p.busy && p.role === 'prof') profs++; } if (f % 20 === 0) await sleep(0); }
  const said_ = await drain(t), toastText = $('toast').textContent; street(); await settleDown(200); const away = here.filter(p => Math.hypot(p.g.position.x - p.home[0], p.g.position.z - p.home[1]) > 0.15 && !p.beat).map(p => p.name);
  return (inRoom >= 1 && said_ === inRoom && through === 0 && !away.length && T().vend.holding === n + 1) || `in the room ${inRoom}, counted ${said_}, "${toastText}", frames in a wall ${through}, not home ${away}`;
});
check('rooms', 'professors are never called out of their classrooms', async () => {
  await quiet(); const bad = [];
  for (const [id, level] of [['study', -1], ['stage', -1], ['piano', -2]]) { const s = spot(id); standAt(s, level); T().step(3); const t = R_().run(s, [0, 0, 0, 0, 0, 0]); for (let f = 0; f < 200; f++) { T().step(1); for (const p of T().people.people) if (p.role === 'prof' && p.busy) bad.push(`${p.name} for ${id}`); if (f % 20 === 0) await sleep(0); } await drain(t, 1500); await settleDown(60); }
  return !bad.length || [...new Set(bad)].join('; ');
});
check('rooms', 'walk straight up to anyone and Use is Talk, whatever else is nearby', async () => {
  await quiet(); const bad = []; let tried = 0;
  for (const p of T().people.people) for (let k = 0; k < 4; k++) { if (p.asleep || p.out || !faceUp(p, k)) continue; tried++; T().step(2); const a = T().action(); if (!a || a[3] !== 'Talk') bad.push(`${p.name} from side ${k}: "${a && a[3]}"`); }
  return (tried > 40 && !bad.length) || `tried ${tried}; ${bad.slice(0, 6).join('; ')}`;
});
check('rooms', 'start a study group, then take the elevator: nothing happens to you in the lift', async () => {
  await quiet(); const s = spot('study'), P = T().player, I = T().interior; standAt(s, -1); T().step(3); const t = R_().run(s); T().step(4); await sleep(0);
  let odd = 0; const lift = document.body.classList.contains('busy') ? null : (P.go(...I.carSpots(0).front.map((v, k) => v - (k ? 0 : 0.6)), I.Y(-1) + 0.1), T().step(2), T().useLift(0));
  for (let f = 0; f < 500; f++) { T().step(1); if (P.state.noclip && (P.state.active || document.body.classList.contains('ko'))) odd++; if (f % 20 === 0) await sleep(0); }
  await drain(t, 1500); if (lift) await drain(lift, 1500); await settleDown(60);
  return (odd === 0 && !document.body.classList.contains('busy') && !document.body.classList.contains('ko')) || `${odd} frames loose or blacked out inside the lift; busy ${document.body.classList.contains('busy')}`;
});
check('rooms', 'pressing Study twice is one study group', async () => {
  await quiet(); const s = spot('study'); standAt(s, -1); T().step(3); const h0 = T().clock.hour, a = R_().run(s), b = R_().run(s); await drain(a, 1500); await drain(b, 1500); await settleDown(60); const dh = (T().clock.hour - h0 + 24) % 24;
  return (dh > 0.9 && dh < 1.3) || `${dh.toFixed(2)} hours passed`;
});
check('rooms', 'Escape during a professor\'s question is not an answer', async () => {
  await quiet(); const s = spot('class-volpe'); standAt(s, -1); T().step(3); const before = JSON.stringify(JSON.parse(localStorage.getItem('nyudc')).grades || []), t = R_().run(s);
  for (let i = 0; i < 300 && !$('opts').classList.contains('on'); i++) { T().step(10); await sleep(0); } key('keydown', 'Escape'); T().step(30); await sleep(0);
  const still = $('opts').classList.contains('on'), same = JSON.stringify(JSON.parse(localStorage.getItem('nyudc')).grades || []) === before; $('opts').children[0].click(); await drain(t, 1500);
  return (still && same) || `question still open ${still}, grades untouched ${same}`;
});
check('rooms', 'the timing game answers a press at once, and ignores a held key', async () => {
  await quiet(); const s = spot('pingpong'); standAt(s, -3); T().step(3); const t = R_().run(s); T().step(8); await sleep(0);
  window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Space', repeat: true, bubbles: true, cancelable: true })); T().step(2); const held = $('game-dot').className;
  key('keydown', 'Space'); T().step(4); await sleep(0); T().step(2); const pressed = $('game-dot').className; for (let k = 0; k < 6; k++) { await settleDown(40); key('keydown', 'Space'); } await drain(t, 1500);
  return (held === '' && pressed !== '' && !shown('game')) || `after a held key "${held}", 6 frames after a press "${pressed}", overlay still up ${shown('game')}`;
});
check('rooms', 'a nap is three hours for everything: the Domino\'s ban and the wash move on with it', async () => {
  await quiet(); const I = T().interior, [ox, oz] = T().nyu.centre, P = T().player, s = T().shop; P.go(s.staff[0], s.staff[1] - 1.9, 0.1); T().look(SOUTH, -0.1); T().step(5); T().hitAnything(); T().step(100); await sleep(0); const ban = T().ban();
  standAt(spot('laundry'), -3); await drain(R_().run(spot('laundry'), [0])); everyoneOut(); const b = I.beds.find(q => q.level === 5 && q.m); P.go(ox + b.x + 0.95, oz + b.z, I.Y(5) + 0.1); T().step(4); const nap = T().altAction(); if (!nap || nap[2] !== 'Nap') return `no nap offered (${nap && nap[2]})`; await drain(nap[1]());
  return (ban > 40 && T().ban() === 0 && R_().state.washed === true) || `ban before ${ban.toFixed(0)}, after ${T().ban().toFixed(0)}; wash finished ${R_().state.washed}`;
});
check('rooms', 'the 9th floor: a fort goes up, and the roommate who keeps going up there is there', async () => {
  await quiet(); const s = spot('fort'), p = person('ninth'); standAt(s, 8); const v1 = s.verbNow(); await drain(R_().run(s)); const up = R_().state.fort === true, v2 = s.verbNow();
  const walled = T().interior.solid(T().nyu.centre[0] - 0.8, T().interior.Y(8) + 1, T().nyu.centre[1] + 7.6, T().interior.Y(8)); R_().reset(); const cleared = !T().interior.solid(T().nyu.centre[0] - 0.8, T().interior.Y(8) + 1, T().nyu.centre[1] + 7.6, T().interior.Y(8));
  return (v1 === 'Build' && up && v2 === 'Hide' && walled && cleared && p && p.level === 8 && p.role === 'peer') || `verbs ${v1} → ${v2}, fort ${up}, roommate ${p && p.level}`;
});
check('rooms', 'the piano and the Switch are the same timing game, scored by what you hit', async () => {
  await quiet(); const bad = [];
  for (const [id, level] of [['piano', -2], ['switch', 5]]) { const s = spot(id); standAt(s, level); T().step(3); const all = await drain(R_().run(s, [1, 1, 1, 1, 1, 1]), 1500); await settleDown(80); standAt(s, level); const none = await drain(R_().run(s, [0, 0, 0, 0, 0, 0]), 1500); await settleDown(80); if (!(all >= 4 && none === 0)) bad.push(`${id}: all hit ${all}, all missed ${none}`); }
  return !bad.length || bad.join('; ');
});
check('rooms', 'something near you and someone near you: the nearer one is on Use, and Talk is never lost', async () => {
  await quiet(); const s = spot('mailroom'), p = T().people.people.find(q => q.role === 'peer' && q.level === -3), keep = [p.g.position.clone(), p.level], // someone who lives on this floor: a figure is drawn with its own floor
    [ox, oz] = T().nyu.centre, y = T().interior.Y(-3); standAt(s, -3);
  p.level = -3; p.g.position.set(s.x + 1.9, y, s.z + 0.3); T().step(3); const far = T().action()[3]; p.g.position.set(s.x + 0.5, y, s.z + 0.5); T().player.go(ox + s.x + 0.6, oz + s.z + 0.9, y + 0.1); T().step(3); const near = T().action()[3]; p.g.position.copy(keep[0]); p.level = keep[1];
  return (far === s.verb && near === 'Talk') || `person 1.9 m away: "${far}"; person beside you: "${near}"`;
});

// ---- the laundry room's doors, and ping-pong with and without someone
const pickRow = async (re, wait = 300) => { for (let i = 0; i < wait && !$('opts').classList.contains('on'); i++) { T().step(10); await sleep(0); } const b = [...$('opts').children].find(x => re.test(x.textContent)); if (!b) return `no choice matching ${re}: ${[...$('opts').children].map(x => x.textContent.replace(/^\d/, ''))}`; b.click(); T().step(2); await sleep(0); return true; };
check('rooms', 'laundry: you can tear a washer door off; it ends up on the floor, and you are asked what to do about it', async () => {
  await quiet(); const s = spot('laundry'), L = R_().laundry; standAt(s, -3); T().step(3); const t = R_().run(s);
  const a = await pickRow(/washer door/i); if (a !== true) return a; for (let i = 0; i < 400 && L.doors.w.every(Boolean); i++) { T().step(5); await sleep(0); }
  for (let i = 0; i < 300 && !$('opts').classList.contains('on'); i++) { T().step(5); await sleep(0); } // it has landed by the time you are asked what to do about it
  const k = L.doors.w.indexOf(false), mesh = k >= 0 && L.mesh('w', k), low = mesh && mesh.position.y - T().interior.Y(-3) < 0.25 && mesh.visible;
  const b = await pickRow(/fix it yourself/i), offered = [...$('opts').children].map(x => x.textContent); const c = b === true ? true : b; await settleDown(40); for (let i = 0; i < 12 && shown('game'); i++) { key('keydown', 'Space'); await settleDown(40); } await drain(t, 1500);
  return (k >= 0 && low && c === true && s.verbNow() !== undefined && !document.body.classList.contains('busy')) || `door off ${k}, on the floor ${low}, follow-up ${c}`;
});
check('rooms', 'laundry: a dryer door too; fixing it yourself works if you get it right, and it comes off again if you do not', async () => {
  await quiet(); const L = R_().laundry; standAt(spot('laundry'), -3); T().step(3); await drain(L.tear('d', 1), 1500); const off = L.doors.d[1] === false;
  const bad = await drain(L.fix([0, 0, 0]), 1500), still = L.doors.d[1] === false; const good = await drain(L.fix([1, 1, 1]), 1500), on = L.doors.d[1] === true, m = L.mesh('d', 1), back = Math.hypot(m.position.x - m.userData.home.x, m.position.y - m.userData.home.y, m.position.z - m.userData.home.z) < 0.01 && Math.abs(m.rotation.x) < 0.01;
  return (off && bad === false && still && good === true && on && back) || `off ${off}; bad fix ${bad}, still off ${still}; good fix ${good}, on ${on}, back in place ${back}`;
});
check('rooms', 'laundry: call maintenance: Facilities walks over and puts it back; with nobody on shift it is a ticket and stays off', async () => {
  await quiet(); const L = R_().laundry, f = T().people.people.find(p => p.name === 'Facilities staff' && p.level === -3); standAt(spot('laundry'), -3); T().step(3); await drain(L.tear('w', 0), 1500);
  const none = await emptyFloor(-3, async () => drain(L.call(), 1500)), stillOff = L.doors.w[0] === false, ticket = $('toast').textContent;
  if (!f) return (none === false && stillOff && /ticket/i.test(ticket)) || `nobody on shift: ${none}, still off ${stillOff}, "${ticket}"`;
  const came = await drain(L.call(), 2500); await settleDown(100); return (none === false && stillOff && /ticket/i.test(ticket) && came === true && L.doors.w[0] === true) || `nobody: ${none} "${ticket}"; with Facilities: ${came}, door on ${L.doors.w[0]}`;
});
check('rooms', 'laundry: tearing the door off a running wash ends the wash on the floor; in front of staff it is a write-up', async () => {
  await quiet(); const L = R_().laundry, s = spot('laundry'); standAt(s, -3); T().step(3); await drain(R_().run(s, [0])); const going = R_().state.wash > 0; await emptyFloor(-3, async () => drain(L.tear('w', 0), 1500)); const ended = R_().state.wash === 0 && !R_().state.washed, said1 = $('toast').textContent;
  T().heat.muted = false; T().heat.reset(); const p = T().people.people.find(q => q.level === -3 && q.role !== 'peer'); let n = 'nobody';
  if (p) { const keep = p.g.position.clone(); p.g.position.set(s.x - 2.5, keep.y, s.z + 1.5); await drain(L.tear('d', 2), 1500); n = T().heat.n; p.g.position.copy(keep); } calm();
  return (going && ended && /wash|water|floor/i.test(said1) && (n === 'nobody' || n === 1)) || `wash was running ${going}, ended ${ended}, "${said1}", write-ups ${n}`;
});
check('rooms', 'ping-pong: at the table you pick up a paddle and keep the ball up on your own; your best is kept', async () => {
  await quiet(); const s = spot('pingpong'), hand = T().player.limbs.hand; standAt(s, -3); T().step(3); const v = s.verbNow(), n0 = hand.children.length, t = R_().run(s, [1, 1, 1, 1, 1, 1]); T().step(20); await sleep(0); const holding = hand.children.length > n0;
  const streak = await drain(t, 2500); await settleDown(40); const put = hand.children.length === n0; standAt(s, -3); const zero = await drain(R_().run(s, [0]), 2500);
  return (v === 'Pick up' && holding && streak === 6 && put && zero === 0 && JSON.parse(localStorage.getItem('nyudc')).keepup >= 6) || `Use "${v}", paddle in hand ${holding}, streak ${streak}, put down ${put}, all missed ${zero}`;
});
check('rooms', 'ping-pong: ask someone in the room for a game and you get one; elsewhere nobody is asked', async () => {
  await quiet(); const p = T().people.people.find(q => q.level === -3 && q.role === 'peer'), other = who('peer'); if (!p || !faceUp(p)) return 'nobody in the ping-pong room';
  const offered = T().people.options(p, { day: 'day', time: '', windows: 0, room: 'Entertainment room' }, new Set()).some(o => o.topic === 'pingpong'), elsewhere = T().people.options(other, { day: 'day', time: '', windows: 0, room: 'Hallway' }, new Set()).some(o => o.topic === 'pingpong');
  const t = T().talk(p, [0]); let game = false, title = ''; for (let f = 0; f < 900 && !game; f++) { T().step(1); if (shown('game')) { game = true; title = $('game-title').textContent; } if (f % 20 === 0) await sleep(0); }
  await drain(t, 1500); for (let i = 0; i < 60 && shown('game'); i++) await settleDown(40); await settleDown(60); T().step(3); const line = said();
  return (offered && !elsewhere && game && title.includes(p.name) && !document.body.classList.contains('busy') && !shown('game')) || `offered ${offered}, offered in a hallway ${elsewhere}, match started ${game} ("${title}"), busy ${document.body.classList.contains('busy')}`;
});

// ---- who is home: students in the dorm rooms, asleep at night, with something to say about you being in there
const residents = lvl => T().people.people.filter(p => p.resident && p.floor === lvl);
const night = () => withRandom(0.3, async () => { T().people.roll(2); T().step(3); }), daytime = () => withRandom(0.2, async () => { T().people.roll(14); T().step(3); });
const dormIn = p => { const I = T().interior, [ox, oz] = T().nyu.centre, y = I.Y(p.floor), far = ([a, b]) => Math.hypot(p.bed.x + a - p.g.position.x, p.bed.z + b - p.g.position.z); // the places to stand, nearest the sleeper's head first: by the pillow Use is Wake, at the foot of the bed it is Take, and which of the two was free used to depend on whose bed the shuffle picked
  for (const [a, b] of [[1.0, 0.9], [-1.0, 0.9], [1.0, -0.9], [-1.0, -0.9], [1.1, 0], [-1.1, 0]].sort((u, v) => far(u) - far(v))) { const x = p.bed.x + a, z = p.bed.z + b; if (I.solid(ox + x, y + 1, oz + z, y)) continue; T().player.go(ox + x, oz + z, y + 0.1); T().look(Math.atan2(a, b), -0.2); T().step(4); if (Math.hypot(T().player.pos.x - ox - x, T().player.pos.z - oz - z) < 0.4) return true; } return false; };
check('dorm', 'every dorm floor has students living on it, each with a bed in a dorm room', async () => {
  await quiet(); const I = T().interior, bad = [];
  for (let i = 3; i <= 7; i++) { const r = residents(i); if (r.length < 3) bad.push(`floor ${i + 1}: ${r.length}`); for (const p of r) { const room = I.roomAt({ x: p.bed.x + T().nyu.centre[0], y: I.Y(i), z: p.bed.z + T().nyu.centre[1] }); if (!/^Dorm room/.test(room) || !p.name || p.role !== 'peer') bad.push(`${p.name}: bed in "${room}"`); } }
  const beds = residents(3).concat(residents(4), residents(5), residents(6), residents(7)).map(p => p.bed); if (new Set(beds).size !== beds.length) bad.push('two students share a bed');
  return !bad.length || bad.join('; ');
});
check('dorm', 'at night they are in bed asleep, lying on their own mattress, and not in anything', async () => {
  await quiet(); await night(); const I = T().interior, [ox, oz] = T().nyu.centre, all = [3, 4, 5, 6, 7].flatMap(residents), asleep = all.filter(p => p.asleep), bad = [];
  for (const p of asleep) { const flat = Math.abs(p.fig.group.rotation.x + Math.PI / 2) < 0.05, on = Math.hypot(p.g.position.x - p.bed.x, p.g.position.z - p.bed.z) < 1.0, high = p.g.position.y - I.Y(p.floor); if (!flat || !on || high < 0.4 || high > 0.9 || p.level !== p.floor || !p.g.visible) bad.push(`${p.name}: flat ${flat}, on the bed ${on}, ${high.toFixed(2)} m up`); }
  return (asleep.length >= all.length * 0.6 && !bad.length) || `${asleep.length} of ${all.length} asleep; ${bad.slice(0, 4).join('; ')}`;
});
check('dorm', 'by day some are in their rooms, on their feet and not in a wall, and the rest are out and cannot be met', async () => {
  await quiet(); await daytime(); const I = T().interior, [ox, oz] = T().nyu.centre, all = [3, 4, 5, 6, 7].flatMap(residents), home = all.filter(p => !p.out && !p.asleep), out = all.filter(p => p.out), bad = [];
  for (const p of home) { const y = I.Y(p.floor); if (I.solid(p.g.position.x + ox, y + 1, p.g.position.z + oz, y) || Math.abs(p.fig.group.rotation.x) > 0.05 || !/^Dorm room/.test(I.roomAt({ x: p.g.position.x + ox, y, z: p.g.position.z + oz }))) bad.push(`${p.name} is not standing in their room`); }
  for (const p of out) if (p.g.visible || p.level === p.floor) bad.push(`${p.name} is out but still there`);
  await withRandom(0.9, async () => { T().people.roll(14); T().step(3); }); const mostOut = all.filter(p => p.out).length;
  return (home.length >= 5 && mostOut >= 5 && !bad.length) || `${home.length} home, ${mostOut} out on another roll; ${bad.slice(0, 4).join('; ')}`;
});
check('dorm', 'Use beside a sleeper is Wake: they get up, say so, and there are new things to talk about in their room', async () => {
  await quiet(); await night(); const p = residents(5).find(q => q.asleep); if (!p || !dormIn(p)) return 'no sleeper to stand beside'; await settle(3);
  const a = T().action(), label = $('t-use').textContent.trim(), alt = T().altAction(); if (!a) return 'nothing on Use';
  const t = a[1](); for (let i = 0; i < 300 && !$('opts').classList.contains('on'); i++) { T().step(10); await sleep(0); }
  const first = said(), labels = [...$('opts').children].map(b => b.textContent.replace(/^\d/, '').trim()), I = T().interior, [ox, oz] = T().nyu.centre, y = I.Y(5), up = !p.asleep && Math.abs(p.fig.group.rotation.x) < 0.05 && !I.solid(p.g.position.x + ox, y + 1, p.g.position.z + oz, y);
  [...$('opts').children].at(-1).click(); await drain(t, 1500);
  return (a[3] === 'Wake' && label === 'Wake' && !alt && inPool(p, 'woken', first) && up && labels.some(l => /room|sleep|roommate/i.test(l))) || `Use "${a[3]}", second button ${alt && alt[2]}, said "${first}", up ${up}, choices ${labels}`;
});
check('dorm', 'in their room by day they greet you as someone who is in their room', async () => {
  await quiet(); await daytime(); const p = residents(5).find(q => !q.out && !q.asleep) || [3, 4, 6, 7].flatMap(residents).find(q => !q.out && !q.asleep); if (!p || !faceUp(p)) return 'nobody home to walk up to';
  const heard = await drain(T().talk(p, [9]), 1500); return (Array.isArray(heard) && inPool(p, 'myRoom', heard[0])) || `heard ${JSON.stringify(heard).slice(0, 140)}`;
});
check('dorm', 'take the mattress from under a sleeper and they wake up with something to say, and remember it', async () => {
  await quiet(); await night(); const p = residents(6).find(q => q.asleep); if (!p || !dormIn(p)) return 'no sleeper to stand beside'; const P = T().player, [ox, oz] = T().nyu.centre;
  P.go(ox + p.bed.x + (P.pos.x - ox > p.bed.x ? 0.95 : -0.95), oz + p.bed.z, T().interior.Y(6) + 0.1); T().step(4); const person = T().people.near(P.pos, 6); if (person) { person.g.position.y += 0; }
  const m = p.bed.m, took = T().takeMattress(m); T().step(4); const line = said(), awake = !p.asleep, g = p.grudge; const sorry = T().people.options(p, { day: 'day', time: '', windows: 0 }, new Set()).find(o => o.topic === 'sorry')?.text;
  T().step(100); await sleep(0); if (T().dropHeld) T().dropHeld(); calm();
  return (took && awake && g >= 1 && inPool(p, 'mattressGone', line) && /mattress/i.test(sorry || '')) || `took ${took}, awake ${awake}, grudge ${g}, said "${line}", apology "${sorry}"`;
});
check('dorm', 'nobody asleep can be hit, bumped or napped beside', async () => {
  await quiet(); await night(); const p = residents(4).find(q => q.asleep); if (!p || !dormIn(p)) return 'no sleeper to stand beside'; await settle(3);
  const hit = T().hitAnything(), alt = T().altAction(), g = p.grudge; T().step(60); calm(); return (hit !== 'person' && !alt && !g && p.asleep) || `hit ${hit}, second button ${alt && alt[2]}, grudge ${g}, still asleep ${p.asleep}`;
});

// ---- a mattress put on a bed, and the paintings on the dorm walls
const carryOne = () => { const m = T().interior.mattresses.find(q => !q.slot && !q.held && !q.on && q.level === 8); return T().takeMattress(m) ? m : null; };
check('dorm', 'a mattress dropped by a bed lands square on it, the way the bed lies, and the bed gets higher each time', async () => {
  await quiet(); everyoneOut(); const I = T().interior, [ox, oz] = T().nyu.centre, P = T().player, b = I.beds.find(q => q.level === 6 && q.m), bad = [], put = [];
  const unstack = () => { while (b.stack && b.stack.length) { P.go(ox + b.x + 1.0, oz + b.z, I.Y(6) + 0.1); T().step(3); T().takeMattress(b.m); P.go(ox + 4.6, oz - 5.0, I.Y(6) + 0.1); T().step(3); T().dropHeld(); T().step(10); } }; unstack(); // start from a bed with one mattress, whatever an earlier run left
  for (let n = 1; n <= 3; n++) { P.go(ox + 0, oz + 9.6, I.Y(8) + 0.1); T().step(3); const m = carryOne(); if (!m) return 'nothing to carry'; P.go(ox + b.x + 1.0, oz + b.z + 0.3, I.Y(6) + 0.1); T().look(1.1, -0.1); T().step(4); await settle(3);
    const a = T().action(), label = $('t-use').textContent.trim(); if (n === 2) T().dropHeld(); else a[1](); T().step(20); await sleep(0); const pos = new (T().THREE.Vector3)(); m.mesh.getWorldPosition(pos); put.push(m);
    const off = Math.hypot(pos.x - ox - b.x, pos.z - oz - b.z), up = pos.y - (b.y + n * 0.2), turned = Math.abs(Math.atan2(Math.sin(m.mesh.rotation.y - b.ry), Math.cos(m.mesh.rotation.y - b.ry)));
    if (label !== 'Stack' || off > 0.02 || Math.abs(up) > 0.02 || turned > 0.02 || m.held) bad.push(`#${n}: button "${label}", ${off.toFixed(2)} m off centre, ${up.toFixed(2)} m off height, turned ${turned.toFixed(2)}`); }
  const top = T().interior.mattresses.filter(q => q.on === b).length; P.go(ox + b.x + 1.0, oz + b.z, I.Y(6) + 0.1); T().step(4); T().takeMattress(b.m); const took = put.findIndex(m => m.held); P.go(ox + 4.6, oz - 5.0, I.Y(6) + 0.1); T().step(3); T().dropHeld(); T().step(10); unstack();
  return (!bad.length && top === 3 && took === 2) || `${bad.join('; ')}; stacked ${top}; taking from the bed took #${took + 1} (want the top one, #3)`;
});
check('dorm', 'away from any bed a dropped mattress still lands where you stand, facing the way you face', async () => {
  await quiet(); everyoneOut(); const I = T().interior, [ox, oz] = T().nyu.centre, P = T().player; P.go(ox + 0, oz + 9.6, I.Y(8) + 0.1); T().step(3); const m = carryOne(); if (!m) return 'nothing to carry';
  for (const q of T().people.people) if (q.level === 5 && Math.hypot(q.g.position.x - 4.6, q.g.position.z + 5.0) < 3) q.g.position.z += 7; // your roommate's walk ends on this very spot: beside them Use is Talk, and this check is about the floor, not about them
  P.go(ox + 4.6, oz - 5.0, I.Y(5) + 0.1); T().look(0.7, -0.1); T().step(4); P.state.yaw = 0.7; await settle(3); const label = $('t-use').textContent.trim(); T().dropHeld(); T().step(10); const pos = new (T().THREE.Vector3)(); m.mesh.getWorldPosition(pos);
  return (label === 'Drop' && !m.held && !m.on && Math.hypot(pos.x - P.pos.x, pos.z - P.pos.z) < 1.6 && Math.abs(m.mesh.rotation.y - 0.7) < 0.05) || `button "${label}", held ${m.held}, on a bed ${!!m.on}, turned ${m.mesh.rotation.y.toFixed(2)}`;
});
check('dorm', 'the pictures on the dorm walls are real paintings, hung clear of the panel, and tell you what they are', async () => {
  await quiet(); everyoneOut(); const A = R_().art, I = T().interior, [ox, oz] = T().nyu.centre; if (!A || !A.length) return 'no paintings';
  for (let i = 0; i < 60 && A.some(a => !a.mesh.material.map || !a.mesh.material.map.image); i++) await sleep(100);
  const bad = A.filter(a => !a.mesh.material.map?.image?.width || Math.abs(a.mesh.position.x - a.panelX) < 0.012 || !a.work.title || !a.work.artist || !a.work.where).map(a => `${a.work.title} on L${a.level}`);
  const a = A.find(q => q.level === 5), P = T().player; P.go(ox + a.x - 1.5, oz + a.z, I.Y(5) + 0.1); T().look(-Math.PI / 2, 0); T().step(5); R_().update(0.1); const label = $('toast').textContent;
  return (new Set(A.map(q => q.work.title)).size >= 5 && !bad.length && label.includes(a.work.title) && label.includes(a.work.artist)) || `${new Set(A.map(q => q.work.title)).size} different works; bad: ${bad.slice(0, 4)}; label "${label}"`;
});

// ---- campus life: the phone, jobs, the wanted level, wheels, earbuds, reputation, the school day, pranks
const Lf = () => T().life, life0 = async () => { await quiet(); if (T().player.state.ride) T().street.dismount(T().player); everyoneOut(); Lf().reset(); Lf().auto = true; T().heat.muted = false; T().heat.reset(); street(); T().step(3); };
check('life', 'the phone opens from its button and its key, holds you while it is open, and has its five pages', async () => {
  await life0(); $('t-phone').click(); await sleep(30); const open = $('phone').open, busy = document.body.classList.contains('busy'), tabs = [...$('phone').querySelectorAll('[data-page]')].map(b => b.dataset.page);
  for (const b of $('phone').querySelectorAll('[data-page]')) { b.click(); await sleep(0); if (!$('phone-body').textContent.trim()) return `the ${b.dataset.page} page is empty`; }
  $('phone').close(); await sleep(30); T().step(2); const freed = !document.body.classList.contains('busy'); document.body.classList.remove('touch'); key('keydown', 'KeyX'); await sleep(30); const byKey = $('phone').open; $('phone').close(); await sleep(30); T().step(2);
  return (open && busy && freed && byKey && ['messages', 'jobs', 'day', 'people', 'apps'].every(t => tabs.includes(t))) || `open ${open}, held ${busy}, freed ${freed}, key ${byKey}, pages ${tabs}`;
});
check('life', 'what you do gets you messages, and a new one puts a dot on the phone', async () => {
  await life0(); const n = Lf().messages.length; Lf().emit('escorted'); const got = Lf().messages.length - n, dot = $('t-phone').classList.contains('unread'); $('t-phone').click(); await sleep(30); const seen = $('phone-body').textContent.includes(Lf().messages.at(-1).text), cleared = !$('t-phone').classList.contains('unread'); $('phone').close(); await sleep(30); T().step(2);
  return (got === 1 && dot && seen && cleared) || `messages +${got}, dot ${dot}, shown ${seen}, cleared ${cleared}`;
});
check('life', 'a job: offered, accepted, shown as an objective, done by doing it, and paid in reputation', async () => {
  await life0(); const J = Lf().jobs; J.offer('roommate'); const offered = J.pending.some(j => j.id === 'roommate'); J.accept('roommate'); await settle(3); const goal = shown('goal') && $('goal').textContent, r0 = Lf().rep.get('staff');
  J.offer('print'); J.accept('print'); const one = J.active.id === 'roommate';
  Lf().emit('talk', person('ninth')); const step2 = J.active && J.active.step === 1; Lf().emit('talk', T().people.people.find(p => p.role === 'rla')); await settle(3);
  return (offered && goal && /roommate/i.test(goal) && one && step2 && !J.active && Lf().rep.get('staff') > r0 && !shown('goal')) || `offered ${offered}, objective "${goal}", one at a time ${one}, second step ${step2}, finished ${!J.active}, staff rep ${r0} → ${Lf().rep.get('staff')}`;
});
check('life', 'the pizza job: a hot pizza carried to a student in their room is taken off your hands', async () => {
  await life0(); const J = Lf().jobs; J.offer('pizza'); J.accept('pizza'); const who_ = J.active.who, n0 = T().vend.holding; T().vend.give({ name: 'pepperoni pizza', col: '#c8102e', shape: 'slice', fx: 'pizza' }); Lf().emit('pizza'); T().step(2);
  const there = who_ && !who_.out && !who_.asleep && who_.level === who_.floor; if (!faceUp(who_)) return 'cannot reach them'; T().step(5); await settle(3);
  return (there && !J.active && T().vend.holding === n0 && Lf().rep.get('peer') > 0) || `they are home ${there}, job done ${!J.active}, pizza still in hand ${T().vend.holding - n0}, student rep ${Lf().rep.get('peer')}`;
});
check('life', 'two stars: an RLA who sees you comes for you unasked; out of sight for 40 s, a star goes', async () => {
  await life0(); const a = rla(), c0 = T().confronts(); T().heat.add(2); T().player.go(...clearSpotFar(a, 6)); T().step(3); Lf().update(0.5); T().step(3); const came = T().confronts() - c0, chip = $('stat-heat').textContent;
  for (let i = 0; i < 300 && !$('opts').classList.contains('on'); i++) { T().step(10); await sleep(0); } if ($('opts').children.length) $('opts').children[0].click(); await settleDown(300);
  T().heat.reset(); T().heat.add(1); street(); T().step(3); Lf().update(41); const cooled = T().heat.n === 0;
  return (came === 1 && chip === '★★☆' && cooled) || `came for you ${came}, chip "${chip}", cooled off ${cooled}`;
});
check('life', 'a scooter on L Street: you stand on it, it is quicker than a bike, and you can step off', async () => {
  await life0(); const P = T().player, sc = T().street.bikes.find(b => b.kind === 'scooter'); if (!sc) return 'no scooter'; { const [fx, fz] = T().nyu.front; sc.g.position.set(fx - 5.2, 0, fz + 1.7); sc.v = 0; sc.free = false; } /* back where it is parked, wherever an earlier run left it */ P.go(sc.g.position.x + 0.9, sc.g.position.z, 0.1); T().step(3); const a = T().action(); if (!a) return 'nothing on Use'; a[1](); T().step(3);
  const riding = P.state.ride === sc; T().look(Math.PI / 2, -0.1); /* west along the pavement: east is the bike rack */ key('keydown', 'KeyW'); key('keydown', 'ShiftLeft'); let top = 0; for (let f = 0; f < 240; f++) { T().step(1); top = Math.max(top, P.state.speed); } key('keyup', 'KeyW'); key('keyup', 'ShiftLeft');
  if (P.state.ride) T().action()[1](); T().step(5); return (a[3] === 'Ride' && /scooter/i.test(a[0]) && riding && top > 10.6 && !P.state.ride) // (at that speed it may already have thrown you off into something)
    || `Use "${a[0]}", riding ${riding}, top speed ${top.toFixed(1)}, off ${!P.state.ride}`;
});
check('life', 'the Metro: from the sign on L Street to a square and home again from the phone, never into a building', async () => {
  await life0(); const P = T().player, m = Lf().metro, { inside } = await import('/src/geom.js'); P.go(m.sign.x + 1.0, m.sign.z + 0.6, 0.1); T().step(3); const a = T().action(), bad = [];
  for (let k = 0; k < m.stops.length; k++) { await drain(m.go(k), 1500); T().step(5); const s = m.stops[k]; if (Math.hypot(P.pos.x - s.x, P.pos.z - s.z) > 3 || T().buildings.records.some(b => inside(b.rings, P.pos.x, P.pos.z)) || document.body.classList.contains('busy')) bad.push(s.name); }
  await drain(m.home(), 1500); T().step(5); const [fx, fz] = T().nyu.front, back = Math.hypot(P.pos.x - fx, P.pos.z - fz) < 12;
  return (a && a[3] === 'Metro' && m.stops.length >= 4 && !bad.length && back) || `Use "${a && a[3]}", ${m.stops.length} stops, bad ${bad}, home ${back}`;
});
check('life', 'earbuds: three stations, one at a time, and off is off', async () => {
  await life0(); const got = []; for (const k of ['lofi', 'gogo', 'strings', null]) { Lf().music(k); T().step(3); got.push(T().audio.musicKind); }
  return (got.join() === 'lofi,gogo,strings,') || `stations: ${got}`;
});
check('life', 'reputation: a hit costs you with that group, a fist bump earns it; liked, they greet you warmly; disliked, students leave you hanging', async () => {
  await life0(); const R = Lf().rep, p = who('peer'), prof = person('volpe'); Lf().emit('hit', prof); const hitProf = R.get('prof'); Lf().emit('greet', p, 'bump'); const bumped = R.get('peer');
  R.set('peer', 3); const warm = T().people.greeting(p, { day: 'day', time: '', windows: 0, rep: R.get('peer') }); R.set('peer', -3); const g = T().people.greet(p, { rep: R.get('peer') }); R.set('peer', 0);
  return (hitProf === -1 && bumped > 0 && inPool(p, 'warm', warm) && g.kind === 'left') || `prof after a hit ${hitProf}, students after a bump ${bumped}, warm greeting "${warm}", disliked bump ${g.kind}`;
});
check('life', 'a school day: the bell before class, on time counts, a miss costs a grade and an email, and a report card at ten', async () => {
  await life0(); const D = Lf().day, g0 = T().gpa().n, m0 = Lf().messages.length; D.advance(8.0, 8.6); const bell = /Global Works/.test($('toast').textContent), goal = Lf().jobs.active && Lf().jobs.active.id === 'late';
  Lf().emit('class', { id: 'cheng', grade: 4 }); const on = D.today.cheng === 'attended'; D.advance(8.6, 12.2); const missed = D.today.rubin === 'missed', email = Lf().messages.length > m0 && Lf().messages.some(m => /Rubin/.test(m.from)), cost = T().gpa().n > g0 || T().gpa().n === 12;
  D.advance(21.5, 22.1); const card = $('report').classList.contains('on') && $('report').textContent; D.advance(23.5, 0.5); const fresh_ = !D.today.cheng;
  return (bell && goal && on && missed && email && cost && card && /1 of 4|1 \/ 4/.test(card) && fresh_) || `bell ${bell}, job ${goal}, attended ${on}, missed ${missed}, email ${email}, grade ${cost}, card "${card}", new day ${fresh_}`;
});
check('life', 'a water balloon: filled at a basin, thrown from the second button, and it lands on them', async () => {
  await life0(); const s = spot('basin-b3m'), p = T().people.people.find(q => q.level === -3 && q.role === 'peer'); standAt(s, -3); await drain(R_().run(s)); const filled = Lf().balloons === 1; if (!p) return 'nobody to throw at';
  const [x, y, z] = whereIs(p), P = T().player; let stood = false; for (const [a, b] of [[4, 0], [-4, 0], [0, 4], [0, -4], [3, 3], [-3, 3]]) { if (T().interior.solid(x + a, y + 1, z + b, y)) continue; P.go(x + a, z + b, y + 0.1); T().look(Math.atan2(a, b), -0.05); T().step(4); if (Math.hypot(P.pos.x - x - a, P.pos.z - z - b) < 0.5) { stood = true; break; } } if (!stood) return 'nowhere to throw from';
  await settle(3); const alt = T().altAction(), label = $('t-alt').textContent.trim(); if (!alt) return 'no throw offered'; await drain(alt[1](), 800); T().step(5);
  return (filled && label === 'Throw' && Lf().balloons === 0 && p.flinch > 0 && $('sub-who').textContent === p.name) || `filled ${filled}, button "${label}", balloons left ${Lf().balloons}, they flinched ${p.flinch > 0}, who spoke "${$('sub-who').textContent}"`;
});
check('life', 'swap the room signs on a dorm floor and the next student you talk to there has noticed; a note in the lobby is read', async () => {
  await life0(); await daytime(); const s = spot('signs'), n = spot('note'); if (!s || !n) return 'no prank spots'; standAt(s, 5); T().step(3); await drain(R_().run(s)); const p = residents(5).find(q => !q.out && !q.asleep); if (!p || !faceUp(p)) return 'no student home on 6';
  const heard = await drain(T().talk(p, [9]), 1500); standAt(n, 5); T().step(3); const t0 = $('toast').textContent; await drain(R_().run(n, [0])); const noted = $('toast').textContent !== t0;
  return (Array.isArray(heard) && inPool(p, 'swapped', heard[0]) && noted) || `they said "${Array.isArray(heard) ? heard[0] : heard}", note ${noted}`;
});

// ---- the front doors and the card; glass that breaks like glass
check('glass', 'tap your card: you walk to the reader and hold it up, the doors slide open, and they shut again behind you', async () => {
  await fresh(); mend(); const P = T().player, [fx, fz] = T().nyu.front, doors = T().panes.filter(g => g.door && !g.inner); P.go(fx + 0.3, fz + 1.2, 0.1); T().look(NORTH, -0.1); await settle(3);
  const label = $('t-use').textContent.trim(), t = T().action()[1](); let reached = 0, blocked = false; for (let f = 0; f < 60; f++) { T().step(1); reached = Math.max(reached, P.state.reach); if (f === 10) blocked = !doors[0].broken; if (f % 10 === 0) await sleep(0); }
  await drain(t); await settleDown(80); const open = T().doorK() === 1 && doors.every(g => g.broken && g.mesh.visible), apart = Math.abs(doors[0].mesh.position.x - doors[1].mesh.position.x) > 2.2;
  P.go(fx, fz + 0.9, 0.1); walk(NORTH, 50); const inside = T().interior.isInside(P.pos) && P.pos.z < fz - 0.5; /* (a step to the left first: the reader is on the wall beside the doors, as they are) */ P.go(fx, fz - 9, 0.1); await settleDown(260); const shut = T().doorK() === 0 && doors.every(g => !g.broken);
  P.go(fx, fz - 2.2, 0.1); T().look(SOUTH, -0.1); await settleDown(100); const sensor = T().doorK() === 1; mend();
  return (label === 'Swipe' && reached > 0.95 && blocked && open && apart && inside && shut && sensor) || `button "${label}", arm out ${reached.toFixed(2)}, shut while reaching ${blocked}, open ${open}, slid apart ${apart}, walked in ${inside}, shut behind you ${shut}, opened from inside ${sensor}`;
});
check('glass', 'a broken pane crazes white in place, then falls as small pieces that end up lying on the floor', async () => {
  await fresh(); mend(); const P = T().player, g = T().panes.find(p => p.level === 0 && !p.door && !p.high); P.go((g.x0 + g.x1) / 2, g.z + 1.0, 0.1); T().look(NORTH, -0.1); T().step(3);
  const r = T().hitAnything(); T().step(2); const crazed = T().glass.crazing === 1 && g.mesh.visible && g.broken; T().step(10); const fallen = T().glass.crazing === 0 && !g.mesh.visible; await settleDown(160);
  const L = T().glass.last; if (!L) return 'no pieces'; let high = 0; for (const s of L.shards) if (s.c.y > 0.3) high++; mend();
  return (r === 'glass' && crazed && fallen && L.shards.length >= 120 && high === 0 && L.shards.filter(s => s.bounced).length > 20) || `result ${r}, crazed first ${crazed}, then fell ${fallen}, pieces ${L.shards.length}, still in the air ${high}, bounced ${L.shards.filter(s => s.bounced).length}`;
});

// ---- the small things
check('small', 'on a phone the Controls tab explains the thumbs, not the keyboard', async () => {
  await fresh(); $('gear').click(); [...$('menu').querySelectorAll('.tabs button')].find(b => b.dataset.tab === 'controls').click(); await sleep(30);
  const text = $('menu').querySelector('[data-panel="controls"]').innerText, keys = shown('m-keys'); $('menu').close(); T().step(2);
  return (!keys && !/click a key/i.test(text) && /thumb/i.test(text)) || `key list showing ${keys}; text: "${text.replace(/\s+/g, ' ').slice(0, 120)}"`;
});
check('small', 'a double jump off the canopy is just a jump, not a scored Drop', async () => {
  await fresh(); mend(); const P = T().player, [fx, fz] = T().nyu.front, when = [];
  for (const boost of [1, 1.2]) for (const second of [10, 12, 14, 16]) for (const run of [false, true]) { P.state.jumpBoost = boost; P.go(fx, fz + 0.7, 3.2); T().look(SOUTH, -0.1); T().step(5); let dropped = false;
    key('keydown', 'KeyW'); if (run) key('keydown', 'ShiftLeft'); hop({ second, frames: 90, each: () => { if (T().drop()) dropped = true; } }); key('keyup', 'KeyW'); key('keyup', 'ShiftLeft'); await settleDown(150); T().endDrop(); street(); T().step(3); if (dropped) when.push(`${boost > 1 ? 'energy drink, ' : ''}${run ? 'running' : 'walking'}, second jump at frame ${second}`); }
  P.state.jumpBoost = 1;
  return (!when.length && !document.body.classList.contains('busy')) || `Drop started: ${when.join('; ')}`;
});
check('small', 'a jump out of a 2nd-floor window is still a Drop', async () => {
  await fresh(); mend(); const P = T().player, g = T().panes.find(p => p.level === 1), x = (g.x0 + g.x1) / 2; T().glass.smash(g); P.go(x, g.z - 1.2, T().interior.Y(1) + 0.1); T().step(3); let dropped = false;
  walk(SOUTH, 60, f => { if (f === 2) P.jump(); if (T().drop()) { dropped = true; return false; } }); P.jumpEnd(); T().endDrop(); mend(); street(); T().step(5);
  return dropped || 'no Drop';
});
check('small', 'a passer-by who was hit does not come running back through you', async () => {
  await fresh(); calm(); const P = T().player, w = T().street.walkers[1], g = w.fig.group, keep = [g.position.clone(), w.x0, w.x1, w.dir]; street(); T().step(3);
  g.position.set(P.pos.x + 0.9, 0, P.pos.z - 0.5); w.x1 = P.pos.x + 4; w.x0 = P.pos.x - 60; T().look(-Math.PI / 2 + 0.4, -0.1); T().step(3);
  const r = T().hitAnything(); let closest = 9, left = false; for (let f = 0; f < 400; f++) { T().step(1); const d = Math.hypot(g.position.x - P.pos.x, g.position.z - P.pos.z); if (d > 2.5) left = true; if (left) closest = Math.min(closest, d); if (f % 40 === 0) await sleep(0); }
  g.position.copy(keep[0]); w.x0 = keep[1]; w.x1 = keep[2]; w.dir = keep[3]; w.hurry = 0;
  return (r === 'passer' && left && closest > 1.2) || `result ${r}, got away ${left}, then came back to within ${closest.toFixed(2)} m`;
});
check('small', 'you apologise for running to someone you ran from, and for hitting to someone you hit', async () => {
  await hot(); const a = rla(); faceUp(a); T().player.go(...clearSpotFar(a)); T().step(3); const t = T().confront(a, 'hit'); T().step(8); street(); await drain(t); T().heat.reset();
  const ran = T().people.options(a, { day: 'day', time: '', windows: 0 }, new Set()).find(o => o.topic === 'sorry')?.text; calm();
  const p = who('peer'); T().people.hit(p, {}, null); const hit = T().people.options(p, { day: 'day', time: '', windows: 0 }, new Set()).find(o => o.topic === 'sorry')?.text; calm();
  return (ran && !/hit/i.test(ran) && /ran|run/i.test(ran) && hit && /hit/i.test(hit)) || `to someone you ran from: "${ran}"; to someone you hit: "${hit}"`;
});
check('small', 'the subtitle sits just above the choices from the first line of every conversation', async () => {
  await fresh(); calm(); document.body.style.setProperty('--rows', 1); // as a one-choice conversation would leave it
  const { t } = await openTalk(), sub = rect('sub'), top = Math.min(...[...$('opts').children].map(b => b.getBoundingClientRect().top)), first = getComputedStyle(document.body).getPropertyValue('--rows').trim();
  [...$('opts').children].at(-1).click(); await drain(t);
  document.body.style.setProperty('--rows', 1); const o = T().order(); T().step(20); const atStart = getComputedStyle(document.body).getPropertyValue('--rows').trim();
  for (let i = 0; i < 300 && !$('opts').classList.contains('on'); i++) { T().step(10); await sleep(0); } [...$('opts').children].at(-1).click(); await drain(o);
  return (sub.bottom <= top + 1 && atStart !== '1') || `subtitle bottom ${Math.round(sub.bottom)} vs first row ${Math.round(top)} (rows ${first}); rows when the clerk starts talking: ${atStart}`;
});
check('small', 'nobody stands inside anybody else, on any floor, for a minute', async () => {
  await fresh(); calm(); const I = T().interior, [ox, oz] = T().nyu.centre, bad = new Map();
  for (const i of [3, 5, 0, 1, 2, -1, -2, -3]) { const here = T().people.people.filter(p => p.level === i); if (here.length < 2) continue; const s = clearSpot(i) || [ox, oz, I.Y(i)]; T().player.go(s[0], s[1], s[2] + 0.1);
    for (let f = 0; f < 1800; f++) { T().step(1); if (f % 3 === 0) for (let a = 0; a < here.length; a++) for (let b = a + 1; b < here.length; b++) { const d = Math.hypot(here[a].g.position.x - here[b].g.position.x, here[a].g.position.z - here[b].g.position.z); if (d < 0.5) bad.set(`${here[a].name} and ${here[b].name} on L${i}`, Math.min(bad.get(`${here[a].name} and ${here[b].name} on L${i}`) ?? 9, d)); } if (f % 200 === 0) await sleep(0); }
    for (const p of here) if (!p.asleep && !p.out && I.solid(p.g.position.x + ox, I.Y(i) + 1, p.g.position.z + oz, I.Y(i))) bad.set(`${p.name} ended in a wall on L${i}`, 0); } // (someone asleep is on a bed, which is solid, and is meant to be)
  return !bad.size || [...bad].map(([k, d]) => `${k} (${d.toFixed(2)} m)`).join('; ');
});
check('small', 'a mattress on your head does not go through the wall above a broken window', async () => {
  await fresh(); mend(); const P = T().player, st = P.state, g = T().panes.find(p => p.level === 5), x = (g.x0 + g.x1) / 2; T().glass.smash(g); let worst = 0, crossed = false;
  P.go(x, g.z - 2.2, T().interior.Y(5) + 0.1); T().step(3); st.carry = true;
  walk(SOUTH, 60, f => { if (f === 3) P.jump(); if (f === 12) { P.jumpEnd(); P.jump(); } const dz = Math.abs(P.pos.z - g.z); if (dz < 0.3) { crossed = true; worst = Math.max(worst, P.pos.y + 2.25 - g.y1); } if (P.pos.z > g.z + 0.6) return false; }, true);
  P.jumpEnd(); st.carry = false; T().endDrop(); mend(); street(); T().step(5);
  return (crossed && worst <= 0.03) || `crossed ${crossed}; the mattress was ${worst.toFixed(2)} m above the top of the opening`;
});
check('small', 'the sweep again with an energy drink and with a mattress, on a coarser grid', async () => {
  await fresh(); calm(); mend(); const I = T().interior, [ox, oz] = T().nyu.centre, st = T().player.state, bad = []; let tried = 0, n = 0;
  for (const [what, set, unset] of [['energy drink', () => { st.jumpBoost = 1.2; st.boost = 1.35; }, () => { st.jumpBoost = 1; st.boost = 1; }], ['mattress', () => { st.carry = true; st.slow = 0.8; }, () => { st.carry = false; st.slow = 1; }]])
    for (let i = -3; i <= 8; i++) { const y = I.Y(i);
      for (let x = -7; x <= 7; x += 2) for (let z = -14; z <= 14; z += 2) {
        if ([[0, 0], [0.4, 0], [-0.4, 0], [0, 0.4], [0, -0.4]].some(([a, b]) => I.solid(ox + x + a, y + 1, oz + z + b, y)) || Math.abs(I.groundAt(ox + x, oz + z, y + 0.2) - y) > 0.01) continue;
        n++; set(); const r = sweepFrom(ox + x, oz + z, y, n * 2.4, 'third', true, i, true, what === 'mattress' ? 2.25 : 1.8); unset(); if (!r) continue; tried++;
        if (r.length) bad.push(`${what} L${i} (${x},${z}): ${r.join(', ')}`); if (n % 40 === 0) await sleep(0); } }
  street(); T().step(5); return (tried > 200 && !bad.length) || `${tried} spots, ${bad.length} bad: ${bad.slice(0, 4).join(' | ')}`;
});

// ---- the sweep: a running double jump from every standable spot on every floor and along the street fronts.
// Each frame: the head is under whatever is overhead, the floor number has not changed, no part of the body is in
// anything solid, and neither is the camera.
export const sweepFrom = (x, z, y, yaw, mode, indoors, i, jump = true, tall = HEAD) => {
  const I = T().interior, W = T().world, P = T().player, cam = T().camera, bad = new Set(), trail = [], [ox, oz] = T().nyu.centre;
  P.go(x, z, y + 0.1); P.state.mode = mode; T().look(yaw, -0.12); T().step(4);
  if (Math.hypot(P.pos.x - x, P.pos.z - z) > 0.4 || [0.3, 1.0, 1.72].some(h => W.solid(P.pos.x, P.pos.y + h, P.pos.z))) return null; // could not stand there after all (inside a counter, say: only a teleport gets you there)
  key('keydown', 'KeyW'); key('keydown', 'ShiftLeft');
  const each = f => {
    const p = P.pos, st = P.state; if (f % 4 === 0) trail.push(`${(p.x - ox).toFixed(1)},${(p.z - oz).toFixed(1)},y${(p.y - y).toFixed(1)}`);
    const why = () => ` [path ${trail.join(' > ')}; camYaw ${(st.camYaw % 6.283).toFixed(2)} yaw-asked ${(yaw % 6.283).toFixed(2)} mode ${st.mode} active ${st.active} vel (${P.vel.x.toFixed(1)},${P.vel.z.toFixed(1)})] [f${f} at (${(p.x - ox).toFixed(2)},${(p.z - oz).toFixed(2)}) feet ${(p.y - y).toFixed(2)} vy ${st.vy.toFixed(1)} ${st.ground ? 'ground' : 'air'} ceiling ${(W.ceilingAt(p.x, p.z, p.y) - y).toFixed(2)} floor ${(W.groundAt(p.x, p.z, p.y) - y).toFixed(2)} boost ${st.jumpBoost} slow ${st.slow} carry ${st.carry} drop ${!!T().drop()} lying ${st.lying} busy ${document.body.classList.contains('busy')}]`;
    if (P.state.dive || P.state.flat) return;
    if (p.y + tall > Math.max(W.ceilingAt(p.x, p.z, p.y), W.groundAt(p.x, p.z, p.y) + tall) + 0.03) { if (![...bad].some(b => b.startsWith('head'))) bad.add('head through what is overhead' + why()); } // standing height is always allowed: you may walk where the stair above is at head height, you may not jump there
    if (indoors && I.isInside(p) && I.levelOf(p.y + 0.3) !== i && !T().drop() && Math.hypot(p.x - ox + 6.8, p.z - oz - 8.3) > 2.8) bad.add('changed floor'); // (the spiral stair is the one place floors change on foot)
    for (const h of [0.3, 1.0, 1.72]) if (W.solid(p.x, p.y + h, p.z) && ![...bad].some(b => b.startsWith(`body in something solid at +${h}`))) bad.add(`body in something solid at +${h}` + why());
    if (f > 2 && W.solid(cam.position.x, cam.position.y, cam.position.z)) bad.add(`camera in something solid (${mode}, boom ${P.state.boom.toFixed(1)}, ${P.state.ground ? 'on the ground' : 'in the air'}, cam ${Math.hypot(cam.position.x - p.x, cam.position.z - p.z).toFixed(1)} m away, ${(cam.position.y - p.y).toFixed(1)} up, pivot solid ${W.solid(p.x, cam.position.y, p.z)})`);
  };
  if (jump) hop({ second: 9, frames: 64, each }); else for (let f = 0; f < 64; f++) { T().step(1); each(f); } // without the jump: what was already so before anyone could jump
  key('keyup', 'KeyW'); key('keyup', 'ShiftLeft'); T().endDrop(); P.state.mode = 'auto';
  return [...bad];
};
check('sweep', 'a running double jump from every spot on every floor clips nothing', async () => {
  await fresh(); calm(); mend(); const I = T().interior, [ox, oz] = T().nyu.centre, bad = []; let tried = 0, n = 0;
  for (let i = -3; i <= 8; i++) { const y = I.Y(i);
    for (let x = -7.5; x <= 7.5; x += 1) for (let z = -15; z <= 15; z += 1) {
      if ([[0, 0], [0.4, 0], [-0.4, 0], [0, 0.4], [0, -0.4]].some(([a, b]) => I.solid(ox + x + a, y + 1, oz + z + b, y)) || Math.abs(I.groundAt(ox + x, oz + z, y + 0.2) - y) > 0.01) continue;
      n++; const r = sweepFrom(ox + x, oz + z, y, n * 2.4, n % 5 === 0 ? 'first' : 'third', true, i); if (!r) continue; tried++;
      if (r.length) bad.push(`L${i} (${x},${z}) heading ${(n * 2.4 % 6.28).toFixed(1)}: ${r.join(', ')}`);
      if (n % 40 === 0) await sleep(0);
    } }
  street(); T().step(5); return (tried > 300 && !bad.length) || `${tried} spots, ${bad.length} bad: ${bad.slice(0, 6).join(' | ')}`;
});
check('sweep', 'the same along the street fronts, under the canopy and the balcony, and at Domino\'s', async () => {
  await fresh(); calm(); mend(); const [fx, fz] = T().nyu.front, s = T().shop, bad = []; let tried = 0, n = 0;
  const spots = []; for (let x = -12; x <= 12; x += 0.8) for (const dz of [0.6, 1.2, 2.2]) spots.push([fx + x, fz + dz]);
  for (let x = s.x0 - 2; x <= s.x1 + 2; x += 0.8) for (const dz of [-0.9, -1.6]) spots.push([x, s.zf + dz]);
  for (let x = s.x0 + 0.6; x <= s.x1 - 0.6; x += 0.9) for (let z = s.zf + 0.9; z <= s.z1 - 0.6; z += 0.9) spots.push([x, z]);
  for (const [x, z] of spots) for (const yaw of [NORTH, SOUTH, 1.3]) { n++; const r = sweepFrom(x, z, 0, yaw, n % 4 === 0 ? 'first' : 'third', false, 0); if (!r) continue; tried++; if (r.length) bad.push(`(${(x - fx).toFixed(1)},${(z - fz).toFixed(1)}) yaw ${yaw.toFixed(1)}: ${r.join(', ')}`); if (n % 40 === 0) await sleep(0); }
  street(); T().step(5); return (tried > 150 && !bad.length) || `${tried} spots, ${bad.length} bad: ${bad.slice(0, 6).join(' | ')}`;
});

// ---- keyboard and mouse: everything the buttons do has a key, and the desktop looks the way it did
const desk = async () => { await fresh(); calm(); mend(); document.body.classList.remove('touch'); await settle(); };
check('keys', 'desktop layout: no touch buttons, the prompt chip with its key, the chat pill at the bottom left', async () => {
  await desk(); const s = T().shop; T().player.go(s.till[0], s.till[1] - 0.9, 0.6); await settle();
  const buttons = [...document.querySelectorAll('.tbtn')].filter(b => getComputedStyle(b).display !== 'none').map(b => b.id), prompt = shown('prompt') && $('prompt-key').textContent === 'E' && $('prompt-text').textContent === 'Order at the counter', pill = shown('chat-open') || shown('chat-go'), r = rect(shown('chat-open') ? 'chat-open' : 'chat-go');
  return (!buttons.length && prompt && pill && r.bottom > innerHeight * 0.8 && r.left < 60) || `touch buttons showing: ${buttons}; prompt ok ${prompt}; chat pill ${pill} at ${Math.round(r.left)},${Math.round(r.bottom)} of ${innerHeight}`;
});
check('keys', 'Space twice is a double jump; let go early and it is a hop', async () => {
  await desk(); const P = T().player; key('keydown', 'Space'); T().step(12); key('keyup', 'Space'); key('keydown', 'Space'); T().step(2); const two = P.state.jumps, up = P.state.vy > 0; key('keyup', 'Space'); T().step(80);
  key('keydown', 'Space'); T().step(2); key('keyup', 'Space'); let top = 0; for (let f = 0; f < 40; f++) { T().step(1); top = Math.max(top, P.pos.y); }
  return (two === 1 && up && top < 0.45 && top > 0.1) || `air jumps ${two}, rising ${up}, tap reached ${top.toFixed(2)} m`;
});
check('keys', 'a rebound jump key jumps, and Reset puts Space back', async () => {
  await desk(); const P = T().player; $('gear').click(); [...$('menu').querySelectorAll('.tabs button')].find(b => b.dataset.tab === 'controls').click();
  $('m-keys').querySelector('button[data-act="jump"]').click(); key('keydown', 'KeyJ'); $('menu').close(); await sleep(30); T().step(3);
  key('keydown', 'KeyJ'); T().step(3); const j = !P.state.ground; key('keyup', 'KeyJ'); T().step(60); key('keydown', 'Space'); T().step(3); const old = !P.state.ground; key('keyup', 'Space'); T().step(60);
  $('gear').click(); $('m-keys-reset').click(); $('menu').close(); await sleep(30); T().step(3); key('keydown', 'Space'); T().step(3); const back = !P.state.ground; key('keyup', 'Space'); T().step(60);
  return (j && !old && back) || `J jumps ${j}, Space still jumps while rebound ${old}, Space after reset ${back}`;
});
check('keys', 'F hits whoever is in front, E talks to them, Escape leaves', async () => {
  await desk(); const p = who('peer'); faceUp(p); key('keydown', 'KeyF'); key('keyup', 'KeyF'); T().step(3); const hit = p.grudge === 1; T().step(100); await sleep(0);
  key('keydown', 'KeyE'); key('keyup', 'KeyE'); T().step(3); const talking = document.body.classList.contains('talking');
  for (let i = 0; i < 300 && !$('opts').classList.contains('on'); i++) { T().step(10); await sleep(0); } key('keydown', 'Escape'); await settleDown(300); calm();
  return (hit && talking && !document.body.classList.contains('busy')) || `hit ${hit}, talking ${talking}, still busy ${document.body.classList.contains('busy')}`;
});
check('keys', 'Enter opens chat (or offers to go online), Escape closes it', async () => {
  await desk(); key('keydown', 'Enter'); await sleep(30); const offered = shown('chat-go') || shown('chat-form');
  if (shown('chat-form')) { key('keydown', 'Escape', $('chat-in')); await sleep(30); } T().step(3);
  return (offered && !shown('chat-form') && !document.body.classList.contains('busy')) || `offered ${offered}, form open ${shown('chat-form')}, busy ${document.body.classList.contains('busy')}`;
});

check('clock', 'real DC time: the game clock is Washington\'s, a nap does not move it, and the slider is locked', async () => {
  await fresh(); T().real(true); T().step(3); const dc = T().dcHour(), a = Math.abs(T().clock.hour - dc); T().skip(3); T().step(3); const b = Math.abs(T().clock.hour - T().dcHour());
  const want = new Intl.DateTimeFormat('en-GB', { timeZone: 'America/New_York', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date()); await sleep(350); T().step(3); const shown = $('clock').textContent;
  $('menu').dispatchEvent(new Event('toggle')); const locked = $('m-time').disabled && $('m-flow').disabled;
  T().real(false); T().step(2);
  $('menu').dispatchEvent(new Event('toggle')); const freed = !$('m-time').disabled;
  return (a < 0.01 && b < 0.01 && locked && freed && (shown === want || Math.abs(+shown.slice(3) - +want.slice(3)) <= 1)) || `off by ${a.toFixed(3)} h, after a nap ${b.toFixed(3)} h, HUD ${shown} vs ${want}, slider locked ${locked}`;
});
check('clock', 'the lobby wall has a clock for each of the 16 global sites, on the wall and clear of the sign, and it ticks', async () => {
  await fresh(); const L = T().interior.levels?.[0] || T().interior.level?.(0), m = await import('/src/clocks.js'); const k = L?.clocks; if (!k) return 'no clocks on the lobby level';
  const p = k.mesh.position, zones = m.SITES.every(([, z]) => { try { m.zoneTime(z); return true; } catch { return false; } });
  const sh = m.zoneTime('Asia/Shanghai', new Date('2026-01-15T17:00:00Z')), dc = m.zoneTime('America/New_York', new Date('2026-07-15T17:00:00Z'));
  const ticked = k.tick(new Date(Date.now() + 5000));
  return (m.SITES.length === 16 && zones && sh.h === 1 && sh.day === 'Fri' && dc.h === 13 && ticked && p.x + 2.3 < 0.6 - 0.5) || `sites ${m.SITES.length}, zones ${zones}, Shanghai ${sh.h} ${sh.day}, DC ${dc.h}, ticked ${ticked}, x ${p.x}`;
});
check('hud', 'the page cannot scroll, and the picture fills the whole visible page', async () => {
  await fresh(); scrollTo(0, 120); document.documentElement.scrollTop = 120; document.body.scrollTop = 120; await sleep(60); dispatchEvent(new Event('resize')); await sleep(30);
  const c = $('view').getBoundingClientRect(), y = scrollY + document.documentElement.scrollTop + document.body.scrollTop;
  return (y === 0 && Math.abs(c.top) < 1 && Math.abs(c.left) < 1 && Math.abs(c.width - innerWidth) < 1 && Math.abs(c.height - innerHeight) < 1) || `scrolled ${y}, picture ${c.left},${c.top} ${c.width}x${c.height} in ${innerWidth}x${innerHeight}`;
});
check('hud', 'the map is the city outdoors and a floor plan indoors, and the full map fits the screen on every view', async () => {
  await fresh(); T().step(10); await sleep(120); T().step(3); const lit = () => { const m = $('mini'), d = m.getContext('2d').getImageData(m.width / 2 - 20, m.height / 2 - 20, 40, 40).data; let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 0) n++; return n; };
  const out = lit(); T().openMap(); await sleep(450); const d = $('map'), fits = () => { const r = d.getBoundingClientRect(); return r.left >= 0 && r.top >= 0 && r.right <= innerWidth + 0.5 && r.bottom <= innerHeight + 0.5 && d.scrollWidth <= d.clientWidth + 1; };
  const bad = [], title0 = $('map-h').textContent; if (!fits()) bad.push('city view does not fit');
  for (const b of $('map-floors').children) { b.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerId: 7, clientX: b.getBoundingClientRect().x + 4, clientY: b.getBoundingClientRect().y + 4 })); b.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, pointerId: 7, clientX: b.getBoundingClientRect().x + 4, clientY: b.getBoundingClientRect().y + 4 })); await sleep(0); if (b.getAttribute('aria-pressed') !== 'true') bad.push(`chip ${b.textContent} did not select`); if (!fits()) bad.push(`${b.textContent} does not fit`); const r = b.getBoundingClientRect(); if (r.height < 40 || r.width < 44) bad.push(`chip ${b.textContent} is ${r.width}x${r.height}`); }
  d.close(); T().step(3);
  const [ox, oz] = T().nyu.centre; T().player.go(ox - 1, oz + 2, 0.1); T().step(20); await sleep(120); T().step(3); const inn = lit(); T().openMap(); await sleep(60); const title1 = $('map-h').textContent; d.close(); street();
  return (out > 1000 && inn > 1000 && /downtown/i.test(title0) && /1st floor/i.test(title1) && $('map-floors').children.length === 13 && !bad.length) || `outdoor ${out}, indoor ${inn}, "${title0}", "${title1}", ${bad.slice(0, 4).join('; ')}`;
});
check('happen', 'on every floor two things to do turn up by themselves, on open floor, in reach, and Use names them', async () => {
  await quiet(); const I = T().interior, [ox, oz] = T().nyu.centre, bad = []; R_().happenings = true;
  for (let i = -3; i <= 8; i++) {
    const L = I.levels[i], r = [...L.rooms].sort((p, q) => (q.x1 - q.x0) * (q.z1 - q.z0) - (p.x1 - p.x0) * (p.z1 - p.z0))[0]; let stood = false;
    for (let n = 0; n < 60 && !stood; n++) { const x = r.x0 + 1 + Math.random() * (r.x1 - r.x0 - 2), z = r.z0 + 1 + Math.random() * (r.z1 - r.z0 - 2); if (!I.solid(ox + x, I.Y(i) + 1, oz + z, I.Y(i)) && Math.hypot(x - I.plan.WELL.x, z - I.plan.WELL.z) > 3.6 /* not over the hole the stair comes up through */) { T().player.go(ox + x, oz + z, I.Y(i) + 0.1); stood = true; } }
    T().step(4); /* (arriving on a floor puts the last floor's away) */
    for (let k = 0; k < 150 && R_().live.length < 2; k++) { T().step(10); if (k % 10 === 0) await sleep(0); }
    if (R_().live.length < 2) { bad.push(`floor ${i}: only ${R_().live.length} turned up`); continue; }
    for (const h of [...R_().live]) { const s = h.spot, y = I.Y(i); if (h.level !== i) bad.push(`floor ${i}: one is on floor ${h.level}`); if (I.solid(ox + s.x, y + 0.9, oz + s.z, y)) bad.push(`floor ${i}: ${h.kind.id} is inside something`);
      if (Math.abs(s.x) > I.plan.XI || Math.abs(s.z) > I.plan.ZN) bad.push(`floor ${i}: ${h.kind.id} is outside the building`); if (I.plan.welled(i) && Math.hypot(s.x - I.plan.WELL.x, s.z - I.plan.WELL.z) < 2.5) bad.push(`floor ${i}: ${h.kind.id} is in the stairwell`);
      T().player.go(ox + s.x, oz + s.z, y + 0.1); T().step(4); const a = T().action(); if (!a || (a[0] !== h.kind.label && !/^(Talk to|Wake) /.test(a[0]))) bad.push(`floor ${i}: at the ${h.kind.id}, Use says "${a && a[0]}"`); } // (someone who has wandered over to it comes first: you talk to people before you pick things up)
  }
  R_().happenings = false; street();
  return !bad.length || bad.slice(0, 5).join('; ');
});
check('happen', 'each of them can be done, ends, tidies itself away, and leaves you free to move; walking off a floor clears it', async () => {
  await quiet(); const [ox, oz] = T().nyu.centre, bad = [], n0 = R_().spots.length; T().player.go(ox - 1, oz + 2, 0.1); T().step(6);
  for (const k of R_().kinds) { const h = R_().happen(0, k.id, [-1, 2]); if (!h) { bad.push(`${k.id} would not appear`); continue; } T().step(3); const a = T().action(); if (!a || a[0] !== k.label) bad.push(`${k.id}: Use says "${a && a[0]}"`);
    const t = R_().run(h.spot, [0, 1, 1, 1, 1, 1, 1, 1, 1]); for (let f = 0; f < 900 && R_().live.includes(h); f++) { T().step(5); if (f % 8 === 0) await sleep(0); } await drain(t, 3000); await settleDown(40);
    if (R_().live.includes(h)) bad.push(`${k.id} is still there`); if (document.body.classList.contains('busy') || document.body.classList.contains('talking')) bad.push(`${k.id} left you held`); if (R_().spots.length !== n0) bad.push(`${k.id} left a row in the table`); }
  R_().happenings = true; for (let k2 = 0; k2 < 150 && R_().live.length < 2; k2++) T().step(10); const had = R_().live.length; street(); T().step(5); const left = R_().live.length; R_().happenings = false;
  return (!bad.length && R_().kinds.length >= 12 && had === 2 && left === 0) || `${bad.slice(0, 5).join('; ')}; kinds ${R_().kinds.length}, out before leaving ${had}, after ${left}`;
});
check('gait', 'walking and running: no joint snaps, the hips move smoothly, and shoes stay on the floor, at every pace', async () => {
  const { makePerson, pose } = await import('/src/figure.js'), THREE = T().THREE, f = makePerson({}), sc = new THREE.Scene(), v = new THREE.Vector3(), bad = []; sc.add(f.group);
  for (const [run, amp] of [[1, 1], [0, 1], [0.5, 1], [1, 0.6], [0, 0.4], [0.3, 0.8], [0, 0]]) { let lo = 9, snap = 0, prev = null, ys = []; const N = 1000;
    for (let i = 0; i <= N; i++) { pose(f, { phase: (i % N) / N, amp, run, t: 0 }); const cur = [f.limbs.legL.rotation.x, f.limbs.shinL.rotation.x, f.limbs.legR.rotation.x, f.limbs.shinR.rotation.x]; if (cur.some(x => !Number.isFinite(x))) { bad.push(`run ${run} amp ${amp}: not a number`); break; }
      if (prev) for (let k = 0; k < 4; k++) snap = Math.max(snap, Math.abs(cur[k] - prev[k])); prev = cur; ys.push(f.body.position.y);
      if (i % 5 === 0) { f.group.updateMatrixWorld(true); for (const sh of [f.limbs.shinL, f.limbs.shinR]) for (const z of [-0.17, 0.08]) { v.set(0, -0.4675, z); sh.localToWorld(v); lo = Math.min(lo, v.y); } } }
    const range = Math.max(...ys) - Math.min(...ys); if (snap > 0.05) bad.push(`run ${run} amp ${amp}: a joint jumps ${snap.toFixed(3)} rad`); if (lo < -0.02) bad.push(`run ${run} amp ${amp}: a shoe sinks ${(-lo * 100).toFixed(1)} cm`); if (range > 0.07) bad.push(`run ${run} amp ${amp}: the hips travel ${(range * 100).toFixed(1)} cm`); }
  f.group.traverse(n => { if (n.geometry && !n.geometry.userData.shared) n.geometry.dispose(); });
  return !bad.length || bad.slice(0, 4).join('; ');
});
check('vest', 'the vestibule: inner doors slide open by themselves from either side, shut when you have gone, and are glass until then', async () => {
  await quiet(); const [ox, oz] = T().nyu.centre, zi = T().nyu.inner[1], P = T().player; T().repair(); T().step(3);
  P.go(ox, oz + 4, 0.1); T().step(40); const far = T().innerK(); P.go(ox, zi - 3.2, 0.1); T().step(3); walk(Math.PI, 50); const blockedAt = P.pos.z < zi + 0.2 ? 'passed' : 'through'; // (walking south at them from the lobby: they open as you come)
  P.go(ox, zi - 1.6, 0.1); T().step(70); const fromLobby = T().innerK(); P.go(ox, zi + 1.5, 0.1); T().step(70); const fromStreetSide = T().innerK(); P.go(ox, oz + 2, 0.1); T().step(160); const shut = T().innerK();
  const room = (P.go(ox + 1, zi + 1.4, 0.1), T().step(3), T().interior.roomAt(P.pos)); street();
  return (far === 0 && fromLobby === 1 && fromStreetSide === 1 && shut === 0 && room === 'Vestibule') || `far ${far}, from the lobby ${fromLobby}, from the street side ${fromStreetSide}, after leaving ${shut}, room "${room}", ${blockedAt}`;
});
check('vest', 'the delivery table: a courier brings a bag and goes; you can take one (it is in your hands, the owner texts) or leave them', async () => {
  await quiet(); const [ox, oz] = T().nyu.centre, D = T().delivery, s = spot('delivery'), bad = []; D.reset(); T().repair(); const n0 = D.bags.length;
  T().player.go(ox + 3, oz + 6, 0.1); T().step(3); if (!D.send()) bad.push('no courier came'); for (let i = 0; i < 700 && D.courier.on; i++) { T().step(5); if (i % 20 === 0) await sleep(0); }
  if (D.courier.on) bad.push('the courier never left'); if (D.bags.length !== n0 + 1) bad.push(`bags ${n0} -> ${D.bags.length}`); T().step(200); if (T().doorK() !== 0) bad.push(`front doors left at ${T().doorK()}`);
  standAt(s, 0); T().step(3); const a = T().action(); if (!a || !/delivery table/.test(a[0]) || a[3] !== 'Steal') bad.push(`Use says "${a && a[0]}" / "${a && a[3]}"`);
  const left = D.bags.length; await drain(R_().run(s, [9]), 1500); await settleDown(40); if (D.bags.length !== left || D.taken) bad.push('walking away took a bag');
  const unread = () => $('t-phone').classList.contains('unread'); await drain(R_().run(s, [0]), 2500); await settleDown(60); if (D.bags.length !== left - 1 || D.taken !== 1) bad.push(`after stealing: ${D.bags.length} bags, taken ${D.taken}`);
  if (!T().vend.has('food')) bad.push('nothing stolen in your hands'); if (document.body.classList.contains('busy')) bad.push('left you held');
  while (D.bags.length) { await drain(R_().run(s, [0]), 2500); await settleDown(40); } const b = T().action(); if (!b || !/empty/.test(b[0])) bad.push(`with nothing left, Use says "${b && b[0]}"`);
  D.reset(); street(); return !bad.length || bad.slice(0, 4).join('; ');
});
check('cars', 'a car that cannot stop in time hits you: thrown down, up again, and limping, but alive; one with room to stop, stops', async () => {
  await fresh(); const Tr = T().traffic, P = T().player, bad = []; street(); T().step(5); Tr.hits = true;
  // a moving car with the player stood d metres up the road from it, on the road (a lane that ends at a building within d metres is no use: try the next)
  const ahead = d => { for (const c of [...Tr.cars].filter(c => c.v > 5).sort((a, b) => Math.hypot(a.x - P.pos.x, a.z - P.pos.z) - Math.hypot(b.x - P.pos.x, b.z - P.pos.z)).slice(0, 12)) { const x = c.x + c.ux * d, z = c.z + c.uz * d; P.go(x, z, 0.6); if (P.pos.y < 1 && c.lane.len - c.s > d + 25 && !T().interior.isInside(P.pos)) return c; } return null; };
  let c = ahead(12); if (!c) return 'no car moving'; for (let i = 0; i < 400 && c.v > 0.05; i++) T().step(1); if (P.state.hurt > 0 || c.v > 0.05) bad.push(`with 12 m to stop: hurt ${P.state.hurt}, still doing ${c.v.toFixed(1)}`);
  P.go(P.pos.x + 300, P.pos.z, 0.6); T().step(200); c = ahead(3.4); if (!c) return 'no second car moving'; const v0 = c.v; let down = 0; for (let i = 0; i < 90; i++) { T().step(1); down = Math.max(down, P.state.lying); if (i % 15 === 0) await sleep(0); }
  if (!(P.state.hurt > 20)) bad.push(`stepping out 3.4 m in front of one doing ${v0.toFixed(1)}: hurt ${P.state.hurt}`); if (down < 0.9) bad.push(`never went down (${down.toFixed(2)})`);
  await settleDown(400); if (P.state.lying || document.body.classList.contains('busy')) bad.push(`still down: lying ${P.state.lying}, busy ${document.body.classList.contains('busy')}`);
  const st = P.state; key('keydown', 'KeyW'); key('keydown', 'ShiftLeft'); T().step(60); const limp = Math.hypot(P.vel.x, P.vel.z); key('keyup', 'KeyW'); key('keyup', 'ShiftLeft'); if (limp > 3.2) bad.push(`limping at ${limp.toFixed(1)} m/s`);
  st.hurt = 0; Tr.hits = false; document.body.classList.remove('woozy'); street(); return !bad.length || bad.join('; ');
});
check('cars', 'steal a parked car: get out where you stood, or crash the building: both sets of glass, the card, then reborn with car and glass back', async () => {
  await fresh(); const C = T().carjack, f = T().nyu.front, P = T().player, bad = []; C.off = false; street(); T().repair(); T().heat.muted = false; T().heat.reset(); let best = -1, bd = 1e9; T().cars.list.forEach((c, i) => { const d = Math.hypot(c[0] - f[0], c[1] - f[1]); if (d < bd) { bd = d; best = i; } });
  const c = T().cars.list[best]; P.go(c[0] + 1.9 * Math.cos(c[2]), c[1] - 1.9 * Math.sin(c[2]), 0.6); T().step(5); const from = [P.pos.x, P.pos.z], a = T().action(); if (!a || a[0] !== 'Steal the car') bad.push(`Use says "${a && a[0]}"`);
  C.enter(C.near(P.pos)); T().step(20); if (C.mode !== 'sit' || $('drive').hidden || !P.state.hidden) bad.push(`in the car: mode ${C.mode}, buttons hidden ${$('drive').hidden}`);
  const r = $('drive-go').getBoundingClientRect(), o = $('drive-out').getBoundingClientRect(); if (r.height < 48 || o.height < 44 || r.left < 0 || r.right > innerWidth || o.bottom > innerHeight || r.bottom > o.top + 1 && r.right > o.left + 1 && r.left < o.right - 1 && r.top < o.bottom - 1) bad.push(`buttons: ${r.width}x${r.height} and ${o.width}x${o.height}`);
  C.leave(); T().step(5); if (Math.hypot(P.pos.x - from[0], P.pos.z - from[1]) > 0.6 || C.mode || document.body.classList.contains('busy') || P.state.hidden) bad.push('getting out did not put you back');
  C.enter(C.near(P.pos)); T().step(10); C.crash(); for (let i = 0; i < 80 && C.mode !== 'run'; i++) { T().step(3); await sleep(0); } let smashed = 0, deep = 1e9, f2 = 0; while (C.mode === 'run' && f2++ < 900) { T().step(1); smashed = Math.max(smashed, T().panes.filter(g => g.broken && g.level === 0).length); deep = Math.min(deep, P.pos.z - f[1]); }
  if (smashed < 4) bad.push(`only ${smashed} panes went`); if (deep > -2.5) bad.push(`the car got ${(-deep).toFixed(1)} m inside`); if (!T().panes.some(g => g.inner && g.broken)) bad.push('the inner doors survived');
  let carded = false; for (let i = 0; i < 600 && C.mode !== null; i++) { T().step(3); carded ||= $('wreck').classList.contains('on'); if (i % 5 === 0) await sleep(0); } await settleDown(500);
  const m = new (T().THREE.Matrix4)(); T().cars.mesh.getMatrixAt(best, m); if (!carded) bad.push('no card'); if (C.mode || document.body.classList.contains('busy') || document.body.classList.contains('ko') || P.state.hidden || P.state.lying) bad.push(`after: mode ${C.mode}, busy ${document.body.classList.contains('busy')}, lying ${P.state.lying}`);
  if (Math.hypot(m.elements[12] - c[0], m.elements[14] - c[1]) > 0.01) bad.push('the car is not back in its space'); if (T().panes.some(g => g.broken)) bad.push('glass still broken'); if (T().heat.n !== 2) bad.push(`stars ${T().heat.n}`); if (T().interior.isInside(P.pos)) bad.push('reborn indoors');
  // and called off half-way (a reset while the screen is dark): nothing carries on by itself afterwards
  P.go(c[0] + 1.9 * Math.cos(c[2]), c[1] - 1.9 * Math.sin(c[2]), 0.6); T().step(5); C.enter(C.near(P.pos)); T().step(30); C.crash(); T().step(6); C.reset(); const at = [P.pos.x, P.pos.z]; await settleDown(400); if (C.mode || document.body.classList.contains('busy') || document.body.classList.contains('ko') || Math.hypot(P.pos.x - at[0], P.pos.z - at[1]) > 0.5) bad.push('a cancelled crash carried on');
  C.off = true; T().heat.reset(); T().heat.muted = true; return !bad.length || bad.slice(0, 4).join('; ');
});
check('honey', 'the dog in 702: on the 7th floor only and on no map; four places to look and she is in one; every option works, she never speaks, she follows, and goes home when you leave the floor', async () => {
  await quiet(); const H = T().honey, I = T().interior, [ox, oz] = T().nyu.centre, P = T().player, y = I.Y(6), bad = [], free = () => !document.body.classList.contains('busy') && !document.body.classList.contains('talking'), look = k => spot(`look-${k}`);
  if (R_().spots.some(s => /^(honey|look-)/.test(s.id) && (!s.secret || s.levels.join() !== '6')) || H.dog.root.parent !== I.levels[6].group) bad.push('she is not a secret of the 7th floor alone');
  H.hideAt(2); if (R_().spots.includes(H.spot)) bad.push('while she hides, she can be walked up to');
  for (let k = 0; k < 4; k++) { const h = H.hides[k]; P.go(ox + h.at[0], oz + h.at[1], y + 0.1); T().step(4); if (Math.hypot(P.pos.x - ox - h.at[0], P.pos.z - oz - h.at[1]) > 0.5) bad.push(`cannot stand to look ${h.what}`); const a = T().action(); if (!a || a[0] !== `Look ${h.what}`) bad.push(`${h.what}: Use says "${a && a[0]}"`); }
  await drain(R_().run(look(0)), 800); await drain(R_().run(look(1)), 800); if (H.state.mode !== 'hide' || H.state.misses !== 2) bad.push(`two wrong places: ${H.state.mode}, misses ${H.state.misses}`);
  P.go(ox + H.hides[2].at[0], oz + H.hides[2].at[1], y + 0.1); T().step(4); await drain(R_().run(look(2)), 2500); await settleDown(60); if (H.state.mode !== 'out' || !free()) bad.push(`after looking in the right place: ${H.state.mode}, free ${free()}`); if (I.solid(ox + H.state.x, y + 0.3, oz + H.state.z, y)) bad.push('she came out into something solid');
  const near = () => { P.go(ox + H.state.x + 0.7, oz + H.state.z, y + 0.1); T().step(4); }; near(); const a = T().action(); if (!a || a[0] !== 'Honey') bad.push(`beside her, Use says "${a && a[0]}"`);
  const said = []; const t0 = T().toast; for (const [sc, name] of [[[0], 'pet'], [[1], 'fetch'], [[2], 'trick'], [[3, 0], 'talk 0'], [[3, 1], 'talk 1'], [[3, 2], 'talk 2'], [[3, 3], 'talk 3'], [[3, 4], 'talk 4'], [[3, 5], 'talk 5'], [[1], 'fetch again']]) { near(); await drain(R_().run(H.spot, sc), 9000); await settleDown(160); said.push($('toast').textContent); if (!free() || H.state.busy) { bad.push(`${name} left you held`); break; } if (I.solid(ox + H.state.x, y + 0.3, oz + H.state.z, y)) bad.push(`after ${name} she is inside something`); }
  if (said.some(t => /["“]/.test(t.replace(/"walk"/g, '')) || /Honey says|she says/i.test(t))) bad.push('she spoke');
  near(); await drain(R_().run(H.spot, [4]), 2000); if (!H.state.follow) bad.push('she would not follow'); P.go(ox + 3, oz + 7.4, y + 0.1); for (let f = 0; f < 240; f++) T().step(1); const d = Math.hypot(P.pos.x - ox - H.state.x, P.pos.z - oz - H.state.z); if (d > 3) bad.push(`following, she is ${d.toFixed(1)} m behind`); if (I.solid(ox + H.state.x, y + 0.3, oz + H.state.z, y)) bad.push('following, she is inside something');
  P.go(ox - 1, oz + 2, 0.1); T().step(20); if (H.state.mode !== 'hide' || H.state.follow || R_().spots.includes(H.spot)) bad.push(`after you left the floor: ${H.state.mode}`); const hid = H.hides[H.state.k]; if (Math.hypot(H.state.x - hid.x, H.state.z - hid.z) > 0.01) bad.push('she did not go home to hide');
  H.reset(); street(); return !bad.length || bad.slice(0, 5).join('; ');
});
check('rooms', 'a ping-pong match is played at the table: one at each end with a paddle, the ball crosses the net and bounces, and afterwards everyone is put back', async () => {
  await quiet(); const I = T().interior, [ox, oz] = T().nyu.centre, Y = I.Y(-3), P = T().player, L3 = I.levels[-3].group, p = T().people.people.find(q => q.role === 'peer' && !q.resident && !q.seated), bad = [];
  const was = { level: p.level, parent: p.g.parent, x: p.g.position.x, y: p.g.position.y, z: p.g.position.z }; p.level = -3; p.g.position.y = Y; L3.add(p.g); P.go(ox + 1.5, oz + 5, Y + 0.1); T().step(5);
  const ballOf = () => L3.children.find(c => c.geometry && c.geometry.type === 'SphereGeometry' && c.geometry.parameters.radius === 0.03), t = R_().match(p, [1, 1, 1, 0, 1]);
  let zs = [], lowOverTable = 9, top = 0, swung = 0, held = false; for (let f = 0; f < 2600 && (zs.length < 5 || !$('game').hidden); f++) { T().step(1); const b = ballOf(); if (b) { const z = b.position.z, y = b.position.y - Y; zs.push(z); top = Math.max(top, y); if (z > 3.7 && z < 6.2 && Math.abs(b.position.x) < 0.76) lowOverTable = Math.min(lowOverTable, y); held ||= !!p.fig.handR.children.length; } swung = Math.max(swung, p.swing || 0); if (f % 40 === 0) await sleep(0); }
  await drain(t, 3000); await settleDown(60);
  if (Math.abs(P.pos.z - oz - 7.0) > 0.3 || Math.abs(P.pos.x - ox) > 0.3) bad.push('you are not at your end of the table'); if (!zs.length) bad.push('no ball'); else { if (Math.min(...zs) > 4.2 || Math.max(...zs) < 6.2) bad.push(`the ball stayed between z ${Math.min(...zs).toFixed(1)} and ${Math.max(...zs).toFixed(1)}`); if (lowOverTable < 0.74) bad.push(`the ball went through the table (${lowOverTable.toFixed(2)})`); if (top > 1.7) bad.push(`the ball went ${top.toFixed(1)} m up`); }
  if (!held) bad.push('they had no paddle'); if (swung < 0.5) bad.push('they never swung'); if (ballOf()) bad.push('the ball was left behind'); if (p.fig.handR.children.length) bad.push('they kept the paddle'); if (p.playing) bad.push('they are still playing'); if (document.body.classList.contains('busy')) bad.push('left you held');
  p.level = was.level; was.parent.add(p.g); p.g.position.set(was.x, was.y, was.z); street(); return !bad.length || bad.slice(0, 4).join('; ');
});
check('jump', 'a pile of mattresses on the 9th floor is solid: you cannot walk into its side, you can jump onto it, and one mattress alone is a step', async () => {
  await fresh(); calm(); mend(); const I = T().interior, [ox, oz] = T().nyu.centre, Y = I.Y(8), P = T().player, bad = [];
  const flat = I.mattresses.filter(m => m.level === 8 && !m.held && Math.abs(m.mesh.rotation.x) < 0.2), tall = [...flat].sort((a, b) => b.mesh.position.y - a.mesh.position.y)[0]; if (!tall) return 'no pile on the 9th floor';
  const mx = tall.mesh.position.x, mz = tall.mesh.position.z, topY = tall.mesh.position.y + 0.1 - Y; if (topY < 0.6) return `the tallest pile is only ${topY.toFixed(2)} m`;
  for (const [dx, dz, yaw] of [[2.2, 0, Math.PI / 2], [-2.2, 0, -Math.PI / 2], [0, 2.6, 0], [0, -2.6, Math.PI]]) { P.go(ox + mx + dx, oz + mz + dz, Y + 0.1); T().step(3); if (Math.hypot(P.pos.x - ox - mx - dx, P.pos.z - oz - mz - dz) > 0.6) continue; walk(yaw, 70); const lx = P.pos.x - ox - mx, lz = P.pos.z - oz - mz;
    if (P.pos.y - Y < 0.3 && flat.some(m => m.mesh.position.y + 0.1 - Y > 0.55 && Math.abs(m.mesh.position.x - (P.pos.x - ox)) < 0.3 && Math.abs(m.mesh.position.z - (P.pos.z - oz)) < 0.3)) bad.push(`walked into the pile from ${dx},${dz} (now ${lx.toFixed(1)},${lz.toFixed(1)} at floor level)`); }
  P.go(ox + mx, oz + mz, Y + topY + 0.6); for (let i = 0; i < 60; i++) T().step(1); const inside = flat.some(m => { const c = Math.cos(m.mesh.rotation.y), sn = Math.sin(m.mesh.rotation.y), dx = P.pos.x - ox - m.mesh.position.x, dz = P.pos.z - oz - m.mesh.position.z; return Math.abs(dx * c - dz * sn) < 0.35 && Math.abs(dx * sn + dz * c) < 0.85 && m.mesh.position.y + 0.08 > P.pos.y + 0.05 && m.mesh.position.y - 0.1 < P.pos.y + 1.7; }); if (inside) bad.push(`dropped onto the pile, you end up inside it at ${(P.pos.y - Y).toFixed(2)} m`); // (on it if there is headroom, beside it if it reaches too near the ceiling: never in it) if (P.pos.y + 1.8 > I.ceilingAt(P.pos.x, P.pos.z, P.pos.y) + 0.02) bad.push('standing on the pile, your head is in the ceiling');
  street(); return !bad.length || bad.join('; ');
});
// ---- nobody can brick the game by standing somewhere (a friend's report: IT support stopped at the B2 elevator doors, the walk out of the car never finished, and nothing could be pressed again)
const stander = not => T().people.people.find(p => p !== not && !p.seated && !p.wheelchair && !p.asleep && !p.out && !p.resident && p.level !== 0 && p.level !== 8 && p.g.parent && p.g.parent.visible !== undefined); // someone on their feet on another floor (who is in the building changes from visit to visit)
const parkAt = (p, wx, wz) => { const c = T().nyu.centre; p.g.position.x = wx - c[0]; p.g.position.z = wz - c[1]; p.home = [p.g.position.x, p.g.position.z]; p.wait = 999; p.off = false; p.shove = null; p.ghost = 0; };
check('stuck', 'someone standing at the elevator doors, upstairs and down, does not stop the ride from finishing', async () => {
  await fresh(); const P = T().player, I = T().interior, it = stander(), guard = T().people.people.find(p => p.level === 0 && !p.seated && !p.wheelchair && !p.asleep);
  const spot = I.carSpots(0).front; P.go(spot[0] - 0.6, spot[1], I.Y(0) + 0.1); T().step(2);
  if (guard) parkAt(guard, spot[0], spot[1]); parkAt(it, spot[0] - 0.35, spot[1]); // one on the spot you board from, one on the spot you step out onto
  const out = await drain(T().useLift(it.level), 1500); await settle(4);
  const busy = document.body.classList.contains('busy'), lvl = I.levelOf(P.pos.y + 0.3);
  return (out !== 'drain: never settled' && !busy && lvl === it.level && !P.state.auto) || `ride: ${out}, busy ${busy}, level ${lvl}, auto ${!!P.state.auto}`;
});
check('stuck', 'a scripted walk arrives even when a wall is in the way', async () => {
  await fresh(); const P = T().player, x0 = P.pos.x, z0 = P.pos.z; let done = false;
  P.state.auto = { x: x0, z: z0 - 30, done: () => { done = true; } }; // straight at the building across the pavement
  for (let i = 0; i < 400 && !done; i++) T().step(1);
  return (done && !P.state.auto) || 'the walk never reported back';
});
check('stuck', 'lean on someone who is in the way and you get past them', async () => {
  await fresh(); const P = T().player, I = T().interior, it = stander();
  const spot = I.carSpots(0).front, x = spot[0] - 0.5, z = spot[1] - 6; P.go(x, z + 1.6, I.Y(it.level) + 0.1); P.pos.y = I.Y(it.level); T().step(3); parkAt(it, x, z);
  const z0 = P.pos.z; P.state.active = true;
  for (let i = 0; i < 240 && P.pos.z > z - 0.6; i++) { P.vel.set(0, 0, -3); T().step(1); if (i % 4 === 0) await sleep(40); } // walking straight at him down the corridor, in real time: the lean is timed by the clock
  return P.pos.z < z - 0.5 || `still on the near side: started ${z0.toFixed(2)}, he is at ${z.toFixed(2)}, now ${P.pos.z.toFixed(2)}`;
});

// ---- the parachute, and Kannon Air
const leap = (level, frames) => { // out of a window on that floor at a run, and then `frames` of whatever happens
  const P = T().player, g = T().panes.find(q => q.level === level && !q.broken && !q.door); T().glass.smash(g); T().step(20);
  P.pos.set((g.x0 + g.x1) / 2, g.y0 + 0.02, g.z - 1.2); P.state.ground = true; P.state.vy = 0; T().look(Math.PI, -0.1); T().step(2);
  let opened = false, lay = false;
  for (let i = 0; i < frames; i++) { if (i < 60) { P.vel.set(0, 0, 4); if (P.state.ground) P.pos.z += 4 / 30; } T().step(1); opened ||= !!T().drop()?.chute; lay ||= P.state.lying > 0.2; if (i > 70 && P.state.ground && !T().drop()) break; }
  return { opened, lay, down: P.state.ground, y: P.pos.y };
};
check('chute', 'every pane of the street front, on every floor, can be broken from inside', async () => {
  await fresh(); const P = T().player, miss = [];
  for (const g of T().panes) { if (g.level === undefined || g.high) continue; P.pos.set((g.x0 + g.x1) / 2, g.y0 + 0.02, g.z - 0.75); P.vel.set(0, 0, 0); P.state.vy = 0; P.state.ground = true; P.state.yaw = Math.PI; T().look(Math.PI, -0.1); T().step(3); if (T().glass.target() !== g) miss.push(`${g.level}:${g.x0.toFixed(1)}`); }
  const floors = new Set(T().panes.filter(g => g.level !== undefined).map(g => g.level));
  return (!miss.length && floors.size === 9) || `floors ${floors.size}, unreachable ${miss.join(' ')}`;
});
check('chute', 'from the seventh floor a canopy opens, you sink slowly and land on your feet, and the card comes up', async () => {
  await fresh(); T().repair(); const r = leap(6, 700); await sleep(0);
  const st = T().player.state, ok = r.opened && !r.lay && r.down && r.y < 3 && !st.glide && !st.twirl && !st.tumble && $('score').classList.contains('on') && /bedsheet/.test($('sc-sub').textContent) && !document.body.classList.contains('gliding');
  return ok || JSON.stringify({ ...r, glide: st.glide, sub: $('sc-sub').textContent });
});
check('chute', 'under the canopy the sink is gentle, the stick steers, and Jump is a spin', async () => {
  await fresh(); T().repair(); const P = T().player; leap(8, 110); const z0 = P.pos.z, vy = P.state.vy;
  P.state.buffer = 0.1; T().step(2); const tricks = T().drop()?.chute?.tricks;
  for (let i = 0; i < 40; i++) { P.vel.x = 4; T().step(1); } const moved = Math.abs(P.vel.x) > 0.5;
  for (let i = 0; i < 700 && T().drop(); i++) T().step(1); await sleep(0);
  return (vy > -3.6 && vy < -3 && tricks === 1 && moved && P.state.ground) || `vy ${vy}, tricks ${tricks}, moved ${moved}, z0 ${z0}`;
});
check('chute', 'from the third floor there is no canopy: that is still the old Drop', async () => {
  await fresh(); T().repair(); const r = leap(2, 400); await sleep(0); T().step(200); await sleep(0); T().player.state.lying = 0; T().player.state.slow = 1;
  return !r.opened || 'a canopy opened below the fourth floor';
});
check('chute', 'Kannon can be pushed out of the ninth floor, comes down under his own canopy, and is back where he was', async () => {
  await fresh(); T().repair(); const P = T().player, k = T().people.people.find(p => p.id === 'ninth'), c = T().nyu.centre, at = [k.g.position.x, k.g.position.z], parent = k.g.parent;
  P.pos.set(at[0] + c[0] - 0.3, 8 * 3.8 + 0.06, at[1] + c[1] - 1.3); P.state.ground = true; P.state.vy = 0; P.vel.set(0, 0, 0); T().look(Math.PI, -0.1); await settle(6);
  const a = T().altAction(); if (!a || a[2] !== 'Push') return `second action: ${a && a[0]}`;
  let flew = false, chute = false, lowest = 99; const done = a[1]();
  const end = drain((async () => { await done; })(), 1500); for (let i = 0; i < 400; i++) { await sleep(0); const f = T().kfly(); if (!f) { if (flew) break; continue; } flew = true; chute ||= !!f.c; lowest = Math.min(lowest, f.p.g.position.y); }
  await end;
  const ok = flew && chute && lowest < 1.5 && !T().kfly() && k.g.parent === parent && Math.abs(k.g.position.x - at[0]) < 0.01 && Math.abs(k.g.position.z - at[1]) < 0.01 && k.level === 8 && !k.flying && !document.body.classList.contains('busy') && !document.body.classList.contains('watching') && !document.body.classList.contains('ko');
  return ok || JSON.stringify({ flew, chute, lowest, back: k.g.parent === parent, level: k.level, cls: document.body.className });
});

export async function run(group) {
  const out = [], renderer = T().renderer, draw = renderer.render; const wasReal = T().isReal(); if (T().traffic) T().traffic.hits = false; if (T().delivery) T().delivery.auto = false; if (T().rooms) T().rooms.happenings = false; /* (some checks carry on from the one before without starting afresh) */ if (wasReal) { T().real(false); T().setTime(17.6); T().life?.sync(); } /* the checks start from the same afternoon every time, whatever the real hour in Washington is */
  renderer.render = () => {}; // nothing here looks at pixels, and thousands of frames are stepped: skip the drawing
  try {
  for (const [g, list] of Object.entries(groups)) {
    if (group && g !== group) continue;
    for (const c of list) {
      let got; try { got = await Promise.race([c.fn(), sleep(g === 'sweep' || g === 'small' ? 240000 : 20000).then(() => 'timed out after 20 s')]); } catch (e) { got = `threw: ${e.message}`; }
      if (got === 'timed out after 20 s') { out.push({ group: g, name: c.name, ok: false, got }); break; } // whatever hung is still running: nothing after it can be trusted
      out.push({ group: g, name: c.name, ok: got === true, got: got === true ? '' : String(got) });
    }
  }
  } finally { renderer.render = draw; T().real(wasReal); if (T().rooms) T().rooms.happenings = true; if (T().traffic) T().traffic.hits = true; if (T().delivery) T().delivery.auto = true; if (T().carjack) T().carjack.off = false; if (T().heat) { T().heat.reset(); T().heat.muted = false; } // write-ups back on for whoever plays in this tab next
    document.body.classList.toggle('touch', matchMedia('(pointer: coarse)').matches); }
  return out;
}
