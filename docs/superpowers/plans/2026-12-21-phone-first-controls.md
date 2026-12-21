# Phone-First Controls Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make the game feel built for an iPhone thumb (state-aware buttons, chat out of the play area), make hitting people matter (reactions, grudges, write-ups), and make jumping fun (double jump, windows as doorways) with no clipping, while keyboard and mouse keep working.

**Architecture:** The HUD is plain HTML/CSS driven by classes on `<body>` (`data-mode`, `.talking`, new `.busy`, new `.bark`); CSS decides what shows. Vertical collision gains a ceiling query beside the existing ground query, so a jump is clamped the same way a fall is. Hitting and heat extend `people.js` (who, lines, memory, movement) and a new small `heat.js` (the counter); `main.js` stages confrontations the way it already stages `talk()`.

**Tech Stack:** ES modules, three.js 0.170 from the import map, native `<dialog>`, no build step, no new dependencies. Served by `python3 tools/serve.py`.

**Spec:** `docs/superpowers/specs/2026-12-21-phone-first-controls-design.md`

## Global Constraints
- No new dependencies. Plain HTML, CSS, ES modules.
- Saved settings in `localStorage.nyudc` from before this change must load unchanged; new fields get defaults.
- Rebindable keys keep working; every touch action has a key and the reverse.
- Tone: every new line is fit for a school hallway. Nobody is hurt.
- No clipping: head, body and camera never pass through a ceiling, floor, wall, rail, door frame, furniture or person.
- Touch layout applies under `@media (pointer: coarse)`; desktop layout is unchanged unless a task says so.
- Work on a new local branch `phone-first`. Commit after each task. Do not push.
- Player height for all vertical checks: `HEAD = 1.8` m above the feet.

## Review Focus
1. Two fingers at once: a button pressed while the stick or the look-drag is held must not cancel either, and a touch that starts on a button must never start a stick. (Task 1)
2. Landscape or a short screen (844×390): button cluster, dialogue rows, minimap and chat never overlap. (Task 2)
3. Hit spam: ten hits in one second on one person gives one confrontation, never stacked conversations; write-ups never exceed 3; one escort. (Task 6)
4. The player leaves mid-confrontation (elevator, window, front door) or the authority is seated (the guard) or on a beat: no stuck `busy` state, nobody walks through a wall, the guard speaks from the desk. (Task 6)
5. Jump pressed where it must do nothing: while busy, talking, lying on the pavement, in the elevator walk, on the bike, in a text field. (Task 3)

---

### Task 1: Check harness, busy state, state-aware buttons

**Files:**
- Create: `tools/checks.js`
- Modify: `src/main.js` (`hold`/`release`, `action()`, `place()`, the `#t-*` listeners, `toolkit` export), `index.html` (touch-control CSS, `#t-use` markup)

**Interfaces:**
- Produces: `tools/checks.js` exports `async run(group?: string): {name, ok, got}[]` and `check(group, name, fn)`; each `fn` is async, uses `window.toolkit`, returns `true` or a string describing what it got. Run from the browser with `(await import('/tools/checks.js')).run('hud')`. Later tasks add groups `jump`, `glass`, `hit`, `heat`.
- Produces: `body.classList` has `busy` exactly while `busy === true` in main.js.
- Produces: `action()` returns `[label, fn, canDrop, verb]`; verbs: `Talk`, `Ride`, `Get off`, `Order`, `Elevator`, `Swipe`, `Buy`, `Take`, `Drop`, `Put back`.
- Produces: `hitVerb(): 'Break' | 'Hit' | 'Bell'` in main.js (Task 5 extends what counts as `Hit`).
- Produces: `toolkit.press(id: 't-use'|'t-hit'|'t-jump')` dispatches the same handler a touch would.

- [ ] **Step 1: Write `tools/checks.js` with the `hud` group, failing**

```js
check('hud', 'busy class follows hold/release', async () => { toolkit.play(); const t = toolkit.talk(toolkit.people.people[0], [9]); toolkit.step(5); const on = document.body.classList.contains('busy'); await drain(t); return on && !document.body.classList.contains('busy'); });
check('hud', 'buttons hidden while talking', async () => { /* start talk, step 30 */ return ['t-use','t-hit','t-jump','t-cam','t-menu'].every(id => getComputedStyle($(id)).visibility === 'hidden' || getComputedStyle($(id)).display === 'none'); });
check('hud', 'use button names the action', async () => { /* go to shop.till */ return $('t-use').textContent.trim() === 'Order'; });
check('hud', 'use button dims with nothing to do', async () => { /* go to open street */ return $('t-use').classList.contains('idle'); });
check('hud', 'hit button says Break at glass', async () => { /* stand at a front pane */ return $('t-hit').textContent.trim() === 'Break'; });
```
`drain(promise)` steps frames (`toolkit.step(10)`) in a loop until the promise settles. Checks force the coarse layout with `document.body.classList.add('touch')` (see Step 3).

- [ ] **Step 2: Run it.** `python3 tools/serve.py`, open the printed URL, run `(await import('/tools/checks.js')).run('hud')`. Expected: all five `ok: false`.

- [ ] **Step 3: Implement**
  - `hold()`/`release()` add/remove `body.busy`.
  - CSS: touch rules key off `@media (pointer: coarse)` **and** `body.touch` (set once at start when `coarse`; checks set it by hand). `.busy .tbtn, .talking .tbtn { visibility: hidden; pointer-events: none; }`.
  - `#t-use`: 72px, bottom-right primary; `#t-hit` 60px; `#t-jump` 60px; cluster offsets use `env(safe-area-inset-bottom/right)`. `.tbtn.idle { opacity: .38 }`.
  - `place()` writes the verb into `#t-use`, toggles `idle`, writes `hitVerb()` into `#t-hit`. On touch `#prompt` is `display: none`; when `act[2]` (can drop), a second small button `#t-drop` ("Drop") appears above Use.
  - Buttons act on `pointerdown` with `e.preventDefault()`; `touch-action: none` on `.tbtn`.
  - `#credit` is hidden on touch during play.

- [ ] **Step 4: Add the Review Focus 1 check, then run the group**

```js
check('hud', 'button press does not cancel the stick', async () => { /* dispatch pointerdown(touch,id 1) on canvas left half, pointermove +40px, then pointerdown(touch,id 2) on #t-jump */ return $('stick').classList.contains('on') && toolkit.player.state.ground === false; });
```
Expected: all `hud` checks `ok: true`. (The jump in this check uses the existing `player.jump()`.)

- [ ] **Step 5: Commit** — `git add tools/checks.js src/main.js index.html && git commit -m "Buttons that know what they do, and get out of the way"`

---

### Task 2: Phone dialogue, top row, chat placement

**Files:**
- Modify: `index.html` (CSS for `#opts`, `#talk`, `#place`, `#chat`; new `<button class="tbtn" id="t-chat">`, `#chat-form`, `#chat-quick`), `src/main.js` (chat open/close, unread dot, quick phrases), `src/online.js` (`bubble`), `tools/checks.js`

**Interfaces:**
- Consumes: `body.touch`, `body.busy` from Task 1.
- Produces: `#t-chat` (44px, in the top-right cluster left of `#t-cam`), with class `unread` when a line arrived while chat was closed.

- [ ] **Step 1: Failing checks (`hud` group), each run at 390×844 and 844×390**

```js
check('hud', 'dialogue rows are one column, >= 48px, none overlap', ...);   // bounding boxes of #opts button
check('hud', 'subtitle sits above the choices', ...);                       // #talk bottom <= #opts top
check('hud', 'place chip clears online and clock', ...);                    // no rect intersection among #place,#online,#clock,#gear,#minimap
check('hud', 'chat control is outside the middle 60% of the screen height on touch', ...);
check('hud', 'chat field opens in the top third', ...);                     // after toolkit goes online stub: #chat-in rect.bottom < innerHeight/3
check('hud', 'nothing overlaps at 844x390', ...);                           // pairwise rects of every visible HUD control
```
Resize with `window.resizeTo` unavailable in a tab: the checks set `document.documentElement.style.width/height` on a wrapper is not reliable either, so run this group twice by hand at each viewport (browser device toolbar or Playwright `browser_resize`) and have the checks read `innerWidth/innerHeight`.

- [ ] **Step 2: Run at both sizes; expected all `ok: false`.**

- [ ] **Step 3: Implement (touch only unless noted)**
  - `#opts`: one column, full width minus 16px side padding, rows `min-height: 48px`, pinned above `env(safe-area-inset-bottom)`; `#talk` sits directly above it. A tap on a row says the line (existing click handler).
  - `#place`: on touch, `top` is the clock row + 44px, centred, `max-width: calc(100vw - 150px)` so it clears the minimap.
  - `#chat` on touch: `top` just under the minimap/stats, `left: 16px`, log capped at 3 lines; `#chat-open` and its keycap hidden. `#chat-in` when open: fixed, `top: 112px`, `left/right: 16px`. `#chat-go` on touch: same top slot, no keycap, text "Go online to chat".
  - Feed look on touch: `#chat-log p` has no background, `text-shadow: 0 1px 2px rgb(0 0 0 / .9)`, name in `#d9b8ff`, removed after 8 s (16 s stays on desktop).
  - Field: `<form id="chat-form">` wrapping `#chat-in` (`enterkeyhint="send"`, `font-size: 16px` so iOS does not zoom) and a 44px send button `#chat-send` (arrow icon). Under it `#chat-quick`: buttons for exactly `Domino's?`, `9th floor. Now.`, `Who took my mattress?`, `Where are you?`, `lol`, `Run.`; a tap sends that phrase and closes the field. A `pointerdown` on the canvas closes the field.
  - Bubbles over heads (phone and desktop): `online.js` gains `bubble(id, text)` that shows a DOM label projected above that player's head for 5 s (one per player, newest replaces); `onChat` passes the sender id; my own line shows over my own character. Labels are hidden when the head is behind the camera or further than 40 m. Checks: `bubble appears above the speaker and is gone after 5 s`, `quick phrase sends and closes`, `chat field font-size is 16px`.
  - `#t-chat` calls `openChat`; `chatLine` adds `unread` when the field is hidden and the line is not mine; opening clears it. Hidden while `busy`/`talking` like the other buttons.
  - Landscape: at `max-height: 480px` the minimap is 88px and the cluster moves in.

- [ ] **Step 4: Run at both sizes; expected all `ok: true`. Screenshot: conversation, counter, top row, chat open.**

- [ ] **Step 5: Commit** — `git commit -am "Dialogue, top row and chat laid out for a phone"`

---

### Task 3: Ceilings, then a real jump

**Files:**
- Modify: `src/interior.js` (new `ceilingAt`), `src/game.js` (`world.ceilingAt`, canopy as ground), `src/player.js` (jump state machine, head clamp), `src/figure.js` (`tuck` pose), `src/main.js` (jump release wiring, Drop interplay), `tools/checks.js`

**Interfaces:**
- Produces: `interior.ceilingAt(wx, wz, y): number` — the underside above feet height `y` in building space: `L.y + CH - 0.14` for the level of `y`; in the stairwell opening, the ceiling of the highest welled level; `Infinity` outside the footprint.
- Produces: `world.ceilingAt(x, z, y): number` — min of `interior.ceilingAt`, `shop.ceiling - 0.05` inside the shop, `2.7` under the entrance canopy (x within ±1.9 of `nyu.front[0]`, z from the facade to +1.1) when `y < 2.7`, and (Task 4) unbroken panes overhead; `Infinity` otherwise. `createWorld` gains a `canopy: [x0, z0, x1, z1, yBottom, yTop]` option (`2.7`, `2.8`); `groundAt` returns `2.8` on it when `y + 0.6 >= 2.8`.
- Produces: `player.jump()` (press) and `player.jumpEnd()` (release). State: `st.jumps` (air jumps used, 0 or 1), `st.coyote`, `st.buffer`, `st.tuck` (1→0), `st.noAir` (true during a scored Drop).
- Constants in player.js: `JUMP = 4.4`, `AIR_JUMP = 4.0`, `CUT = 2.0` (on release while rising, `vy = min(vy, CUT)`), `COYOTE = 0.12`, `BUFFER = 0.12`, `HEAD = 1.8`. `st.jumpV` stays the ground-jump speed (vending boosts multiply it) and defaults to `JUMP`.

- [ ] **Step 1: Failing checks (`jump` group).** Each drives frames with `toolkit.step` at 1/30 s and samples `player.pos.y` every frame.

```js
check('jump', 'held jump reaches 0.9–1.1 m', ...);            // street, press, never release
check('jump', 'tapped jump stays under 0.45 m', ...);         // press, jumpEnd() after 2 frames
check('jump', 'double jump adds height, third press does nothing', ...); // apex between 1.6 and 1.9 m outdoors
check('jump', 'air jump resets on landing', ...);
check('jump', 'coyote: jump 3 frames after walking off the canopy edge still fires', ...);
check('jump', 'buffer: press 3 frames before landing jumps on landing', ...);
check('jump', 'head never passes a ceiling on any level', async () => { for (const i of [-3,-2,-1,0,1,2,3,5,8]) { /* go to a clear spot on level i, double jump held, 60 frames */ if (maxHead > toolkit.interior.ceilingAt(x, z, y0) + 1e-3) return `level ${i}: ${maxHead}`; } return true; });
check('jump', 'level does not change during an indoor jump', ...);      // interior.levelOf constant over the jump
check('jump', 'head stops under the canopy and in Domino\'s', ...);
check('jump', 'camera stays out of solids during a double jump', ...);  // every frame: !world.solid(camera.position) on levels 0, 2, 5, in the lift lobby, in the shop; mode third and first
check('jump', 'jump does nothing when busy, lying, riding, or typing', ...);
check('jump', 'no air jump once a Drop has started', ...);              // leave a broken 5th-floor pane, press jump mid-fall, vy stays negative
check('jump', 'no building can be entered from the street at jump apex', ...); // walk + double jump into 40 sampled facades near spawn; inside(b.rings) never true
```

- [ ] **Step 2: Run; expected `ok: false` for all but possibly the last.**

- [ ] **Step 3: Implement `interior.ceilingAt` and `world.ceilingAt`, the canopy option in `createWorld`, and pass the canopy box from main.js.**

- [ ] **Step 4: Implement the jump in `player.js`.** In `update`, after `pos.y += st.vy * dt`: `const c = world.ceilingAt(pos.x, pos.z, pos.y); if (pos.y + HEAD > c) { pos.y = c - HEAD; if (st.vy > 0) st.vy = 0; }`. Do the same clamp after the horizontal move (walking under a lower ceiling mid-air must not lift the head through it: if the clamp would push the feet below ground, undo the horizontal move for this frame). `jump()` sets the buffer; the update consumes it when `ground || coyote > 0` (speed `st.jumpV`), else when `jumps < 1 && !noAir` (speed `AIR_JUMP`, `tuck = 1`). Keyboard: `keyup` of the jump key calls `jumpEnd()`. Touch: `#t-jump` `pointerdown` → `jump()`, `pointerup`/`pointercancel` → `jumpEnd()`.

- [ ] **Step 5: If the "no building can be entered" check fails,** drop the `pos.y > b.top - 0.2` skip in `world.collide` for any building whose `top - base < 2.2`.

- [ ] **Step 6: `figure.js` `pose`: `s.tuck` (0..1) pulls both knees up and arms in, blended over the `air` pose. main.js sets `player.state.noAir = !!drop` each frame.**

- [ ] **Step 7: Run `jump`; expected all `ok: true`. Run `hud` again; still green. Screenshot the apex of a double jump on level 5 in third and first person.**

- [ ] **Step 8: Commit** — `git commit -am "Ceilings, a higher jump, and a second one in the air"`

---

### Task 4: Windows as doorways

**Files:**
- Modify: `src/interior.js` (pane collision), `src/game.js` (`paneBoxes`, `ceilingAt` panes, `glass.smash`, `glass.opening`), `src/player.js` (mantle, crash-through hook), `src/main.js`, `tools/checks.js`

**Interfaces:**
- Consumes: `world.ceilingAt`, `st.ground`, `HEAD` from Task 3.
- Produces: pane rule used everywhere: an unbroken pane blocks a body whose span `[pos.y, pos.y + HEAD]` overlaps `[g.y0, g.y1]`; a pane with `g.y0 >= pos.y + HEAD` within 0.3 m in z acts as a ceiling at `g.y0`. The `!g.high` exception is removed.
- Produces: `glass.smash(g)` (shatter a given pane, same effects as a hit, no punch pose), `glass.opening(pos, fwd): pane | null` — a broken pane within 0.6 m ahead whose sill `g.y0` is between `pos.y + 0.45` and `pos.y + 1.2`.
- Produces: `player.state.mantle` — `{x, y, z, t}` while pulling through; `world.onPane(g)` callback slot the player calls on crash-through.
- Constants: `CRASH_SPEED = 6.0` m/s horizontal, airborne only; `MANTLE_TIME = 0.28` s.

- [ ] **Step 1: Failing checks (`glass` group)**

```js
check('glass', 'transom blocks while unbroken, even at jump apex in the open doorway', ...); // doors opened by card; double jump; head <= 2.62
check('glass', 'broken transom: double jump at the door mantles through', ...);              // ends inside or on the canopy, never embedded: world.solid(body samples) false every frame
check('glass', 'canopy is standable', ...);                                                   // after exiting the transom outward, pos.y ≈ 2.8 and ground === true
check('glass', 'every pane passes once broken', async () => { for (const g of toolkit.panes) { /* reset, smash(g), approach from inside at its level (from the street for level 0 and Domino\'s), walk/jump as needed */ } });
check('glass', 'running jump into unbroken glass breaks it and carries through', ...);        // speed >= 6, airborne; pane.broken, z crossed, glass.count + 1
check('glass', 'walking into glass does not break it', ...);
check('glass', 'crash-through on an upper floor starts a Drop', ...);                         // toolkit.drop() truthy
check('glass', 'mantle never fires into an unbroken pane or a wall', ...);
```

- [ ] **Step 2: Run; expected `ok: false`.**

- [ ] **Step 3: Implement the pane rule** in `interior.collide`, `paneBoxes()` (now takes `pos`), and `world.ceilingAt`.

- [ ] **Step 4: Implement mantle and crash-through** in `player.update`: before collision, if airborne and `glass.opening` → set `st.mantle` and ease position to `(same x clamped inside the opening by R, max(g.y0, groundAt beyond), 0.6 m past the pane)` with `noclip` for `MANTLE_TIME`, then clear `vy`. If airborne, horizontal speed ≥ `CRASH_SPEED`, and about to be pushed back by an unbroken pane → `world.onPane(g)` (main.js wires it to `glass.smash`) and skip the push this frame.

- [ ] **Step 5: Run `glass`, `jump`, `hud`; expected all green. Screenshot: mid-mantle at the transom, standing on the canopy, crash-through frame.**

- [ ] **Step 6: Commit** — `git commit -am "Every broken window is a way through"`

---

### Task 5: Hitting people

**Files:**
- Modify: `src/people.js` (target, hit, grudge, lines, stagger), `src/figure.js` (`flinch` pose), `src/vending.js` (hit), `src/main.js` (hit routing, bark, clerk ban), `index.html` (`.bark` CSS), `tools/checks.js`

**Interfaces:**
- Produces in `people`: `target(pos, fwd, level): person | null` (within 1.5 m, `dot > 0.25`, visible); `hit(p, ctx): string` (the bark; sets `p.grudge` and starts a stagger of 0.5 m that stops at walls via `interior.collide`); `witnesses(p, pos, level): { any: boolean, authority: person | null }` (others within 12 m on the level; authority roles `guard`, `rla`, `director`, nearest first, never `p` unless `p` is the only one).
- `ctx` gains `carrying` (already there) → with a mattress the bark comes from the `bonk` pool and no grudge is set.
- Grudge: `p.grudge` is an integer; set to `2` for `guard`, `director`, `prof`, `1` for everyone else. `greeting()` uses topic `grudge` while `p.grudge > 0`; `options()` puts topic `sorry` first; `reply(p, 'sorry')` decrements it. `LABEL.sorry = 'Apologise'`.
- New line pools in `R` for every role plus `any`: `hit`, `bonk`, `grudge`, `sorry`; `ASK.sorry`. At least 4 lines per role for `hit`. Use the spec's examples verbatim.
- Produces in main.js: `hitAnything(): 'person' | 'clerk' | 'glass' | 'bag' | 'vend' | null` replacing direct `glass.hit()` calls (key, mouse, `#t-hit`); `bark(who, text, voice)` shows `#talk` for 2.6 s under `body.bark` with no letterbox and no `busy`; `toolkit.hitAnything`, `toolkit.banUntil()`.
- Vending: one hit in six calls the machine's existing give path with a random can from its list and toasts `It gave up a can. You are not proud.`; otherwise toasts `It kept your dollar and your dignity.` Checks stub `Math.random`.
- Clerk: inside the shop within 1.9 m of `shop.staff` and facing it → bark `You're banned. For one hour.`; `banUntil = clock.hour + 1` (wraps at 24); `order()` while banned barks `Still banned. I have a clock.` and returns.

- [ ] **Step 1: Failing checks (`hit` group)**

```js
check('hit', 'a person in reach is hit before glass at the same distance', ...);
check('hit', 'hit returns a line from that role\'s pool and sets a grudge', ...);   // guard → grudge 2, peer → 1
check('hit', 'stagger never ends inside a wall', async () => { for (const p of toolkit.people.people) { /* face p from 4 sides, hit, step 30; interior.solid at p's world position false */ } });
check('hit', 'grudge greeting, Apologise offered first, apology clears it', ...);   // talk(p,[0,...]) heard[0] in R[role].grudge
check('hit', 'mattress bonk: bonk line, no grudge', ...);
check('hit', 'vending: free can one time in six', ...);                             // Math.random stubbed to 0.1 then 0.9
check('hit', 'clerk ban lasts one game hour and blocks ordering', ...);
check('hit', 'hit button reads Hit near a person', ...);
check('hit', 'bark does not set busy and clears after 2.6 s', ...);
check('hit', 'hitting does nothing while busy or talking', ...);
```

- [ ] **Step 2: Run; expected `ok: false`.**
- [ ] **Step 3: Implement `people.js` additions and the line pools.**
- [ ] **Step 4: Implement `hitAnything`, `bark`, the vending and clerk extras, `hitVerb` update, `.bark` CSS** (on touch the bark sits above the button cluster).
- [ ] **Step 5: Run `hit` and all earlier groups; expected green. Screenshot a bark on phone and desktop.**
- [ ] **Step 6: Commit** — `git commit -am "Hit someone and they have something to say about it"`

---

### Task 6: Heat: write-ups, confrontation, escort

**Files:**
- Create: `src/heat.js`
- Modify: `src/people.js` (`approach`, `chase`), `src/main.js` (`confront`, `escort`, wiring from hits and broken windows), `index.html` (`#stat-heat`), `tools/checks.js`

**Interfaces:**
- Consumes: `people.witnesses`, `people.hit`, `bark`, `hold/release`, `say`, `choose`, `tween`, `knockOut`'s fade.
- Produces: `createHeat({ onChange(n) }): { n, add(k), tick(dt), reset() }` — `n` clamps to 0..3; `tick` removes one write-up per 300 s of play with no `add`; `add` resets that timer.
- Produces in `people`: `approach(p, pos): Promise<boolean>` — walks `p` at 2.2 m/s to 1.2 m from `pos` using `interior.collide`, resolves `true` on arrival, `false` after 4 s or if `p.seated`/`p.wheelchair` (they do not move); `chase(p, getPos, getLevel): Promise<'caught' | 'lost'>` — follows at 5 m/s for 8 s, `caught` within 0.9 m, `lost` on timeout or level change; `p` walks home afterwards.
- Produces in main.js: `confront(auth, reason: 'hit' | 'glass', script?): Promise<string>` returning the outcome `sorry | believed | caught-lying | blamed | caught | lost`; `escort()`; `toolkit.heat`, `toolkit.confront`.
- Rules (from the spec, exact): witnessed hit → confrontation; `Apologise` +1; `Lie` 50% nothing / 50% +2; `Blame your roommate` works once per person (`p.blamed`), +0 the first time, offered no more after; `Run` → chase, caught +2, lost +0 and `auth.grudge = max(auth.grudge, 1)`. Hitting the guard: +3 at once. Hitting a professor: +2 before the confrontation's own result. A window broken with an authority within 12 m on the level: +1 and a bark, no conversation. At 3: `escort()`.
- `escort()`: fade as `knockOut`, drop anything held where it is, `spawn()`, re-shut the front doors (`g.broken = false; g.mesh.visible = true` for door panes), `heat.reset()`, `opts.escorts = (opts.escorts || 0) + 1; save()`, toast `Escorted out. That makes ${opts.escorts}.`
- One confrontation at a time: a `confronting` flag; hits during it are ignored (`busy` already blocks them).
- `#stats` gains ` · Write-ups <b id="stat-heat"></b>` rendered as `▮`/`▯` × 3, shown once `n > 0` has ever happened.

- [ ] **Step 1: Failing checks (`heat` group)**

```js
check('heat', 'counter clamps to 3 and fades one per 300 s', ...);                  // heat.tick(301)
check('heat', 'unwitnessed hit: grudge, no write-up, no confrontation', ...);       // remove others from range first
check('heat', 'witnessed hit, apologise: exactly one write-up', ...);               // confront(auth,'hit',[0])
check('heat', 'lie: 0 or 2 by the coin', ...);                                      // Math.random stubbed both ways
check('heat', 'blame works once per person', ...);
check('heat', 'run then caught: +2; run then leave the level: lost', ...);
check('heat', 'guard: three at once and an escort', ...);                           // ends on L Street, doors shut, heat 0, opts.escorts + 1, busy false
check('heat', 'window in sight of an RLA: +1, no conversation', ...);
check('heat', 'ten hits in one second: one confrontation, n <= 3, one escort at most', ...);
check('heat', 'seated guard confronts from the desk without moving', ...);
check('heat', 'player leaves by window during the approach: busy clears, nobody inside a wall', ...);
check('heat', 'chaser never passes through a wall and returns home', ...);          // sample interior.solid at chaser every frame
check('heat', 'old save without escorts loads', ...);
```

- [ ] **Step 2: Run; expected `ok: false`.**
- [ ] **Step 3: Implement `src/heat.js`.**
- [ ] **Step 4: Implement `people.approach` and `people.chase`.** A chased or approaching person is excluded from `people.collide` pushing the player through a wall: collide resolves the person, not the player, when the player is against a wall.
- [ ] **Step 5: Implement `confront` and `escort` in main.js and wire them from `hitAnything` and `createGlass`'s `onBreak`.** Confrontation lines: pools `confront`, `believed`, `caughtLying`, `blamed`, `caught` for `guard`, `rla`, `director`, and `any`, in the existing voice.
- [ ] **Step 6: Run every group; expected all green. Screenshot a confrontation and the escort toast on phone and desktop.**
- [ ] **Step 7: Commit** — `git commit -am "Write-ups, being confronted, and being walked out"`

---

### Task 7: Clipping sweep and both-platform pass

**Files:**
- Modify: `tools/checks.js` (group `sweep`), anything the sweep finds

- [ ] **Step 1: Add the sweep.** For every level, a 1 m grid of standable points (not `interior.solid`): go there, double jump held, and for 70 frames assert: head ≤ `world.ceilingAt`, level unchanged, body sample points (feet, hips, head) not `interior.solid`, camera not solid in third and first person. Outdoors: the same along the NYU facade, under the canopy, under the balcony, along the Domino's front, and beside 20 parked cars. Report every failing point with its coordinates.
- [ ] **Step 2: Run; fix each failure at its source (a missing ceiling box, a pane edge), never by lowering the jump. Re-run until `ok: true`.**
- [ ] **Step 3: Desktop pass with keys and mouse:** play, talk (number keys), order, elevator, break, hit a person, get confronted, double jump (Space twice), rebind Jump and repeat, chat with Enter. Confirm the desktop layout matches `main` apart from the new stats text.
- [ ] **Step 4: Phone pass at 390×844 and 844×390 with touch emulation:** the same list by buttons. Run every check group at both sizes.
- [ ] **Step 5: `toolkit.bench(60)` before and after on the street and on level 5; median frame time within 5% of `main`.**
- [ ] **Step 6: Commit** — `git commit -am "Clipping sweep across every floor"`. Report what only a real iPhone can confirm (thumb reach, Safari toolbar, keyboard behaviour for chat).
