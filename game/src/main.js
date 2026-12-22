// Lagoon Loop Karting — race orchestration: countdown on the grid, three
// laps against seven rivals, gift-pod items, drift boosts, and a results
// table. Rendering, physics, items, HUD, input and sound each live in
// their own module; this file wires them into one race loop.

import { BOOST_PADS, POD_ROWS } from './track.js';
import { makeKarts, stepKarts, stepPickups } from './karts.js';
import { useItem } from './items.js';
import { drawWorld } from './render.js';
import { drawHud } from './hud.js';
import { makeInput } from './input.js';
import { makeAudio } from './audio.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');
const audio = makeAudio();
const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') ?? 7) || 7;

let rngState = seed * 2654435761 >>> 0;
function rand() {
  rngState ^= rngState << 13; rngState ^= rngState >>> 17; rngState ^= rngState << 5;
  return (rngState >>> 0) / 4294967296;
}

export function newRace() {
  const karts = makeKarts(rand);
  return {
    karts, ranked: [...karts], laps: 3,
    phase: 'countdown', countdown: 3.4, lastBeep: 4,
    time: 0, toast: '', toastAt: -9,
    pods: POD_ROWS.map((row) => row.map((p) => ({ ...p, taken: 0 }))),
    pads: BOOST_PADS, slicks: [], particles: [],
    finishOrder: [], playerFinishedAt: 0, rand,
  };
}

let race = newRace();
const shot = params.get('shot');
if (shot) stageShot(race, shot);

const input = makeInput(canvas, {
  onItem() {
    audio.unlock();
    const player = race.karts[0];
    const before = player.item;
    const msg = useItem(player, race);
    if (msg) {
      race.toast = msg; race.toastAt = race.time;
      if (before === 'mango') audio.boost();
      else if (before === 'bubble') audio.shield();
    }
  },
  onConfirm() {
    audio.unlock();
    if (race.phase === 'finished') restart();
  },
  onRestart() { restart(); },
  onMute() { race.toast = audio.toggleMute() ? 'Sound off' : 'Sound on'; race.toastAt = race.time; },
});

function restart() {
  race = newRace();
  status.textContent = 'New race: on the grid, three laps.';
}

function spawnParticles(dt) {
  for (const kart of race.karts) {
    if (kart.boost > 0 && rand() < 0.85) {
      race.particles.push({
        x: kart.x - Math.cos(kart.angle) * 30, y: kart.y - Math.sin(kart.angle) * 30,
        vx: -kart.vx * 0.25 + (rand() - 0.5) * 40, vy: -kart.vy * 0.25 + (rand() - 0.5) * 40,
        life: 0.4, maxLife: 0.4, size: 4 + rand() * 5, colour: rand() < 0.5 ? '#ff9f1c' : '#ffd32a',
      });
    }
    if (kart.drift > 0.4 && kart.speed > 130) {
      race.particles.push({
        x: kart.x - Math.cos(kart.angle) * 18, y: kart.y - Math.sin(kart.angle) * 18,
        vx: (rand() - 0.5) * 70, vy: (rand() - 0.5) * 70,
        life: 0.45, maxLife: 0.45, size: 3 + rand() * 4,
        colour: kart.driftCharge > 0.45 ? '#54d8e8' : '#f4f6f8',
      });
    }
    if (kart.offTrack && kart.speed > 70 && rand() < 0.6) {
      race.particles.push({
        x: kart.x, y: kart.y + 8, vx: (rand() - 0.5) * 50, vy: (rand() - 0.5) * 50,
        life: 0.6, maxLife: 0.6, size: 4 + rand() * 5, colour: '#c9e7b8',
      });
    }
  }
  for (const p of race.particles) {
    p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt;
  }
  race.particles = race.particles.filter((p) => p.life > 0);
}

let last = performance.now();
let announcedLap = 1;
function frame(now) {
  // Screenshot scenes (?shot=…) hold their staged moment still.
  const dt = shot ? 0 : Math.min(0.033, (now - last) / 1000);
  last = now;

  if (race.phase === 'countdown') {
    race.countdown -= dt;
    const beep = Math.ceil(race.countdown);
    if (beep !== race.lastBeep && beep >= 0 && beep <= 3) {
      race.lastBeep = beep;
      audio.countdown(beep === 0);
    }
    if (race.countdown <= -0.55) {
      race.phase = 'racing';
      race.toast = 'GO!'; race.toastAt = race.time;
    }
  } else if (race.phase === 'racing') {
    race.time += dt;
    const player = race.karts[0];
    stepKarts(race, input.poll(player), dt);
    stepPickups(race, dt);
    spawnParticles(dt);
    if (player.lap !== announcedLap) {
      announcedLap = player.lap;
      audio.lap(player.lap === race.laps);
      status.textContent = player.lap > race.laps
        ? `Finished ${player.place} of 8.`
        : `Lap ${player.lap} of ${race.laps}, place ${player.place} of 8.`;
    }
    if (player.finished) {
      race.phase = 'finished';
      audio.finish(player.place === 1);
      status.textContent = `Race over. You finished place ${player.place} of 8. Press Enter to race again.`;
    }
  } else {
    // Finished: rivals cruise home behind the results table.
    race.time += dt;
    stepKarts(race, { throttle: 0, steer: 0, drift: false, mouseSteer: null }, dt);
    spawnParticles(dt);
  }

  // Letterbox the fixed 1280x720 field into any window shape.
  const scale = Math.min(canvas.width / 1280, canvas.height / 720);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#0d3b34';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.setTransform(scale, 0, 0, scale, (canvas.width - 1280 * scale) / 2, (canvas.height - 720 * scale) / 2);
  drawWorld(ctx, race);
  drawHud(ctx, race);
  requestAnimationFrame(frame);
}

function resize() {
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;
}
window.addEventListener('resize', resize);
resize();
status.textContent = 'Lagoon Loop Karting: on the grid. WASD or arrows drive, Shift drifts, Space uses your item.';
requestAnimationFrame(frame);
