# Campus life: phone, jobs, wanted level, wheels, earbuds, reputation, a school day, pranks

Date: 2026-12-21. Linhua chose features 1, 2, 3, 5, 6, 7, 9 and 10 from the options offered (not 4 money, 8 street life, 11 online games).

## Why
"More like GTA 6, but real world and in an appropriate school environment." The building has things to do in every
room; this gives the player a reason to move between them, and a memory of how they have behaved.

## What gets built (one module, `src/life.js`, plus small hooks)
1. **Phone.** A button and a key open it: Messages (from Mom, your roommate, RLAs, professors, Housing, written in
   response to what you do), Jobs, Day (the schedule), People (reputation), Apps (music, camera, Domino's delivery to
   the lobby, the Metro home, the map). An unread dot.
2. **Jobs.** Errands people send you: get to class, bring a pizza to a named student's room while it is hot, get a
   mattress to the 9th without an RLA seeing it, print Sam's handout, find your roommate. One at a time, an objective
   line on screen, a dot on the minimap, a reward in reputation.
3. **Wanted level.** Write-ups show as stars. At two stars an RLA or the director who sees you comes for you without
   being hit first. Stay out of their sight for 40 seconds and a star goes.
5. **Wheels.** Two scooters on L Street (stand, not pedal; faster than the bikes). A Metro sign for fast travel to the
   named squares, and a ride home from the phone.
6. **Earbuds.** Three stations made in the browser: lo-fi, go-go (it is DC), strings.
7. **Reputation.** Students, staff and professors each keep a view of you (−5 to +5) that moves with hits, fist bumps,
   grades, popcorn, pranks and jobs. It changes how they greet you, and each has a perk at +3: staff let the first
   write-up of the day go, professors turn a failing answer into a B, students never leave you hanging.
9. **A school day.** Four classes at fixed hours with a bell fifteen minutes before. Sitting in on time counts;
   missing one costs a grade and gets you an email. A report card at 22:00.
10. **Pranks.** Fill a water balloon at any basin or the fountain and throw it; stick a note in the dorm lobby; swap
    the room signs on a dorm floor. Each can be seen by someone who minds.

## Builder's calls
Rewards are reputation, not money (money was not chosen). Skateboards and bikeshare docks are left out: the scooters
and the existing bike rack cover it. A missed class counts as a 1.0 in the GPA. The report card slides in and out by
itself rather than stopping the game.
