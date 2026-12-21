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
export const drain = async (promise, max = 4000) => {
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
const BUTTONS = ['t-use', 't-hit', 't-jump', 't-cam', 't-menu'];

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
  $('t-menu').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true })); $('t-menu').click();
  if (!menu.open) return 'menu did not open';
  for (const b of menu.querySelectorAll('.tabs button')) { b.click(); b.focus(); await sleep(0); if (menu.scrollWidth > menu.clientWidth + 1 || menu.scrollLeft) bad.push(`${b.dataset.tab}: ${menu.scrollWidth} > ${menu.clientWidth}`); }
  const over = BUTTONS.concat('t-chat').filter(id => $(id) && shown(id));
  menu.close(); T().step(2);
  return (!bad.length && !over.length) || `${bad.join('; ')} ${over.length ? `buttons showing behind the dialog: ${over}` : ''}`;
});

export async function run(group) {
  const out = [];
  for (const [g, list] of Object.entries(groups)) {
    if (group && g !== group) continue;
    for (const c of list) {
      let got; try { got = await c.fn(); } catch (e) { got = `threw: ${e.message}`; }
      out.push({ group: g, name: c.name, ok: got === true, got: got === true ? '' : String(got) });
    }
  }
  document.body.classList.toggle('touch', matchMedia('(pointer: coarse)').matches);
  return out;
}
