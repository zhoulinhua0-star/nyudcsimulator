# NYU DC Simulator

Walk around NYU Washington, DC (1307 L Street NW) and the downtown around it, in your browser.

**Play:** https://zhoulinhua0-star.github.io/nyudcsimulator/

This is an unofficial student project. It is not affiliated with or endorsed by New York University, and the
Domino's sign is there because there is a Domino's across the street.

## Controls

WASD or arrows to move, Shift to run, Space to jump, E to use doors, elevators and mattresses, F or click to hit,
V to switch camera, Esc for the menu.
On a phone: drag the left side to walk, the right side to look.

## Run it locally

```sh
python3 tools/serve.py 5390     # then open http://127.0.0.1:5390/
```

Plain ES modules and three.js from a pinned CDN; there is no build step. `tools/fetch_campus.py` re-downloads the
map (`data/nyudc.json`). `DESIGN.md` records what the simulator is meant to be.

## Credits and licences

- Map data © OpenStreetMap contributors, Open Database License (ODbL). `data/nyudc.json` is a derived database and
  is also ODbL.
- Built on the campus toolkit from stanfordsimulator.com (MIT, see `LICENSE-toolkit`).
- three.js (MIT).
