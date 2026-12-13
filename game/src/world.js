// ABYSSAL ANGLER — the expedition simulation. Pure state + step functions;
// rendering and input live elsewhere. Phases:
//   title -> aim (pick a zone) -> dropping (lure sinks, steer it)
//         -> waiting (lure glows, predators circle) -> strike (timing window)
//         -> fight (reel vs stamina, tension, drag, currents)
//         -> caught / snapped -> aim ... -> logshop (end of day) -> title/win

import {
  CASTS_PER_DAY, EXPEDITION_DAYS, TARGET_VALUE, UPGRADES, ZONES,
  depthToY, speciesInZone, yToDepth, zoneById,
} from './config.js';
import { makeRng, pickWeighted, range } from './random.js';

export const SHIP_X = 640;      // winch position on the research vessel
export const WINCH_Y = 92;

export function createWorld(seed = 1) {
  const rng = makeRng(seed);
  return {
    rng,
    phase: 'title',
    time: 0,
    day: 1,
    castsLeft: CASTS_PER_DAY,
    credits: 0,               // spendable, from specimens sold
    totalValue: 0,            // expedition score (never spent down)
    catches: 0,
    log: [],                  // {name, zone, depthM, weightKg, value, day}
    gear: { winch: 0, lure: 0, sonar: 0, line: 0 },
    zoneId: 'thermocline',
    drag: 1,                  // 0 loose, 1 medium, 2 locked
    message: '',
    messageUntil: 0,
    fish: [],                 // ambient swimmers in every zone
    lure: null,               // {x, y, depthM, sway}
    sonarPings: [],           // expanding rings {x, y, r, born}
    sonarRevealUntil: 0,
    hooked: null,             // the fish on the line during strike/fight
    lastCatch: null,
    dayValue: 0,
    bubbles: [],
    plankton: makePlankton(rng),
  };
}

function makePlankton(rng) {
  const dots = [];
  for (let i = 0; i < 130; i++) {
    dots.push({ x: rng() * 1280, y: 118 + rng() * 570, r: 0.8 + rng() * 2.2, drift: rng() * 6.28 });
  }
  return dots;
}

export function say(world, text, seconds = 2.6) {
  world.message = text;
  world.messageUntil = world.time + seconds;
}

export function startExpedition(world) {
  world.day = 1;
  world.castsLeft = CASTS_PER_DAY;
  world.credits = 0;
  world.totalValue = 0;
  world.catches = 0;
  world.log = [];
  world.gear = { winch: 0, lure: 0, sonar: 0, line: 0 };
  world.dayValue = 0;
  world.lastCatch = null;
  restockFish(world);
  world.phase = 'aim';
  say(world, 'DAY 1 — pick a depth zone, then DROP the lure', 4);
}

// Ambient fish keep every zone alive on screen, even before a drop.
export function restockFish(world) {
  world.fish = [];
  for (const zone of ZONES) {
    const count = zone.id === 'abyss' ? 4 : 5;
    for (let i = 0; i < count; i++) world.fish.push(spawnFish(world, zone.id));
  }
}

function spawnFish(world, zoneId) {
  const zone = zoneById(zoneId);
  const species = pickWeighted(
    world.rng,
    speciesInZone(zoneId).map((s) => [s, s.rare ? 0.12 : 1]),
  );
  const depthM = range(world.rng, zone.topM + 30, zone.bottomM - 30);
  const dir = world.rng() < 0.5 ? -1 : 1;
  return {
    species,
    zoneId,
    x: range(world.rng, 90, 1190),
    y: depthToY(depthM),
    depthM,
    dir,
    speed: range(world.rng, 14, 34) * (species.size > 1.4 ? 0.7 : 1),
    wobble: world.rng() * 6.28,
    weightKg: Math.round(species.size * range(world.rng, 2.2, 6.5) * 10) / 10,
    state: 'swim',            // swim | curious | hooked
    stamina: 1,
    surge: 0,                 // >0 while surging against the line
    surgeCooldown: range(world.rng, 1.2, 3),
  };
}

export function fishValue(fish) {
  return Math.round(fish.species.value * (0.55 + fish.weightKg / 9));
}

// --- dropping the lure -----------------------------------------------------

export function dropLure(world) {
  if (world.phase !== 'aim' || world.castsLeft <= 0) return false;
  world.castsLeft -= 1;
  world.lure = { x: SHIP_X, y: WINCH_Y + 14, sway: 0, settled: false };
  world.phase = 'dropping';
  say(world, `Dropping to ${zoneById(world.zoneId).name}… steer with A/D or mouse`, 2.4);
  return true;
}

function stepDropping(world, dt, input) {
  const zone = zoneById(world.zoneId);
  const targetY = depthToY((zone.topM + zone.bottomM) / 2);
  const lure = world.lure;
  lure.y += 145 * dt;                                  // sink rate
  steerLure(world, dt, input);
  if (lure.y >= targetY) {
    lure.y = targetY;
    lure.settled = true;
    world.phase = 'waiting';
    say(world, 'Lure glowing — P to sonar-ping, wait for a predator', 3);
  }
}

function steerLure(world, dt, input) {
  const lure = world.lure;
  if (input.left) lure.x -= 190 * dt;
  if (input.right) lure.x += 190 * dt;
  if (input.mouseX != null && input.mouseActive) {
    lure.x += (input.mouseX - lure.x) * Math.min(1, dt * 3.2);
  }
  // Vertical currents shove the lure sideways; deeper water pushes harder.
  const depthM = yToDepth(lure.y);
  const current = Math.sin(world.time * 0.7 + depthM / 260) * (depthM / 2000) * 46;
  lure.x += current * dt;
  lure.x = Math.max(70, Math.min(1210, lure.x));
  lure.sway = Math.sin(world.time * 2.1) * 5;
  lure.depthM = Math.round(yToDepth(lure.y));
}

// --- sonar -----------------------------------------------------------------

export function sonarPing(world) {
  if (!world.lure || (world.phase !== 'waiting' && world.phase !== 'dropping')) return false;
  world.sonarPings.push({ x: world.lure.x, y: world.lure.y, r: 6, born: world.time });
  world.sonarRevealUntil = world.time + 3.2 + world.gear.sonar * 0.9;
  return true;
}

export function sonarRevealsSpecies(world) {
  return world.gear.sonar >= 2 && world.time < world.sonarRevealUntil;
}

// --- waiting, strike, fight ------------------------------------------------

function stepWaiting(world, dt, input) {
  steerLure(world, dt, input);
  const lure = world.lure;
  const attractRadius = 210 + world.gear.lure * 85;
  let nearest = null;
  let nearestDist = Infinity;
  for (const fish of world.fish) {
    if (fish.zoneId !== world.zoneId) continue;
    const d = Math.hypot(fish.x - lure.x, fish.y - lure.y);
    if (d < nearestDist) { nearestDist = d; nearest = fish; }
  }
  if (nearest && nearestDist < attractRadius) {
    nearest.state = 'curious';
    // The predator homes on the glow, circling tighter as it closes in.
    const angle = Math.atan2(lure.y - nearest.y, lure.x - nearest.x);
    const speed = nearestDist > 90 ? 108 : 62;
    nearest.x += Math.cos(angle) * speed * dt;
    nearest.y += Math.sin(angle) * speed * dt + Math.sin(world.time * 5) * 9 * dt;
    nearest.dir = Math.cos(angle) >= 0 ? 1 : -1;
    if (nearestDist < 34) beginStrike(world, nearest);
  }
}

function beginStrike(world, fish) {
  fish.state = 'hooked';
  fish.stamina = 1;
  fish.hookedDepthM = Math.round(yToDepth(fish.y));
  world.hooked = fish;
  world.phase = 'strike';
  world.strikeDeadline = world.time + 0.95;   // the bite window
  say(world, 'STRIKE! Press SPACE / CLICK to set the hook!', 1);
}

export function setHook(world) {
  if (world.phase !== 'strike' || !world.hooked) return false;
  world.phase = 'fight';
  world.tension = 0.32;
  world.lineStress = 0;
  world.fightDepthM = world.hooked.depthM;
  say(world, `${world.hooked.species.name} ON THE LINE! Hold SPACE to reel`, 2.6);
  return true;
}

function missStrike(world) {
  const fish = world.hooked;
  if (fish) { fish.state = 'swim'; fish.x += fish.dir * 160; }
  world.hooked = null;
  world.lure = null;
  say(world, 'It spat the lure — drop again', 2.4);
  endCast(world);
}

// The fight: hold to reel. Reeling drains stamina but builds tension,
// especially while the fish surges (telegraphed by its flash + arrow).
// Drag trades reel speed against tension. Currents drag the fish down.
function stepFight(world, dt, input) {
  const fish = world.hooked;
  const dragSpeed = [0.72, 1, 1.28][world.drag];
  const dragTension = [0.55, 1, 1.5][world.drag];
  const winchSpeed = 1 + world.gear.winch * 0.3;

  fish.surgeCooldown -= dt;
  if (fish.surgeCooldown <= 0 && fish.surge <= 0) {
    fish.surge = range(world.rng, 0.7, 1.3);
    fish.surgeCooldown = range(world.rng, 1.6, 3.4) / fish.species.power;
  }
  const surging = fish.surge > 0;
  if (surging) fish.surge -= dt;

  const reeling = input.reel;
  if (reeling) {
    // Haul rate scales with depth so an abyss fight is tense, not tedious:
    // ~20 s from 1400 m, ~5 s from the sunlit shelf.
    const gain = (38 + world.fightDepthM * 0.075) * dragSpeed * winchSpeed * (surging ? 0.25 : 1);
    world.fightDepthM -= gain * dt * (0.45 + (1 - fish.stamina));
    fish.stamina -= dt * 0.055 * dragSpeed * (surging ? 0.4 : 1.25);
    world.tension += dt * (surging ? 0.62 : 0.13) * dragTension * fish.species.power;
  } else {
    world.tension -= dt * 0.55;
    fish.stamina += dt * 0.012;               // it recovers if you rest it
    if (surging) world.fightDepthM += 17 * fish.species.power * dt;
  }
  // Vertical current gusts push the fish back down.
  const gust = Math.max(0, Math.sin(world.time * 0.55)) ** 3;
  world.fightDepthM += gust * 9 * dt * (world.fightDepthM / 900);

  fish.stamina = Math.max(0, Math.min(1, fish.stamina));
  world.tension = Math.max(0.04, Math.min(1.15, world.tension));
  fish.depthM = Math.max(0, world.fightDepthM);
  fish.y = depthToY(fish.depthM);
  fish.x += Math.sin(world.time * 1.7) * 26 * dt + (surging ? fish.dir * 55 * dt : 0);
  fish.x = Math.max(90, Math.min(1190, fish.x));
  if (world.lure) { world.lure.x = fish.x; world.lure.y = fish.y - 6; }

  // Line stress: time spent pinned in the red snaps the line.
  const stressLimit = 1.15 + world.gear.line * 0.75;
  if (world.tension > 0.92) {
    world.lineStress += dt;
    if (world.lineStress > stressLimit) { snapLine(world); return; }
  } else {
    world.lineStress = Math.max(0, world.lineStress - dt * 1.6);
  }

  if (world.fightDepthM <= 4) landCatch(world);
}

function landCatch(world) {
  const fish = world.hooked;
  const value = fishValue(fish);
  const entry = {
    name: fish.species.name, zone: zoneById(fish.zoneId).name,
    depthM: fish.hookedDepthM ?? Math.round(fish.depthM),
    weightKg: fish.weightKg, value, day: world.day,
  };
  world.log.unshift(entry);
  world.catches += 1;
  world.credits += value;
  world.totalValue += value;
  world.dayValue += value;
  world.lastCatch = { ...entry, species: fish.species, at: world.time };
  world.fish = world.fish.filter((f) => f !== fish);
  world.fish.push(spawnFish(world, fish.zoneId));
  world.hooked = null;
  world.lure = null;
  say(world, `LANDED! ${entry.name} · ${entry.weightKg} kg · +${value} credits`, 3.4);
  endCast(world);
}

function snapLine(world) {
  const fish = world.hooked;
  say(world, `LINE SNAPPED! The ${fish.species.name} is gone…`, 3);
  fish.state = 'swim';
  fish.x += fish.dir * 220;
  world.hooked = null;
  world.lure = null;
  endCast(world);
}

function endCast(world) {
  if (world.castsLeft <= 0) {
    world.phase = 'logshop';
    say(world, `Day ${world.day} done — specimen log & gear shop`, 4);
  } else {
    world.phase = 'aim';
  }
}

// --- shop / days -----------------------------------------------------------

export function buyUpgrade(world, id) {
  const track = UPGRADES.find((u) => u.id === id);
  if (!track) return false;
  const level = world.gear[id];
  if (level >= track.maxLevel) return false;
  const cost = track.costs[level];
  if (world.credits < cost) { say(world, `Need ${cost} credits for ${track.name}`, 2); return false; }
  world.credits -= cost;
  world.gear[id] += 1;
  say(world, `${track.name} upgraded to level ${world.gear[id]}`, 2.4);
  return true;
}

export function nextDay(world) {
  if (world.phase !== 'logshop') return false;
  if (world.day >= EXPEDITION_DAYS) {
    world.phase = world.totalValue >= TARGET_VALUE ? 'won' : 'lost';
    return true;
  }
  world.day += 1;
  world.castsLeft = CASTS_PER_DAY;
  world.dayValue = 0;
  restockFish(world);
  world.phase = 'aim';
  say(world, `DAY ${world.day} — ${TARGET_VALUE - world.totalValue} credits still needed`, 3.6);
  return true;
}

export function expeditionGrade(world) {
  const ratio = world.totalValue / TARGET_VALUE;
  if (ratio >= 1.6) return 'S — LEGEND OF THE ABYSS';
  if (ratio >= 1.25) return 'A — MASTER ANGLER';
  if (ratio >= 1) return 'B — EXPEDITION FUNDED';
  if (ratio >= 0.7) return 'C — SO CLOSE';
  return 'D — THE DEEP KEEPS ITS SECRETS';
}

// --- ambient step ----------------------------------------------------------

export function stepWorld(world, dt, input) {
  world.time += dt;
  for (const fish of world.fish) {
    if (fish.state === 'hooked' || (world.phase === 'waiting' && fish.state === 'curious')) continue;
    fish.wobble += dt * 2.4;
    fish.x += fish.dir * fish.speed * dt;
    fish.y += Math.sin(fish.wobble) * 7 * dt;
    if (fish.x < 60) fish.dir = 1;
    if (fish.x > 1220) fish.dir = -1;
  }
  world.sonarPings = world.sonarPings.filter((p) => world.time - p.born < 2.2);
  for (const ping of world.sonarPings) ping.r += dt * (260 + world.gear.sonar * 70);
  if (world.rng() < dt * 6) {
    world.bubbles.push({ x: range(world.rng, 60, 1220), y: 680, r: range(world.rng, 1.5, 4), v: range(world.rng, 22, 48) });
  }
  for (const b of world.bubbles) { b.y -= b.v * dt; b.x += Math.sin(world.time * 3 + b.r) * 8 * dt; }
  world.bubbles = world.bubbles.filter((b) => b.y > 122);

  if (world.phase === 'dropping') stepDropping(world, dt, input);
  else if (world.phase === 'waiting') stepWaiting(world, dt, input);
  else if (world.phase === 'strike' && world.time > world.strikeDeadline) missStrike(world);
  else if (world.phase === 'fight') stepFight(world, dt, input);
}
