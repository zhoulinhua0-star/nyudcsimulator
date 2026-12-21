# NYU DC Simulator: design

Answers from the student who asked for it (a first-year in the Liberal Studies Core at NYU Washington, DC), then how
they are read. Every phase checks against this file.

## Campus and bounds
NYU Washington, DC is one building: the academic centre at 1307 L Street NW. The world is that building plus the
downtown around it: a 600 m radius centred on 38.9038, -77.0303 (bbox 38.898374, -77.037226, 38.909226, -77.023374),
which reaches Franklin Square, McPherson Square, Thomas Circle and the north edge of the White House grounds.
The building is OpenStreetMap way 1316393025, an 18 m by 32 m mid-block footprint on the north side of L Street.

## Most important places, most important first
1. 1307 L Street itself, "as detailed as possible", inside and out. First floor and third floor are recognised first.
2. The Domino's across the street ("straight across"). The map data does not label it; it is placed on the east end
   of the building facing the entrance (way 48056833) until confirmed.

## The building, as described
- Who lives there: staff, professors and guards; first-years in the Liberal Studies Core; upperclassmen (third-years).
- B3: an entertainment room (ping-pong table, a place to box, a printer) with a common room beside it; opposite them
  the men's and women's toilets and, "most importantly", the laundry room.
- B2, B1: classrooms. A staircase connects the ground floor down to B1.
- 1st floor: "not much here besides vending machines", plus that staircase.
- 2nd, 3rd: classrooms. The 3rd floor is where activities happen: a meeting room and a big classroom for Global
  Liberal Studies.
- 4th, 5th: dorms for upperclassmen. 6th to 8th: dorms for first-years.
- 9th: vacant, nobody is allowed up there, a roommate goes anyway. To be depicted, "it is going to be very funny".

Floor plans, room layouts and the 9th floor's contents are coming from the student. **The interior is not built until
they arrive.** Until then the building has its real exterior and a stand-in lobby visible through the glass.

## Look and feel
> "I want this to look and feel as real as possible, like GTA 6, an actual real game. Give me your best work so it
> feels authentic. There can't be issues like clipping and all those stupid, unreal-looking glitches."

Also: refer to the style of stanfordsimulator.com for the title and menus, and "make each button responsive and
comfortable, and make every animation and transition as smooth and comfortable as possible".

Reading (chosen by the student from options): realistic day and night.
- Real-world colours, not a pastel model: limestone #cbc2b0, precast #d6d0c2, brick #a8573f, office glass #3c5266,
  asphalt #4b4d51, pavement #a9aaa8, NYU violet #57068c for the building's signs and the character's hoodie.
- One sun with cast shadows, a 24-hour clock (a day in 20 minutes), lit windows, street lamps and stars at night.
- The curtain wall's frosted glass fins glow at night, as the real ones do.
- UI: a title over a slow flyover of the building, wide-tracked capitals, glass pill buttons, in one typeface
  (Avenir Next / Futura stack) and one text colour with hierarchy by opacity. Violet is the only accent.
- A browser cannot reach GTA 6 fidelity; the target is "reads as a real place, nothing clips, nothing pops".

## What the player does
Walk the downtown and, above all, walk inside the building. Break windows "as much as they want, just like GTA".
Camera: automatic (third person outside, first person where there is no room), with third or first person
selectable at any time.

## Only at NYU DC (signature mechanics, to build with the interior)
- Stealing mattresses.
- The forbidden 9th floor.
- Jokes about the three core classes: Global Works, Arts and Culture, Writing as Exploration, plus the one elective.

## Devices and host
Phones too. Hosted free on GitHub Pages for now; a proper domain later.

## Interior, as built from the student's walkthrough and dorm sketch
Orientation worked out from the descriptions: the two elevators are on the east wall and open west, so "left out of
the elevator" is the L Street side (the 3rd-floor balcony faces the Domino's). A spiral stair with rectangular treads
in the south-west links B2, B1, the 1st and the 2nd floor only.
- B3: entertainment room straight ahead (beanbags left, ping-pong centre, the bag at the back, big printer and the
  stinky junk corner on the right); hallway to the right with the mailroom ("condom room": wall of steel mailboxes,
  free supplies, key return), bathrooms opposite, laundry at the end on the right (three washers, dryers stacked,
  the table of pods and abandoned clothes).
- B2: B205 (Writing as Exploration) facing the elevator, classrooms on the street side, the covered piano on the way
  to the stair, the water fountain round two lefts, alumni photos and the staff room to the right.
- B1: open space with a table, the tiered auditorium on the right (cinema seats with tablet arms, speaker at the
  bottom), the narrow hallway with bathrooms on its right and B109 at the end.
- 1st: card swipe at the door, guard station on the right, tables and a couch, the two elevators, the mail desk
  ahead, the vending room through the door at the back, the stair on the left.
- 2nd: a ring corridor round a block of staff offices with offices outside it too, alumni photos, a small counter,
  and the meeting room (big table, big TV) on the street side.
- 3rd: left to the reading room (seminar table, a seat and small desk each, lectern with mic, whiteboard, glass to
  the balcony: break it and walk out); right to the hallway with bathrooms on the right and the classroom on the
  left, rows of tables facing a teacher who faces the street.
- 4th to 8th: the U-shaped dorm floor from the sketch. Lounge in the middle (Mac and TV with a Switch on the left,
  beanbags ahead, table in the middle, chairs on the right), common room, RLA room, dorm rooms 1 to 5 (2, 3 and 5
  are suites of two double bedrooms, 4 is a single).
- 9th: a closed, stripped floor with a stash of mattresses. A placeholder until the student says what is really there.

Vending room: four machines (Coca-Cola, Pepsi, Red Bull, snacks). Press E, pick an item, it drops into the tray and
you take it; sodas and Red Bull give a short speed boost. Names only, no logos.
Elevators: the doors slide open, the player walks in, the doors close, the floor is chosen from inside the car
(third-person view from the back corner, or first-person), the car rides, the doors open and the player walks out.

Bedrooms (from the student's photos): navy vinyl mattresses on metal spring frames, two-drawer wooden nightstands
under the far wall, a desk with a tall hutch lit under its shelf, mesh chairs, wooden wardrobes by the door, a grey
fabric panel behind each bed, a rug, a laundry basket; each suite has a kitchenette (counter, microwave, mini fridge,
two pans on the wall). Roommates' own belongings and the people in the photos are not reproduced.
Drinks and snacks: buying puts the item in hand; Q (or the on-screen button) drinks or eats it with an animation, and
the effect starts then.
People: the guard, five staff in spots that change each visit, an RLA on every dorm floor, and three professors the
student named (Dr. Cheng, Professor Sam, Dr. Rubin, who uses a wheelchair). E starts a conversation; the player picks
their own line from three topics and a goodbye; replies are assembled at random from mood, role and topic and react to
the hour, a carried mattress and broken windows. All lines are school-appropriate, and the professors' lines stay
neutral and kind. They are real people on a public site: check they are happy to be in it.

Conversation staging: no dialogue box. A letterbox closes in, the HUD fades, the camera sits over the shoulder and
pushes in slowly; lines appear as centred subtitles word by word with a soft voice murmur; choices are a short stack
of one- or two-word prompts with ringed key glyphs at the lower right (the convention Rockstar's games use), and
highlighting one previews the full line you would say.

Character model: everyone is built from one rounded, smooth-shaded figure with a hooded torso, a head with hair
styles, arms that bend at the elbow and legs that bend at the knee (src/figure.js). Still procedural low-poly, in
the manner of the Stanford simulator's character, not a sculpted GTA model.
The street: bikes in a rack by the door (E to ride, W to pedal, Shift faster, F bell, E off; bikes stay outside),
people walking both pavements of L Street, and two neighbours with a tent on the south side, shown plainly.
City sound outside (traffic bed, passing sirens, horns, voices), all synthesised; silent inside the building and
nearly so inside the Domino's.
Domino's: the east bay is an open doorway into a real room (counter, ovens, menu board, tables, a clerk). E at the
counter orders through the same staged conversation; the food goes in hand and Q eats it.
Ms. Drame, the academic advisor, is on the 2nd floor by the counter: warm, and on the student's side.

Polish pass: 4096 shadow map over a tighter area, drifting clouds, facades with reflective glass, glazing bars,
sills, blinds and a shop fascia at street level, walls darkening toward the pavement, paving joints and asphalt
grain drawn in the ground shader, broken centre lines on the wider streets, about 400 parked cars (solid), a light
film grade and vignette, and desktops rendering at 1.5x or more.
Physics, to real numbers: gravity 9.81 m/s2, a jump of about half a metre, momentum kept in the air, landings that
buckle the knees and slow you (a fall of several storeys knocks you out and you come round on L Street). The bike
accelerates at about 2 m/s2, brakes at about 6, coasts down slowly, turns only as fast as grip allows and leans
by the angle that turn needs; hit something fast and you come off. Left alone while moving it rolls on, steers into
its lean, and falls over.
Mr. Charles Anderson, head of staff, walks the 2nd floor: student activities and their money go through him, and
his answers about funding and events come back at random as approved, conditional or denied.

Classmates: six students around the building plus Linhua Zhou (the student who asked for this, by their own
choice) in the 6th-floor lounge. They talk like students; goodbyes are "See ya" and "You too".
Character editor (title screen): name, body, hoodie or shirt, hair style and colour, skin, clothing colour; saved
in the browser.
Online play ("Play online", opt-in): no server. Browsers find each other through public relays and connect directly
(WebRTC via trystero), so players can see each other's IP address. Shared: name, look, position. Not shared: the
world's state (mattresses, glass). Incoming looks and names are sanitised.
The street is busier: about 620 parked cars and 90 moving ones nearest the building (they brake for the player
and for each other), one police car with a light bar and a siren that grows with distance, 26 passers-by, and more
tents and bedding along the block, shown plainly.

HUD: a round minimap that turns with the camera (click it or press M for the full map), a gear button, and a
settings panel in four tabs: Controls (every key listed and rebindable; a key already in use swaps), Display,
Sound, Online (status, go online or leave). Campus chat (Enter) reaches everyone online and shows as a line in the
log and a bubble over the speaker; offline it offers to connect. Chat text is length-limited and always rendered as
plain text.

The Mattress Drop (chosen by the student over an incident report or a hoodie glide): nobody dies. Leave by a
window and the fall runs in slow motion with a tumble. Land on mattresses (carried, or thrown down first; a bigger
pile bounces you higher) and you bounce; land on the pavement and you lie there, get up, and limp for a few
seconds. A scorecard slides in with three judges (height, style, landing), a total, a verdict and a personal best.
Mattresses, lots of them: about 130 in the building, including a stash of forty-odd on the 9th floor in piles and
stood against the walls, and spares propped in the dorm common rooms, as in the student's photos. They stack flat
on each other, and a mattress thrown through a broken window falls to the street and clears the balcony.
A broken Domino's window can be stepped through.
Carrying a mattress: next to an empty bed frame, E puts it back on the bed (any mattress, any empty frame) and R
drops it where you stand; elsewhere E puts it down, never into a wall or furniture. The 9th floor is where the
mattresses come from: every one taken from its stash is replaced a moment later, so the supply is infinite.

Mechanics built: breakable glass on every street-front pane (break out of a dorm room and you fall to L Street),
mattresses you can carry anywhere, the punching bag, elevators to every floor.
Left out on purpose: instructors' names on whiteboards (real people, public site). Course names only.

## Status
Built: downtown, the building inside and out (12 levels), the Domino's storefront, day/night and shadows, character
and cameras, glass, mattresses, elevators, the spiral stair, title and settings, touch controls.
Waiting on the student: what is on the 9th floor; corrections after walking through it.
