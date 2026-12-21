# Something to do in every room, and people worth walking up to

Date: 2026-12-21. Approved by Linhua in conversation ("I want", with the high-five changed to a fist bump).

## Why
Linhua's standing rule: every room in the building has at least one thing the player can do, now and for rooms added
later, and everyone the player meets is interactable. Playful, and still right for a school building. The player is
free to ignore all of it.

## Goals
- Every named room has at least one interaction, reachable with the Use button (which names it) and with the E key.
- Professors wait in their own classrooms: Dr. Volpe in B109 (International Economics, the elective), Professor Sam in
  B205 (Writing as Exploration), Dr. Cheng (Global Works) and Dr. Rubin (Arts and Culture) in the 3rd-floor classroom.
  They are nowhere else.
- Everyone's name shows over their head when the player is near.
- A friendly action beside Talk and Hit: a fist bump for students, a wave for staff and professors.
- A check that fails when a room has nothing to do in it, so the rule holds for rooms added later.

## Non-goals
Shared state between online players; new rooms; saving room state between visits (except the GPA).

## Anti-goals
Anything that clips, blocks a doorway, or leaves the player stuck in a panel. Anything not fit for a school hallway.

## Approaches
1. **One table of spots and a handful of reusable mechanics (chosen).** `src/rooms.js` lists every spot (floor, place,
   verb, what happens). Five mechanics cover almost all of them: a line or two with someone reacting; a professor's
   question; a timing game; a gathering (people walk over, then go home); a timer you come back to. Adding a room later
   means adding a row.
2. A bespoke mini-game per room: richer, far more code, and the rule would be expensive to keep.
3. Only signs and toasts: cheap, but nobody else in the room would ever react, which is the point of the request.

## The rooms (as approved)
B3: ping-pong rally; a printer that jams until hit; start a wash and come back for it; the free-supplies shelf; sniff
the stinky corner; wash your hands. B2: sit in on Sam's class; write on the whiteboards of B201, B202, B206; play the
piano; the staff coffee machine; the water fountain (drink, or splash whoever is beside you). B1: Dr. Volpe's pop quiz;
take the stage in the auditorium; start a study group in the open space. 1st: ring the desk bell; collect a care
package at the mail desk; sit and people-watch in the lobby; the vending room is enough as it is. 2nd: knock on office
doors; book the meeting room, then spin a chair. 3rd: sit in with Dr. Cheng or Dr. Rubin; read in the reading room,
or test the microphone and get shushed; sign up for an event on the landing. Dorm floors: nap on a bed; microwave
popcorn in the common room and the floor turns up; play the Switch in the lounge; knock on the RLA's door. 9th: build
a mattress fort, and meet the roommate who keeps going up there. Hallways get a notice board.

## Builder's calls (not Linhua's)
- The friendly action and the nap use a second small button beside Use (key G), so Use keeps its one meaning.
- Class questions feed a GPA shown in the tallies and kept between visits.
- The staff coffee and the fourth ring of the desk bell can cost a write-up.
- Whiteboard writing is reported in words (the board's texture does not change).
- Toilets get "wash your hands"; the stair gets an echo.
- The classroom boards on B2 that named Global Works, Arts and Culture and the elective are reworded, since those
  classes now meet only where Linhua said.
