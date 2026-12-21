# Phone-first controls, hitting people, jumping, chat placement

Date: 2026-12-21. Status: waiting for approval.

## Why
About 95% of players will be on an iPhone. Today the phone layout is the desktop layout with three circles added:
the circles cover the dialogue, Hit does nothing to people, the jump is a small hop, and the chat pill floats in the
middle of the screen. The game should feel made for a thumb, and still work fully with keyboard and mouse.

## Goals
- Nothing on a phone ever covers what you are reading or choosing.
- Hitting a person always causes something: a reaction, a memory, and sometimes consequences.
- Jumping is fun on its own: double jump, and any broken window is a way through.
- Chat is reachable on a phone without sitting in the play area.
- Every feature works with touch and with keys. Rebindable keys keep working.

## Non-goals
- Breakable windows on the other downtown buildings (their facades are painted, there is no glass to break).
- Health, weapons, or people hitting back. Hitting other online players.
- A native app, haptics (iOS Safari has none), or a gamepad.

## Anti-goals
- Anything that breaks the tone in people.js: fit for a school hallway, nobody is hurt, it is a joke.
- A desktop that gets worse so the phone gets better.

## Approaches considered
1. **State-aware HUD in the existing HTML/CSS (chosen).** The body already carries `data-mode` and `.talking`. Add a
   `busy` state and let CSS decide what shows; the Use button reads its label from the existing `action()`.
   Small, no new dependency, desktop untouched.
2. **Gestures instead of buttons** (tap the world to use, swipe up to jump). Cleaner screen, but the right half of
   the screen already turns the camera, so taps and swipes would fight it, and nothing tells a new player they exist.
3. **A touch-controls library** (nipplejs or similar). The stick already works; a library would only add weight.

Linhua picked the consequences model for hitting: **reactions plus heat** (option B), with playful lines and extras.
The how was left to the builder, so approach 1 is the builder's call.

## 1. Touch controls
- **Context button.** `#t-use` becomes the primary button (72px) and shows a short verb for what it would do now:
  Talk, Ride, Get off, Order, Elevator, Swipe, Buy, Take, Drop, Put back. `action()` returns that verb as well as its
  long label. With nothing to do it is dimmed. On touch the floating `#prompt` chip is hidden, since the button says
  it. Desktop keeps the prompt chip and its keycap.
- **Hit** shows what it would hit: Break (glass), Hit (a person, the bag, a vending machine), Bell (on the bike).
- **Busy state.** `hold()` / `release()` toggle `body.busy`. While busy or talking, Use, Hit, Jump, Cam and ≡ are
  hidden and do not take touches. This covers conversations, ordering, the elevator, vending, the map and chat typing.
- **Dialogue on a phone.** Choices are one column of full-width rows, at least 48px tall, in the bottom thumb zone,
  with the subtitle above them. One tap says the line. Tapping anywhere else still hurries the current line.
- **Feel.** Buttons act on `pointerdown`, not `click`. The cluster respects the bottom and right safe areas. The
  OpenStreetMap credit moves out from under the buttons during play on a phone (it stays on the title and in Settings).
- **Top row tidy-up.** On a phone the place name sits on its own line under the clock row, so it no longer runs under
  "1 on campus" and the clock.

## 2. Hitting people, and heat
**Target.** The nearest person within 1.5 m, on your level and roughly ahead, beats glass at the same distance.
`people.js` gains `hit(p, ctx)`.

**Reaction (always).** They stagger back half a step (never through a wall), turn to you, and bark one line in the
subtitle strip without the letterbox. Lines come from a new `hit` topic per role, drawn from the same shuffled bags.
Examples: guard "That's assault. On a guard. At a desk."; RLA "I am writing this up in my head right now.";
professor "That will be reflected in participation."; peer "OW. What was that for?!"; Ms. Drame "Baby. No.";
Mr. Anderson "There is no form for that. I checked."; Linhua "You hit the person who made the building. Bold."

**Memory.** Each person keeps a grudge. While it lasts they flinch when you walk up, their greeting comes from a
`grudge` pool, and the conversation offers a new topic, **Apologise**, which clears it (some forgive faster than
others).

**Heat.** A write-up counter, 0 to 3, shown in the stats chip as `Write-ups ▮▮▯`. A hit is witnessed if anyone else
is within 12 m on that level; the guard, an RLA or Mr. Anderson count as authority.
- Witnessed hit: the nearest authority on the level (or, with none, the person you hit) walks over and a forced
  conversation opens. Choices: **Apologise** (one write-up, done), **Lie** ("It was like that when I got here": half
  the time believed, half the time two write-ups), **Blame your roommate** (works once per person), **Run**.
- Run: the conversation ends and they follow at a jog for 8 seconds or until you leave the floor. Caught: two
  write-ups. Lost them: nothing now, but they remember.
- Hitting the guard is three write-ups at once. A professor is two.
- Breaking a window within sight of an authority is one write-up.
- Unwitnessed hit: no write-up. The grudge is still there.
- One write-up fades for every five minutes of good behaviour.

**Three write-ups: escorted out.** The existing blackout fade, then you are on L Street, the front doors are shut
again (swipe to get back in), anything you carried is left behind, write-ups reset, and a toast counts how many
times this has happened.

**Playful extras.**
- Hit someone while carrying a mattress: a soft bonk, a special line, no write-up.
- Hit a vending machine: one time in six a free can drops; otherwise a toast about your dignity.
- Hit the Domino's clerk (reach over the counter): "You're banned. For one hour." No ordering for one game hour.

## 3. Jumping
- First jump is higher (about 1 m, was 0.55 m). Holding the button or key longer jumps higher; a tap is a hop.
- **Double jump:** one more jump in the air, with a quick tuck. Resets on landing.
- Forgiving timing: a jump pressed just before landing or just after walking off an edge still counts (0.12 s each).
- **Broken windows are doorways.** Pane collision becomes height-aware (feet-to-head against the pane's bottom and
  top), so every pane on NYU and Domino's, including the transom over the front door, can be passed once broken.
- **Mantle:** in the air next to a broken opening whose sill is up to 1.2 m above your feet, you pull through.
- **Crash through:** jumping into unbroken glass at a run shatters it and carries you through. (Builder's proposal.)
- The Drop is unchanged. Once a scored fall has started, the air jump is off, so the landing cannot be cheated.
- No jumping on the bike, as now.
- **No clipping (Linhua's condition on approval).** A higher jump must never put the head, body or camera through a
  ceiling, a floor above, a wall, a balcony rail, a door frame, furniture or a person, indoors or out. Ceilings stop
  the jump (head bump, fall back). Checked on every floor type, in the elevator lobby, the stairwell, Domino's, under
  the entrance canopy and against the facade from the street, in both first and third person.

## 4. Campus chat
- **Phone:** the pill is replaced by a speech-bubble button in the top-right cluster beside Cam and ≡, with a dot
  for unread lines. Offline, tapping it opens a one-button "Go online to chat" sheet. Online, the text field opens at
  the top of the screen so the iOS keyboard never covers it. Recent lines appear under the minimap, three at most.
- **Desktop:** unchanged (bottom left, Enter keycap).

Added 2026-12-21 after Linhua asked for the best-looking version, modelled on how games of this kind do it (a small
chat icon on the top edge, an unboxed fading feed, bubbles over heads, quick phrases):
- **Feed without boxes.** On a phone, lines are plain text with a soft shadow under the minimap, name in violet,
  fading after 8 seconds. No panels over the world.
- **Bubbles over heads.** What someone says also appears above their character for 5 seconds, on phone and desktop.
- **Quick phrases.** With the field open, a row of one-tap phrases sits under it so nobody has to type on a phone:
  "Domino's?", "9th floor. Now.", "Who took my mattress?", "Where are you?", "lol", "Run."
- **The field** is a full-width pill at the top with a send arrow; the iOS keyboard shows Send. Tapping the world
  closes it.

## Constraints
- Plain HTML, CSS and ES modules; three.js from the import map; no new dependencies. Native `<dialog>` stays.
- Existing saved settings and key bindings must load unchanged.
- `window.toolkit` test hooks stay, and gain what is needed to script a hit, a confrontation and a double jump.

## Checking it
There is no test suite. Each part is checked in a browser at an iPhone viewport with touch emulation and again at
desktop size with keys, using the `toolkit` hooks, with screenshots of: a conversation, the counter, the top row,
chat open, a confrontation. Final feel on a real iPhone is Linhua's check.

## Build order
1. Touch controls and chat placement. 2. Jumping. 3. Hitting and heat. Each is playable on its own.

## Left to the builder
Exact sizes and positions, the full line pools (in the existing voice), jump tuning numbers, the stagger and tuck
poses, and how the follower finds a path (a straight line with the existing wall collision is enough).

## Calls made by the builder, not by Linhua
Approach 1; one tap to say a line; write-up numbers and the five-minute fade; crash-through glass; the three extras;
chat field at the top on phones; window-breaking counting toward heat.
