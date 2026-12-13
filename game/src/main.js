// ABYSSAL ANGLER — boot, input (keyboard + mouse), and the frame loop.
// ?seed=N makes a run reproducible; ?shot=<scene> stages a screenshot.

import { UPGRADES, ZONES } from './config.js';
import { ensureAudio, isMuted, sfx, toggleMute } from './audio.js';
import { drawWorld } from './render.js';
import { stageShot } from './shots.js';
import {
  buyUpgrade, createWorld, dropLure, nextDay, setHook, sonarPing,
  startExpedition, stepWorld,
} from './world.js';

const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') ?? 20261213) || 20261213;
const world = createWorld(seed);

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

const input = { left: false, right: false, reel: false, mouseX: null, mouseActive: false };
let reelTickAt = 0;
let strainAt = 0;

function pressAction() {
  ensureAudio();
  if (world.phase === 'title') { startExpedition(world); sfx.splash(); }
  else if (world.phase === 'aim') { if (dropLure(world)) sfx.drop(); }
  else if (world.phase === 'strike') { if (setHook(world)) sfx.hook(); }
  else if (world.phase === 'logshop') { if (nextDay(world)) sfx.splash(); }
  else if (world.phase === 'won' || world.phase === 'lost') { startExpedition(world); }
}

function onKeyDown(event) {
  const key = event.key.toLowerCase();
  if ([' ', 'arrowleft', 'arrowright', 'arrowup', 'arrowdown'].includes(key)) event.preventDefault();
  ensureAudio();
  if (key === 'a' || key === 'arrowleft') input.left = true;
  if (key === 'd' || key === 'arrowright') input.right = true;
  if (key === ' ') {
    if (!event.repeat) {
      if (world.phase === 'strike' || world.phase === 'aim') pressAction();
    }
    input.reel = true;
  }
  if (key === 'enter' && !event.repeat) pressAction();
  if (key === 'm' && !event.repeat) toggleMute();
  if (key === 'r' && !event.repeat && world.phase !== 'title') startExpedition(world);
  if (key === 'p' && !event.repeat) { if (sonarPing(world)) sfx.ping(); }
  if (key === 'q' && !event.repeat) world.drag = Math.max(0, world.drag - 1);
  if (key === 'e' && !event.repeat) world.drag = Math.min(2, world.drag + 1);
  if (!event.repeat && ['1', '2', '3', '4'].includes(key)) {
    const index = Number(key) - 1;
    if (world.phase === 'logshop') {
      if (buyUpgrade(world, UPGRADES[index].id)) sfx.buy(); else sfx.denied();
    } else if (world.phase === 'aim' && ZONES[index]) {
      world.zoneId = ZONES[index].id;
    }
  }
}

function onKeyUp(event) {
  const key = event.key.toLowerCase();
  if (key === 'a' || key === 'arrowleft') input.left = false;
  if (key === 'd' || key === 'arrowright') input.right = false;
  if (key === ' ') input.reel = false;
}

function canvasPoint(event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (event.clientX - rect.left) * (canvas.width / rect.width),
    y: (event.clientY - rect.top) * (canvas.height / rect.height),
  };
}

function onMouseMove(event) {
  const point = canvasPoint(event);
  input.mouseX = point.x;
  input.mouseActive = true;
}

function onMouseDown(event) {
  ensureAudio();
  const point = canvasPoint(event);
  input.mouseX = point.x;
  input.mouseActive = true;
  input.reel = true;
  if (world.phase === 'aim') {
    // Clicking a zone card selects it; clicking the water drops there.
    const cardIndex = ZONES.findIndex((_, i) => {
      const x = 430 + i * 272;
      return point.x >= x && point.x <= x + 256 && point.y >= 592 && point.y <= 696;
    });
    if (cardIndex >= 0) { world.zoneId = ZONES[cardIndex].id; return; }
    if (point.y > 130 && point.y < 560) { if (dropLure(world)) sfx.drop(); return; }
  }
  if (world.phase === 'logshop') {
    const shopIndex = UPGRADES.findIndex((_, i) => {
      const y = 196 + i * 92;
      return point.x >= 836 && point.x <= 1154 && point.y >= y && point.y <= y + 80;
    });
    if (shopIndex >= 0) {
      if (buyUpgrade(world, UPGRADES[shopIndex].id)) sfx.buy(); else sfx.denied();
      return;
    }
  }
  if (world.phase !== 'fight') pressAction();
}

function onMouseUp() { input.reel = false; }

window.addEventListener('keydown', onKeyDown);
window.addEventListener('keyup', onKeyUp);
canvas.addEventListener('mousemove', onMouseMove);
canvas.addEventListener('mousedown', onMouseDown);
window.addEventListener('mouseup', onMouseUp);

// Sound cues that follow state changes the sim does not announce directly.
let lastPhase = world.phase;
let lastCatches = world.catches;
function followStateSounds() {
  if (world.phase === 'strike' && lastPhase !== 'strike') sfx.strike();
  if (world.catches > lastCatches) { sfx.splash(); sfx.coin(); }
  if (world.phase === 'won' && lastPhase !== 'won') sfx.fanfare();
  if (world.phase === 'aim' && lastPhase === 'fight') sfx.snap();
  lastPhase = world.phase;
  lastCatches = world.catches;
  if (world.phase === 'fight' && input.reel && world.time - reelTickAt > 0.09) {
    reelTickAt = world.time;
    sfx.reelTick();
  }
  if (world.phase === 'fight' && world.tension > 0.85 && world.time - strainAt > 0.4) {
    strainAt = world.time;
    sfx.strain();
  }
}

const shot = params.get('shot');
if (shot) stageShot(world, shot);

let lastTimestamp = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - lastTimestamp) / 1000);
  lastTimestamp = now;
  stepWorld(world, dt, input);
  followStateSounds();
  drawWorld(ctx, world);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// Headless playtests read (never write) this handle to verify real play.
window.__abyssal = {
  world,
  input,
  muted: () => isMuted(),
};
