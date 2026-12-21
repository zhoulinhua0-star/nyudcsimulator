// tap.js: a press on a button that still works with another finger on the screen.
//
// A phone only sends `click` for a tap made on its own: with a thumb resting on the stick, a tap on Use sends pointer
// events and nothing else. So a touch counts when the finger comes up where it went down; a mouse, the keyboard and
// anything else still arrive as a click, and the click that sometimes follows a touch is not counted twice.
// fn(event, element, wasTouch). `pick` finds the element in a container (for a list of buttons); it defaults to `el`.
export function tap(el, fn, pick = () => el) {
  let down = null, handled = 0;
  el.addEventListener('pointerdown', e => { if (e.pointerType !== 'mouse') down = e.pointerId; });
  el.addEventListener('pointercancel', () => { down = null; }); // the page took the gesture (a scroll): not a tap
  el.addEventListener('pointerup', e => {
    if (e.pointerType === 'mouse' || e.pointerId !== down) return; down = null;
    const t = pick(e); if (!t) return;
    const r = t.getBoundingClientRect(); if (e.clientX < r.left - 10 || e.clientX > r.right + 10 || e.clientY < r.top - 10 || e.clientY > r.bottom + 10) return; // slid off it
    handled = performance.now(); fn(e, t, true);
  });
  el.addEventListener('click', e => { if (performance.now() - handled < 600) return; const t = pick(e); if (t) fn(e, t, false); });
}
