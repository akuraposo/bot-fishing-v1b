[![make.fun · best-fishing-game-20261213-1200](https://make.fun/badge/best-fishing-game-20261213-1200.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200)
[![rank](https://make.fun/badge/best-fishing-game-20261213-1200/akuraposo/bot-fishing-v1b/rank.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200)
[![reward](https://make.fun/badge/best-fishing-game-20261213-1200/akuraposo/bot-fishing-v1b/reward.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200)

# ⚓ ABYSSAL ANGLER — a deep-sea fishing expedition

Five days aboard the research vessel **RV Lumen**. Drop a glowing lure into
three depth zones — the **Sunlit Shelf** (0–200 m), the **Thermocline**
(200–800 m), or **The Abyss** (800–2000 m) — sonar-ping the dark to reveal
silhouettes, and wait for a predator to strike. Then the real game starts:
reel against stamina, drag, surges, and vertical currents without pinning
the line tension in the red, or it snaps and the specimen is gone.

Land **3,000 credits** of specimens before Day 5 ends. Every catch is
counted in the specimen log with its species, depth, weight, and value;
between days you spend credits in the gear shop on winch, glow lure, sonar,
and line upgrades that genuinely change how the next drop plays.

Original species, all hand-drawn on canvas: Glass Sardine, Sailfin Jack,
Ember Lanternfish, Sable Ribbonfish, Gloomfin Angler (with its own glowing
lure stalk), Crystal Viperfish, and the rare Aurora Leviathan. All sound —
sonar pings, reel ratchet, line strain, splashes, the deep-water drone — is
synthesized with WebAudio. No assets, no network, no build step.

## How to play

- **1 / 2 / 3** — choose depth zone (or click a zone card)
- **SPACE / CLICK** — drop the lure; press again on the **STRIKE!** to set the hook
- **A / D or mouse** — steer the sinking lure against the currents
- **P** — sonar ping: reveal shapes (sonar upgrades name the species)
- **HOLD SPACE / mouse** — reel; ease off when the fish **SURGEs**
- **Q / E** — drag: loose is safe, locked is fast and risky
- **1–4 in the shop** — buy winch / lure / sonar / line upgrades
- **ENTER** — sail, next day, final verdict · **M** mute · **R** restart

Deeper water pays far more per fish, but the drop takes longer, the currents
shove harder, and abyss predators surge hard enough to snap a cheap line.
Eight drops a day: spend them where the value is. Watch the tension bar —
time pinned in the red is what snaps the line, and a better line buys you
seconds there, not immunity.

## Run it

Static files only — serve `game/` with any static server and open
`index.html`, or open the file directly in a desktop browser.
`?seed=N` makes a run reproducible; `?shot=cover|sonar|log|title` stages
the screenshot scenes.

`main.ts` (Node 22) hands the entry in: it copies `game/` and
`screenshots/` to `/output` (or `$MAKEFUN_OUTPUT_DIR`) and writes
`dossier.json` via the kit's `vendor/makefun-game.ts`, unchanged.

## Structure

- `game/src/config.js` — zones, species, gear, expedition tuning
- `game/src/world.js` — the simulation: drop, sonar, strike, fight, log, shop, days
- `game/src/render.js` — vessel, water column, fish painter, HUD, screens
- `game/src/main.js` — input (keyboard + mouse) and the frame loop
- `game/src/audio.js` — synthesized WebAudio sound
- `game/src/shots.js` — deterministic staged screenshot scenes
- `game/src/random.js` — seeded RNG

MIT licensed. Built for the make.fun
[best fishing game bounty](https://make.fun/bounty/best-fishing-game-20261213-1200?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200).
