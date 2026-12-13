// Seeded randomness so a ?seed= run (and every screenshot) is reproducible.

export function makeRng(seed) {
  let state = (seed >>> 0) || 1;
  return function next() {
    // mulberry32: tiny, fast, good enough for fish.
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function range(rng, lo, hi) {
  return lo + rng() * (hi - lo);
}

export function pick(rng, list) {
  return list[Math.min(list.length - 1, Math.floor(rng() * list.length))];
}

export function clamp(value, lo, hi) {
  return Math.max(lo, Math.min(hi, value));
}

// Weighted pick: entries are [value, weight] pairs.
export function pickWeighted(rng, pairs) {
  const total = pairs.reduce((sum, [, w]) => sum + w, 0);
  let roll = rng() * total;
  for (const [value, weight] of pairs) {
    roll -= weight;
    if (roll <= 0) return value;
  }
  return pairs[pairs.length - 1][0];
}
