// ABYSSAL ANGLER — deterministic staged scenes for screenshots (?shot=…).
// Each scene is the real game state, arranged: cover fight, sonar drop,
// end-of-day log + shop, and the title. No drawing happens here.

import { SPECIES, depthToY } from './config.js';
import { SHIP_X, say, startExpedition } from './world.js';

function seedLog(world) {
  world.log = [
    { name: 'Gloomfin Angler', zone: 'THE ABYSS', depthM: 1240, weightKg: 8.4, value: 612, day: 2 },
    { name: 'Sable Ribbonfish', zone: 'THERMOCLINE', depthM: 560, weightKg: 6.1, value: 386, day: 2 },
    { name: 'Ember Lanternfish', zone: 'THERMOCLINE', depthM: 430, weightKg: 3.8, value: 252, day: 2 },
    { name: 'Sailfin Jack', zone: 'SUNLIT SHELF', depthM: 120, weightKg: 4.2, value: 148, day: 1 },
    { name: 'Glass Sardine', zone: 'SUNLIT SHELF', depthM: 60, weightKg: 1.1, value: 62, day: 1 },
  ];
  world.catches = 5;
  world.totalValue = 1460;
  world.credits = 640;
  world.dayValue = 1250;
  world.day = 2;
  world.castsLeft = 5;
  world.gear = { winch: 1, lure: 1, sonar: 2, line: 0 };
}

function hookAbyssFish(world, speciesId, depthM, x) {
  const fish = world.fish.find((f) => f.zoneId === 'abyss') ?? world.fish[0];
  fish.species = SPECIES.find((s) => s.id === speciesId) ?? fish.species;
  fish.zoneId = fish.species.zone;
  fish.x = x;
  fish.depthM = depthM;
  fish.y = depthToY(depthM);
  fish.dir = -1;
  fish.state = 'hooked';
  fish.stamina = 0.55;
  fish.surge = 0;
  fish.surgeCooldown = 99;      // hold the pose for the cover frame
  fish.weightKg = 9.6;
  world.hooked = fish;
  world.fightDepthM = depthM;
  world.tension = 0.68;
  world.lineStress = 0;
  world.drag = 1;
  world.lure = { x: fish.x, y: fish.y - 6, depthM, settled: true };
  world.phase = 'fight';
  return fish;
}

export function stageShot(world, shot) {
  if (shot === 'title') {
    world.phase = 'title';
    return;
  }
  startExpedition(world);
  seedLog(world);
  if (shot === 'cover') {
    world.zoneId = 'abyss';
    // Mid-reel: hooked in the abyss, already hauled up into readable water.
    const fish = hookAbyssFish(world, 'gloomfin', 640, 730);
    fish.hookedDepthM = 1240;
    world.lastCatch = {
      name: 'Sable Ribbonfish', weightKg: 6.1, depthM: 560, value: 386,
      species: fish.species, at: world.time,
    };
    say(world, 'GLOOMFIN ANGLER ON THE LINE!', 30);
  } else if (shot === 'sonar') {
    world.zoneId = 'abyss';
    world.phase = 'waiting';
    const lureY = depthToY(950);
    world.lure = { x: SHIP_X - 40, y: lureY, depthM: 950, settled: true };
    world.sonarPings = [
      { x: world.lure.x, y: lureY, r: 250, born: world.time },
      { x: world.lure.x, y: lureY, r: 150, born: world.time },
    ];
    world.sonarRevealUntil = world.time + 30;
    // Park the abyss predators around the glow, clear of a strike for the frame.
    const spots = [[300, 470], [980, 455], [1080, 530], [210, 535]];
    world.fish.filter((f) => f.zoneId === 'abyss').forEach((fish, i) => {
      const [x, y] = spots[i % spots.length];
      fish.x = x; fish.y = y; fish.dir = x < SHIP_X ? 1 : -1; fish.state = 'swim';
    });
    say(world, 'SONAR CONTACTS IN THE ABYSS', 30);
  } else if (shot === 'log') {
    world.phase = 'logshop';
    world.castsLeft = 0;
    say(world, '', 0);
  } else if (shot === 'fight') {
    world.zoneId = 'thermocline';
    hookAbyssFish(world, 'ribbon', 520, 760);
    say(world, 'SABLE RIBBONFISH ON THE LINE!', 30);
  }
}
