// heat.js: how much trouble you are in. Write-ups, 0 to 3. Things that are seen add to it; five quiet minutes take one
// away; at three you are walked out of the building (main.js does the walking). Nothing here knows who saw what.
export function createHeat({ onChange } = {}) {
  let n = 0, quiet = 0;
  const set = v => { v = Math.max(0, Math.min(3, v)); if (v !== n) { n = v; onChange?.(n); } };
  return {
    muted: false, // the game's own checks switch write-ups off while they break things in front of the guard
    get n() { return n; },
    add(k) { if (this.muted) return n; quiet = 0; set(n + k); return n; },
    tick(dt) { if (!n) return; quiet += dt; if (quiet >= 300) { quiet = 0; set(n - 1); } },
    cool() { quiet = 0; set(n - 1); }, // one star gone: they have stopped looking
    reset() { quiet = 0; set(0); },
  };
}
