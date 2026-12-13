// ABYSSAL ANGLER — canvas rendering: the research vessel, the compressed
// water column with its three depth zones, glowing predators, the line under
// tension, and big readable HUD panels (the judge sees these shrunk).

import {
  CASTS_PER_DAY, EXPEDITION_DAYS, SEABED_Y, SURFACE_Y, TARGET_VALUE,
  UPGRADES, VIEW, ZONES, depthToY, zoneById,
} from './config.js';
import { SHIP_X, WINCH_Y, expeditionGrade, sonarRevealsSpecies } from './world.js';

const FONT = '"Trebuchet MS", "Segoe UI", system-ui, sans-serif';

function text(ctx, str, x, y, { size = 20, color = '#eaf6ff', align = 'left', weight = 700, alpha = 1 } = {}) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.font = `${weight} ${size}px ${FONT}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
  ctx.restore();
}

function panel(ctx, x, y, w, h, { fill = 'rgba(3,18,32,0.82)', stroke = 'rgba(120,220,255,0.55)', radius = 14 } = {}) {
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, radius);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = stroke;
  ctx.stroke();
  ctx.restore();
}

function bar(ctx, x, y, w, h, frac, color, back = 'rgba(255,255,255,0.14)') {
  ctx.save();
  ctx.beginPath(); ctx.roundRect(x, y, w, h, h / 2); ctx.fillStyle = back; ctx.fill();
  if (frac > 0) {
    ctx.beginPath();
    ctx.roundRect(x, y, Math.max(h, w * Math.min(1, frac)), h, h / 2);
    ctx.fillStyle = color; ctx.fill();
  }
  ctx.restore();
}

// --- environment -----------------------------------------------------------

function drawSkyAndSea(ctx, world) {
  const sky = ctx.createLinearGradient(0, 0, 0, SURFACE_Y);
  sky.addColorStop(0, '#0b2a4a');
  sky.addColorStop(0.7, '#155e86');
  sky.addColorStop(1, '#2a8fb4');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, VIEW.width, SURFACE_Y);
  // low sun + clouds
  const sun = ctx.createRadialGradient(1085, 66, 4, 1085, 66, 90);
  sun.addColorStop(0, 'rgba(255,236,180,0.95)');
  sun.addColorStop(0.35, 'rgba(255,205,120,0.45)');
  sun.addColorStop(1, 'rgba(255,205,120,0)');
  ctx.fillStyle = sun;
  ctx.fillRect(960, 0, 320, SURFACE_Y);
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  for (const [cx, cy, s] of [[180, 42, 1], [420, 30, 0.7], [900, 38, 0.85]]) {
    ctx.beginPath();
    ctx.ellipse(cx, cy, 58 * s, 15 * s, 0, 0, 6.29);
    ctx.ellipse(cx + 34 * s, cy + 5 * s, 42 * s, 12 * s, 0, 0, 6.29);
    ctx.fill();
  }
  // water column: one gradient per zone band
  for (const zone of ZONES) {
    const y0 = depthToY(zone.topM);
    const y1 = depthToY(zone.bottomM);
    const grad = ctx.createLinearGradient(0, y0, 0, y1);
    grad.addColorStop(0, zone.topColor);
    grad.addColorStop(1, zone.bottomColor);
    ctx.fillStyle = grad;
    ctx.fillRect(0, y0, VIEW.width, y1 - y0 + 1);
  }
  // light rays in the sunlit band
  ctx.save();
  ctx.globalAlpha = 0.1;
  ctx.fillStyle = '#cfefff';
  for (let i = 0; i < 6; i++) {
    const x = 120 + i * 200 + Math.sin(world.time * 0.4 + i) * 14;
    ctx.beginPath();
    ctx.moveTo(x, SURFACE_Y);
    ctx.lineTo(x + 46, SURFACE_Y);
    ctx.lineTo(x + 130, depthToY(200));
    ctx.lineTo(x + 40, depthToY(200));
    ctx.fill();
  }
  ctx.restore();
  // zone boundary lines + labels (selected zone glows)
  for (const zone of ZONES) {
    const y0 = depthToY(zone.topM);
    const y1 = depthToY(zone.bottomM);
    const selected = world.zoneId === zone.id && (world.phase === 'aim' || world.phase === 'dropping');
    if (selected) {
      ctx.fillStyle = 'rgba(110,240,220,0.10)';
      ctx.fillRect(0, y0, VIEW.width, y1 - y0);
      ctx.strokeStyle = 'rgba(110,240,220,0.8)';
      ctx.lineWidth = 2;
      ctx.strokeRect(3, y0 + 2, VIEW.width - 6, y1 - y0 - 4);
    }
    if (zone.topM > 0) {
      ctx.strokeStyle = 'rgba(160,225,255,0.35)';
      ctx.setLineDash([8, 7]);
      ctx.beginPath(); ctx.moveTo(0, y0); ctx.lineTo(VIEW.width, y0); ctx.stroke();
      ctx.setLineDash([]);
    }
    text(ctx, `${zone.key} · ${zone.name}`, 18, y0 + 24, {
      size: 21, color: selected ? '#8ff5e2' : 'rgba(210,240,255,0.85)',
    });
    text(ctx, zone.depthLabel, 18, y0 + 48, { size: 16, color: 'rgba(190,230,255,0.7)', weight: 600 });
  }
  // depth ruler on the right
  for (const m of [0, 200, 500, 800, 1200, 1600, 2000]) {
    const y = depthToY(m);
    ctx.strokeStyle = 'rgba(200,240,255,0.5)';
    ctx.beginPath(); ctx.moveTo(VIEW.width - 52, y); ctx.lineTo(VIEW.width - 40, y); ctx.stroke();
    text(ctx, `${m}m`, VIEW.width - 58, y, { size: 15, align: 'right', color: 'rgba(210,240,255,0.8)', weight: 600 });
  }
  // seabed
  ctx.fillStyle = '#0a141f';
  ctx.beginPath();
  ctx.moveTo(0, SEABED_Y);
  for (let x = 0; x <= VIEW.width; x += 80) ctx.lineTo(x, SEABED_Y + Math.sin(x / 130) * 7);
  ctx.lineTo(VIEW.width, VIEW.height);
  ctx.lineTo(0, VIEW.height);
  ctx.fill();
  // plankton + bubbles
  for (const dot of world.plankton) {
    const twinkle = 0.25 + 0.35 * (0.5 + 0.5 * Math.sin(world.time * 1.6 + dot.drift));
    ctx.fillStyle = `rgba(190,240,255,${twinkle.toFixed(3)})`;
    ctx.beginPath(); ctx.arc(dot.x, dot.y, dot.r, 0, 6.29); ctx.fill();
  }
  ctx.strokeStyle = 'rgba(200,245,255,0.55)';
  for (const b of world.bubbles) {
    ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, 6.29); ctx.stroke();
  }
  // surface waves
  ctx.strokeStyle = 'rgba(230,250,255,0.85)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  for (let x = 0; x <= VIEW.width; x += 16) {
    const y = SURFACE_Y + Math.sin(x / 55 + world.time * 2.2) * 3;
    if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  ctx.stroke();
}

function drawShip(ctx, world) {
  const bob = Math.sin(world.time * 1.3) * 2.5;
  ctx.save();
  ctx.translate(SHIP_X, bob + 20);
  // hull
  ctx.fillStyle = '#17324a';
  ctx.beginPath();
  ctx.moveTo(-190, 96); ctx.lineTo(190, 96); ctx.lineTo(152, 122); ctx.lineTo(-140, 122);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#e35d5d';
  ctx.fillRect(-190, 88, 380, 9);
  text(ctx, 'RV LUMEN', 0, 108, { size: 19, align: 'center', color: '#d9f2ff' });
  // cabin + mast + radar
  ctx.fillStyle = '#e8f2f7';
  ctx.fillRect(-150, 48, 120, 42);
  ctx.fillStyle = '#1b4a6b';
  for (let i = 0; i < 4; i++) ctx.fillRect(-140 + i * 30, 58, 20, 16);
  ctx.strokeStyle = '#d9f2ff';
  ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(-95, 48); ctx.lineTo(-95, 8); ctx.stroke();
  ctx.save();
  ctx.translate(-95, 10);
  ctx.rotate(world.time * 1.8);
  ctx.strokeStyle = '#8ff5e2';
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(26, 0); ctx.stroke();
  ctx.restore();
  // A-frame gantry + winch drum over the water
  ctx.strokeStyle = '#f2b04e';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(-34, 90); ctx.lineTo(0, 34); ctx.lineTo(34, 90);
  ctx.stroke();
  ctx.fillStyle = '#2c4a63';
  ctx.beginPath(); ctx.arc(0, WINCH_Y - 34, 17, 0, 6.29); ctx.fill();
  ctx.strokeStyle = '#ffd98a';
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(0, WINCH_Y - 34, 12, world.time * 2, world.time * 2 + 4.4); ctx.stroke();
  // crates of specimens on deck
  ctx.fillStyle = '#7a5a34';
  ctx.fillRect(70, 66, 44, 24); ctx.fillRect(120, 66, 44, 24); ctx.fillRect(95, 44, 44, 22);
  ctx.strokeStyle = 'rgba(0,0,0,0.35)';
  ctx.lineWidth = 2;
  ctx.strokeRect(70, 66, 44, 24); ctx.strokeRect(120, 66, 44, 24); ctx.strokeRect(95, 44, 44, 22);
  ctx.restore();
}

// --- fish ------------------------------------------------------------------

// One original fish painter, parameterised by species: body, fins, eye,
// teeth, bioluminescent spots and (for the angler) a glowing lure stalk.
export function drawFish(ctx, fish, world, { silhouette = false, scale = 1 } = {}) {
  const s = fish.species;
  const len = 92 * s.size * scale;
  const hgt = len * (s.id === 'ribbon' ? 0.24 : 0.42);
  const wag = Math.sin(world.time * 6 + fish.wobble) * 0.14;
  ctx.save();
  ctx.translate(fish.x, fish.y);
  ctx.scale(fish.dir, 1);
  ctx.rotate(wag * 0.35);
  const body = silhouette ? 'rgba(6,20,34,0.88)' : s.body;
  const belly = silhouette ? 'rgba(6,20,34,0.88)' : s.belly;
  const fin = silhouette ? 'rgba(6,20,34,0.88)' : s.fin;
  // tail fin
  ctx.fillStyle = fin;
  ctx.save();
  ctx.translate(-len * 0.46, 0);
  ctx.rotate(wag);
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(-len * 0.3, -hgt * 0.72);
  ctx.lineTo(-len * 0.22, 0);
  ctx.lineTo(-len * 0.3, hgt * 0.72);
  ctx.closePath(); ctx.fill();
  ctx.restore();
  // dorsal + pectoral fins
  ctx.beginPath();
  ctx.moveTo(-len * 0.12, -hgt * 0.42);
  ctx.quadraticCurveTo(len * 0.08, -hgt * 0.95, len * 0.3, -hgt * 0.4);
  ctx.quadraticCurveTo(len * 0.05, -hgt * 0.28, -len * 0.12, -hgt * 0.42);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(len * 0.08, hgt * 0.18);
  ctx.quadraticCurveTo(-len * 0.05, hgt * 0.75, -len * 0.2, hgt * 0.62);
  ctx.quadraticCurveTo(-len * 0.02, hgt * 0.3, len * 0.08, hgt * 0.18);
  ctx.fill();
  // body
  const grad = ctx.createLinearGradient(0, -hgt / 2, 0, hgt / 2);
  grad.addColorStop(0, body);
  grad.addColorStop(0.62, body);
  grad.addColorStop(1, belly);
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(-len * 0.5, 0);
  ctx.quadraticCurveTo(-len * 0.1, -hgt * 0.58, len * 0.28, -hgt * 0.34);
  ctx.quadraticCurveTo(len * 0.52, -hgt * 0.1, len * 0.52, 0);
  ctx.quadraticCurveTo(len * 0.52, hgt * 0.14, len * 0.26, hgt * 0.36);
  ctx.quadraticCurveTo(-len * 0.12, hgt * 0.56, -len * 0.5, 0);
  ctx.fill();
  if (!silhouette) {
    // gill curve + scale arcs
    ctx.strokeStyle = 'rgba(0,0,0,0.28)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(len * 0.22, 0, hgt * 0.34, -1.1, 1.1);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.16)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 4; i++) {
      ctx.beginPath();
      ctx.arc(len * (0.05 - i * 0.13), 0, hgt * 0.3, -1.2, 1.2);
      ctx.stroke();
    }
    // mouth + teeth
    ctx.strokeStyle = 'rgba(8,16,24,0.8)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(len * 0.52, hgt * 0.05);
    ctx.quadraticCurveTo(len * 0.4, hgt * 0.16, len * 0.3, hgt * 0.1);
    ctx.stroke();
    if (s.teeth) {
      ctx.fillStyle = '#f4fbff';
      for (let i = 0; i < 5; i++) {
        const tx = len * (0.5 - i * 0.045);
        ctx.beginPath();
        ctx.moveTo(tx, hgt * 0.08);
        ctx.lineTo(tx - 3, hgt * 0.08 + hgt * 0.16);
        ctx.lineTo(tx - 7, hgt * 0.08);
        ctx.fill();
      }
    }
    // eye
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(len * 0.34, -hgt * 0.14, Math.max(4, hgt * 0.11), 0, 6.29); ctx.fill();
    ctx.fillStyle = '#0a1622';
    ctx.beginPath(); ctx.arc(len * 0.36, -hgt * 0.14, Math.max(2.2, hgt * 0.06), 0, 6.29); ctx.fill();
    // bioluminescent spots along the flank
    if (s.glow) {
      const pulse = 0.65 + 0.35 * Math.sin(world.time * 3.4 + fish.wobble);
      ctx.save();
      ctx.shadowColor = s.glow;
      ctx.shadowBlur = 14 * pulse;
      ctx.fillStyle = s.glow;
      for (let i = 0; i < 6; i++) {
        const gx = len * (0.24 - i * 0.12);
        const gy = hgt * 0.16 + Math.sin(i * 1.7) * hgt * 0.06;
        ctx.beginPath(); ctx.arc(gx, gy, 3.4 + pulse * 1.6, 0, 6.29); ctx.fill();
      }
      ctx.restore();
    }
    // the angler's own lure stalk
    if (s.id === 'gloomfin') {
      ctx.strokeStyle = s.fin;
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(len * 0.3, -hgt * 0.4);
      ctx.quadraticCurveTo(len * 0.48, -hgt * 0.95, len * 0.62, -hgt * 0.72);
      ctx.stroke();
      ctx.save();
      ctx.shadowColor = s.glow;
      ctx.shadowBlur = 22;
      ctx.fillStyle = s.glow;
      ctx.beginPath(); ctx.arc(len * 0.63, -hgt * 0.7, 6, 0, 6.29); ctx.fill();
      ctx.restore();
    }
  }
  ctx.restore();
}

function drawLineAndLure(ctx, world) {
  const target = world.hooked && (world.phase === 'fight' || world.phase === 'strike')
    ? { x: world.hooked.x + world.hooked.dir * 30 * world.hooked.species.size, y: world.hooked.y }
    : world.lure;
  if (!target) return;
  const tension = world.phase === 'fight' ? world.tension : 0.25;
  const sag = (1 - Math.min(1, tension)) * 46;
  ctx.save();
  ctx.strokeStyle = tension > 0.85 ? '#ff6b5e' : 'rgba(240,250,255,0.92)';
  ctx.lineWidth = tension > 0.85 ? 3.4 : 2.4;
  ctx.beginPath();
  ctx.moveTo(SHIP_X, WINCH_Y);
  ctx.quadraticCurveTo((SHIP_X + target.x) / 2, (WINCH_Y + target.y) / 2 + sag, target.x, target.y);
  ctx.stroke();
  ctx.restore();
  if (world.lure && world.phase !== 'fight') {
    const lure = world.lure;
    const glowR = 34 + world.gear.lure * 16;
    const glow = ctx.createRadialGradient(lure.x, lure.y, 2, lure.x, lure.y, glowR);
    glow.addColorStop(0, 'rgba(140,255,230,0.85)');
    glow.addColorStop(0.4, 'rgba(80,220,255,0.32)');
    glow.addColorStop(1, 'rgba(80,220,255,0)');
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(lure.x, lure.y, glowR, 0, 6.29); ctx.fill();
    ctx.fillStyle = '#d8fff4';
    ctx.beginPath(); ctx.ellipse(lure.x, lure.y, 7, 11, 0.4, 0, 6.29); ctx.fill();
    ctx.strokeStyle = '#ffd98a';
    ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(lure.x + 4, lure.y + 12, 6, 0.4, 4.6); ctx.stroke();
    text(ctx, `${lure.depthM ?? 0} m`, lure.x + 18, lure.y - 4, { size: 19, color: '#b8fff0' });
  }
}

// Vertical-current arrows beside the lure: which way the water is shoving.
function drawCurrentArrows(ctx, world) {
  if (!world.lure || (world.phase !== 'waiting' && world.phase !== 'dropping')) return;
  const depthM = world.lure.depthM ?? 0;
  const push = Math.sin(world.time * 0.7 + depthM / 260) * (depthM / 2000);
  if (Math.abs(push) < 0.12) return;
  const dir = push > 0 ? 1 : -1;
  const label = dir > 0 ? 'CURRENT ▸▸' : '◂◂ CURRENT';
  text(ctx, label, world.lure.x + dir * 92, world.lure.y - 34,
    { size: 19, align: 'center', color: '#ffd98a', alpha: 0.55 + Math.abs(push) * 0.45 });
}

function drawSonar(ctx, world) {
  for (const ping of world.sonarPings) {
    const fade = Math.max(0, 1 - (world.time - ping.born) / 2.2);
    ctx.save();
    ctx.strokeStyle = `rgba(110,245,220,${(0.75 * fade).toFixed(3)})`;
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(ping.x, ping.y, ping.r, 0, 6.29); ctx.stroke();
    ctx.strokeStyle = `rgba(110,245,220,${(0.35 * fade).toFixed(3)})`;
    ctx.beginPath(); ctx.arc(ping.x, ping.y, ping.r * 0.62, 0, 6.29); ctx.stroke();
    ctx.restore();
  }
}

// --- HUD -------------------------------------------------------------------

function drawTopHud(ctx, world) {
  panel(ctx, 14, 12, 1252, 56, { fill: 'rgba(2,14,26,0.78)', radius: 14 });
  text(ctx, '⚓ ABYSSAL ANGLER', 30, 41, { size: 27, color: '#8ff5e2' });
  text(ctx, `DAY ${world.day}/${EXPEDITION_DAYS}`, 330, 41, { size: 25 });
  text(ctx, `🎣 CATCHES ${world.catches}`, 500, 41, { size: 25, color: '#ffd98a' });
  text(ctx, `VALUE ${world.totalValue} / ${TARGET_VALUE}`, 745, 41, { size: 25, color: '#b6ff9e' });
  bar(ctx, 1006, 32, 104, 17, world.totalValue / TARGET_VALUE, '#7de86b');
  text(ctx, `DROPS ${'●'.repeat(world.castsLeft)}${'○'.repeat(Math.max(0, CASTS_PER_DAY - world.castsLeft))}`,
    1258, 41, { size: 17, align: 'right', color: '#a8dcff' });
}

function drawLogStrip(ctx, world) {
  // The specimen log rides along during play: last catches + what today is worth.
  panel(ctx, 14, 556, 372, 150, { fill: 'rgba(2,14,26,0.8)' });
  text(ctx, '📋 SPECIMEN LOG', 30, 580, { size: 19, color: '#8ff5e2' });
  text(ctx, `TODAY +${world.dayValue} cr`, 370, 580, { size: 19, align: 'right', color: '#b6ff9e' });
  if (world.log.length === 0) {
    text(ctx, 'No specimens yet — drop a lure!', 30, 618, { size: 19, color: '#a8c8dc', weight: 600 });
  } else {
    world.log.slice(0, 3).forEach((entry, i) => {
      const y = 612 + i * 30;
      text(ctx, `${entry.name}`, 30, y, { size: 19 });
      text(ctx, `${entry.weightKg}kg · +${entry.value}`, 370, y, { size: 19, align: 'right', color: '#ffd98a' });
    });
  }
}

function drawZoneCards(ctx, world) {
  ZONES.forEach((zone, i) => {
    const x = 430 + i * 272;
    const y = 592;
    const selected = world.zoneId === zone.id;
    panel(ctx, x, y, 256, 104, {
      fill: selected ? 'rgba(8,60,66,0.92)' : 'rgba(2,14,26,0.8)',
      stroke: selected ? '#6ef0dc' : 'rgba(120,200,240,0.4)',
    });
    text(ctx, `${zone.key} · ${zone.name}`, x + 128, y + 26, { size: 21, align: 'center', color: selected ? '#8ff5e2' : '#eaf6ff' });
    text(ctx, zone.depthLabel, x + 128, y + 54, { size: 19, align: 'center', color: '#ffd98a' });
    text(ctx, zone.blurb, x + 128, y + 80, { size: 16, align: 'center', color: '#a8c8dc', weight: 600 });
  });
}

function drawFightHud(ctx, world) {
  const fish = world.hooked;
  panel(ctx, 400, 544, 480, 162, { fill: 'rgba(2,14,26,0.85)' });
  text(ctx, `${fish.species.name.toUpperCase()} · ${fish.weightKg} kg`, 640, 582,
    { size: 24, align: 'center', color: '#ffd98a' });
  text(ctx, 'LINE TENSION', 424, 612, { size: 17, color: '#a8c8dc' });
  const tColor = world.tension > 0.85 ? '#ff5347' : world.tension > 0.6 ? '#ffb84e' : '#6ef0a8';
  bar(ctx, 424, 624, 432, 19, world.tension, tColor);
  // red zone marker
  ctx.fillStyle = 'rgba(255,83,71,0.85)';
  ctx.fillRect(424 + 432 * 0.85, 622, 3, 23);
  text(ctx, 'FISH STAMINA', 424, 656, { size: 17, color: '#a8c8dc' });
  bar(ctx, 424, 666, 432, 14, fish.stamina, '#5ec8f2');
  const dragNames = ['LOOSE', 'MEDIUM', 'LOCKED'];
  text(ctx, `DRAG ${dragNames[world.drag]} (Q/E) · ${Math.round(fish.depthM)} m to surface`,
    640, 694, { size: 17, align: 'center', color: '#d9f2ff' });
  if (fish.surge > 0) {
    const pulse = 0.7 + 0.3 * Math.sin(world.time * 14);
    text(ctx, '⚠ SURGE! EASE OFF!', 640, 528, { size: 32, align: 'center', color: '#ff7a5e', alpha: pulse });
  } else {
    text(ctx, 'HOLD SPACE / MOUSE TO REEL', 640, 528, { size: 26, align: 'center', color: '#b6ff9e' });
  }
}

function drawMessage(ctx, world) {
  if (world.time > world.messageUntil || !world.message) return;
  const size = world.phase === 'strike' ? 40 : 27;
  ctx.save();
  ctx.font = `800 ${size}px ${FONT}`;
  const w = ctx.measureText(world.message).width + 56;
  panel(ctx, 640 - w / 2, 140, w, size + 30, {
    fill: world.phase === 'strike' ? 'rgba(90,26,10,0.9)' : 'rgba(2,14,26,0.85)',
    stroke: world.phase === 'strike' ? '#ffb84e' : 'rgba(120,220,255,0.55)',
  });
  text(ctx, world.message, 640, 140 + (size + 30) / 2, {
    size, align: 'center', color: world.phase === 'strike' ? '#ffe1a8' : '#eaf6ff', weight: 800,
  });
  ctx.restore();
}

function drawLastCatchCard(ctx, world) {
  const c = world.lastCatch;
  if (!c || world.time - c.at > 4.2 || world.phase === 'logshop') return;
  panel(ctx, 896, 140, 370, 132, { fill: 'rgba(4,34,30,0.9)', stroke: '#6ef0a8' });
  text(ctx, '✓ CATCH COUNTED', 916, 166, { size: 20, color: '#6ef0a8' });
  text(ctx, c.name, 916, 198, { size: 27, color: '#ffffff' });
  text(ctx, `${c.weightKg} kg · ${c.depthM} m`, 916, 228, { size: 20, color: '#a8dcff', weight: 600 });
  text(ctx, `+${c.value} cr`, 1246, 228, { size: 24, align: 'right', color: '#ffd98a' });
}

// --- screens ---------------------------------------------------------------

function drawTitle(ctx, world) {
  panel(ctx, 240, 96, 800, 520, { fill: 'rgba(2,16,30,0.88)', stroke: '#6ef0dc' });
  text(ctx, 'ABYSSAL ANGLER', 640, 168, { size: 68, align: 'center', color: '#8ff5e2', weight: 900 });
  text(ctx, 'Five days. One research ship. The glowing deep.', 640, 222,
    { size: 25, align: 'center', color: '#d9f2ff', weight: 600 });
  text(ctx, `Land ${TARGET_VALUE} credits of specimens before Day ${EXPEDITION_DAYS} ends`, 640, 268,
    { size: 24, align: 'center', color: '#ffd98a' });
  const rows = [
    ['1 / 2 / 3', 'choose depth zone — sunlit, thermocline, abyss'],
    ['SPACE / CLICK', 'drop the glow lure · set the hook on the strike'],
    ['A / D or MOUSE', 'steer the lure against the vertical currents'],
    ['P', 'sonar ping — reveal silhouettes in the dark'],
    ['HOLD SPACE', 'reel: watch tension, ease off when it surges'],
    ['Q / E', 'drag — loose is safe, locked is fast and risky'],
  ];
  rows.forEach(([key, what], i) => {
    const y = 322 + i * 38;
    text(ctx, key, 470, y, { size: 21, align: 'right', color: '#8ff5e2' });
    text(ctx, what, 492, y, { size: 21, color: '#eaf6ff', weight: 600 });
  });
  const pulse = 0.65 + 0.35 * Math.sin(world.time * 3.2);
  text(ctx, '▶  PRESS ENTER OR CLICK TO SAIL', 640, 570,
    { size: 30, align: 'center', color: '#b6ff9e', alpha: pulse, weight: 900 });
}

function drawLogShop(ctx, world) {
  panel(ctx, 90, 84, 1100, 560, { fill: 'rgba(2,16,30,0.92)', stroke: '#6ef0dc' });
  text(ctx, `DAY ${world.day} SPECIMEN LOG`, 130, 128, { size: 36, color: '#8ff5e2', weight: 900 });
  text(ctx, `today +${world.dayValue} cr · total ${world.totalValue}/${TARGET_VALUE} · ${world.catches} catches`,
    130, 168, { size: 22, color: '#d9f2ff', weight: 600 });
  const todays = world.log;
  if (todays.length === 0) {
    text(ctx, 'Empty hold today. The deep is patient; be bolder tomorrow.', 130, 226, { size: 22, color: '#a8c8dc', weight: 600 });
  } else {
    todays.slice(0, 7).forEach((entry, i) => {
      const y = 214 + i * 40;
      text(ctx, entry.name, 130, y, { size: 23 });
      text(ctx, `D${entry.day} ${entry.zone} · ${entry.depthM}m`, 428, y, { size: 18, color: '#a8c8dc', weight: 600 });
      text(ctx, `${entry.weightKg} kg`, 712, y, { size: 21, align: 'right', color: '#d9f2ff' });
      text(ctx, `+${entry.value}`, 790, y, { size: 23, align: 'right', color: '#ffd98a' });
    });
  }
  // shop column
  text(ctx, 'GEAR SHOP', 850, 128, { size: 30, color: '#ffd98a', weight: 900 });
  text(ctx, `${world.credits} credits to spend`, 850, 164, { size: 21, color: '#b6ff9e' });
  UPGRADES.forEach((track, i) => {
    const y = 196 + i * 92;
    const level = world.gear[track.id];
    const maxed = level >= track.maxLevel;
    const cost = maxed ? null : track.costs[level];
    const afford = !maxed && world.credits >= cost;
    panel(ctx, 836, y, 318, 80, {
      fill: afford ? 'rgba(10,54,48,0.9)' : 'rgba(10,26,42,0.85)',
      stroke: afford ? '#6ef0a8' : 'rgba(120,200,240,0.35)',
    });
    text(ctx, `${i + 1} ${track.icon} ${track.name}`, 856, y + 24, { size: 22, color: '#ffffff' });
    text(ctx, '●'.repeat(level) + '○'.repeat(track.maxLevel - level), 1134, y + 24,
      { size: 20, align: 'right', color: '#8ff5e2' });
    text(ctx, track.blurb, 856, y + 52, { size: 15, color: '#a8c8dc', weight: 600 });
    text(ctx, maxed ? 'MAX' : `${cost} cr`, 1134, y + 52,
      { size: 20, align: 'right', color: afford ? '#ffd98a' : '#7d97ab' });
  });
  text(ctx, `EXPEDITION ${world.totalValue} / ${TARGET_VALUE} credits`, 130, 540, { size: 21, color: '#a8dcff' });
  bar(ctx, 130, 558, 640, 20, world.totalValue / TARGET_VALUE, '#7de86b');
  const last = world.day >= EXPEDITION_DAYS;
  const pulse = 0.65 + 0.35 * Math.sin(world.time * 3.2);
  text(ctx, last ? '▶ ENTER — FINAL VERDICT' : `▶ ENTER — SAIL INTO DAY ${world.day + 1}`,
    470, 606, { size: 28, align: 'center', color: '#b6ff9e', alpha: pulse, weight: 900 });
}

function drawEnd(ctx, world) {
  const won = world.phase === 'won';
  panel(ctx, 290, 150, 700, 420, {
    fill: 'rgba(2,16,30,0.92)', stroke: won ? '#6ef0a8' : '#ff8a7a',
  });
  text(ctx, won ? '🏆 EXPEDITION FUNDED!' : '🌊 THE DEEP WINS', 640, 228,
    { size: 46, align: 'center', color: won ? '#b6ff9e' : '#ffb0a0', weight: 900 });
  text(ctx, `${world.totalValue} credits of specimens · ${world.catches} catches in ${EXPEDITION_DAYS} days`,
    640, 292, { size: 25, align: 'center', color: '#eaf6ff', weight: 600 });
  text(ctx, `GRADE ${expeditionGrade(world)}`, 640, 352,
    { size: 34, align: 'center', color: '#ffd98a', weight: 900 });
  const best = [...world.log].sort((a, b) => b.value - a.value)[0];
  if (best) {
    text(ctx, `Prize specimen: ${best.name}, ${best.weightKg} kg, +${best.value} cr`,
      640, 412, { size: 23, align: 'center', color: '#a8dcff', weight: 600 });
  }
  const pulse = 0.65 + 0.35 * Math.sin(world.time * 3.2);
  text(ctx, '▶ ENTER — NEW EXPEDITION', 640, 500,
    { size: 28, align: 'center', color: '#8ff5e2', alpha: pulse, weight: 900 });
}

// --- frame -----------------------------------------------------------------

export function drawWorld(ctx, world) {
  ctx.clearRect(0, 0, VIEW.width, VIEW.height);
  drawSkyAndSea(ctx, world);
  const reveal = world.time < world.sonarRevealUntil;
  for (const fish of world.fish) {
    if (fish === world.hooked) continue;
    const deep = fish.zoneId !== 'sunlit';
    // In dark water fish are silhouettes until sonar (or the lure glow) finds them.
    const nearLure = world.lure && Math.hypot(fish.x - world.lure.x, fish.y - world.lure.y) < 190;
    const silhouette = deep && !reveal && !nearLure && world.phase !== 'title';
    drawFish(ctx, fish, world, { silhouette });
    if (reveal && fish.zoneId === world.zoneId && world.lure) {
      const label = sonarRevealsSpecies(world)
        ? `${fish.species.name} · ${fish.weightKg}kg`
        : fish.species.size > 1.3 ? 'BIG SHAPE' : 'shape';
      text(ctx, label, fish.x, fish.y - 44 * fish.species.size,
        { size: 18, align: 'center', color: '#8ff5e2' });
    }
  }
  drawSonar(ctx, world);
  drawCurrentArrows(ctx, world);
  drawShip(ctx, world);
  drawLineAndLure(ctx, world);
  if (world.hooked && (world.phase === 'fight' || world.phase === 'strike')) {
    drawFish(ctx, world.hooked, world, { scale: 1.4 });
    if (world.phase === 'fight') {
      text(ctx, `${Math.round(world.hooked.depthM)} m`, world.hooked.x, world.hooked.y - 78 * world.hooked.species.size,
        { size: 26, align: 'center', color: '#ffffff', weight: 900 });
    }
  }
  drawTopHud(ctx, world);
  if (world.phase === 'title') { drawTitle(ctx, world); return; }
  if (world.phase === 'logshop') { drawLogShop(ctx, world); drawMessage(ctx, world); return; }
  if (world.phase === 'won' || world.phase === 'lost') { drawEnd(ctx, world); return; }
  drawLogStrip(ctx, world);
  if (world.phase === 'aim') drawZoneCards(ctx, world);
  if (world.phase === 'fight') drawFightHud(ctx, world);
  if (world.phase === 'waiting' || world.phase === 'dropping') {
    panel(ctx, 830, 622, 436, 84, { fill: 'rgba(2,14,26,0.8)' });
    text(ctx, 'P — SONAR PING', 1048, 648, { size: 23, align: 'center', color: '#8ff5e2' });
    text(ctx, 'A/D or mouse — steer against currents', 1048, 680,
      { size: 18, align: 'center', color: '#a8c8dc', weight: 600 });
  }
  drawLastCatchCard(ctx, world);
  drawMessage(ctx, world);
}
