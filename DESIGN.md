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

## Status
Built: downtown from OpenStreetMap, the building's exterior, the Domino's storefront, day/night and shadows,
character and cameras, breakable street-level glass, title and settings, touch controls.
Waiting on the student: floor plans and details for every floor, and what is on the 9th floor.
