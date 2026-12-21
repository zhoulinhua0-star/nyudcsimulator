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
