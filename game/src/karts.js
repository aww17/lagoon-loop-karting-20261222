// Karts and how they move: arcade physics for the player (accelerate,
// steer, drift for a mini-boost), spline-following rivals with their own
// racing lines, and the shared effects — boost flames, shields, spins.

import { GRID, N, START_INDEX, TRACK_WIDTH, bendAhead, nearestSample, onShortcut, pointAt, wrapIndex } from './track.js';
import { drawItem, useItem } from './items.js';

export const RACERS = [
  { name: 'YOU', colour: '#ff4757', helmet: '#ffffff' },
  { name: 'Pippa', colour: '#ffa502', helmet: '#2f3542' },
  { name: 'Bodo', colour: '#2ed573', helmet: '#ffffff' },
  { name: 'Suki', colour: '#1e90ff', helmet: '#ffd32a' },
  { name: 'Marlo', colour: '#eccc68', helmet: '#7d3c98' },
  { name: 'Nia', colour: '#ff6b81', helmet: '#ffffff' },
  { name: 'Otto', colour: '#7bed9f', helmet: '#e84118' },
  { name: 'Zola', colour: '#a55eea', helmet: '#ffffff' },
];

export function makeKarts(rand) {
  return RACERS.map((r, id) => {
    const slot = GRID[id];
    return {
      id, ...r, isPlayer: id === 0,
      x: slot.x, y: slot.y, angle: slot.angle,
      vx: 0, vy: 0, speed: 0,
      sample: slot.sample, progress: ((slot.sample - START_INDEX + N * 1.5) % N) - N / 2,
      lap: 1, finished: false, finishTime: 0, place: id + 1,
      item: null, boost: 0, shield: 0, spin: 0,
      drift: 0, driftCharge: 0, offTrack: false,
      skill: 0.87 + rand() * 0.13, line: (rand() - 0.5) * 32,
      wobble: rand() * Math.PI * 2, itemTimer: 2 + rand() * 4,
    };
  });
}

const TOP_SPEED = 252;      // px/s on asphalt
const BOOST_SPEED = 348;
const GRASS_SPEED = 118;

function surfaceCap(kart) {
  if (kart.boost > 0) return BOOST_SPEED;
  if (!kart.offTrack) return TOP_SPEED;
  return onShortcut(kart.x, kart.y) ? 168 : GRASS_SPEED;
}

/** Shared integration: grip turns velocity toward the nose, drag bleeds it. */
function integrate(kart, dt, throttle, steer, wantDrift) {
  const cap = surfaceCap(kart) * (kart.isPlayer ? 1 : kart.skill);
  const accel = kart.boost > 0 ? 340 : 215;
  if (kart.spin > 0) {
    kart.angle += dt * 11;
    kart.vx *= Math.pow(0.12, dt); kart.vy *= Math.pow(0.12, dt);
  } else {
    const speedNow = Math.hypot(kart.vx, kart.vy);
    const fwdNow = kart.vx * Math.cos(kart.angle) + kart.vy * Math.sin(kart.angle);
    const turnRate = (wantDrift ? 3.5 : 2.45) * Math.min(1, speedNow / 90 + 0.25);
    // Steering inverts only when actually reversing, never while braking.
    kart.angle += steer * turnRate * dt * (fwdNow < -5 ? -1 : 1);
    kart.drift = wantDrift && speedNow > 130 && Math.abs(steer) > 0.1
      ? Math.min(1, kart.drift + dt * 3) : Math.max(0, kart.drift - dt * 5);
    if (kart.drift > 0.4) kart.driftCharge = Math.min(1.4, kart.driftCharge + dt);
    else if (kart.driftCharge > 0.45) { kart.boost = Math.max(kart.boost, 0.55 + kart.driftCharge * 0.4); kart.driftCharge = 0; }
    else kart.driftCharge = 0;

    const fx = Math.cos(kart.angle), fy = Math.sin(kart.angle);
    kart.vx += fx * throttle * accel * dt;
    kart.vy += fy * throttle * accel * dt;
    // Grip: kill sideways velocity, less of it while drifting.
    const grip = kart.drift > 0.4 ? 2.2 : 7.5;
    const fwd = kart.vx * fx + kart.vy * fy;
    const sideX = kart.vx - fx * fwd, sideY = kart.vy - fy * fwd;
    const keep = Math.exp(-grip * dt);
    kart.vx = fx * fwd + sideX * keep;
    kart.vy = fy * fwd + sideY * keep;
  }
  const drag = Math.exp(-(kart.offTrack && kart.boost <= 0 ? 1.15 : 0.32) * dt);
  kart.vx *= drag; kart.vy *= drag;
  const sp = Math.hypot(kart.vx, kart.vy);
  if (sp > cap) { kart.vx *= cap / sp; kart.vy *= cap / sp; }
  kart.x += kart.vx * dt; kart.y += kart.vy * dt;
  kart.x = Math.max(26, Math.min(1254, kart.x));
  kart.y = Math.max(26, Math.min(694, kart.y));
  kart.speed = Math.hypot(kart.vx, kart.vy);
  kart.boost = Math.max(0, kart.boost - dt);
  kart.shield = Math.max(0, kart.shield - dt);
  kart.spin = Math.max(0, kart.spin - dt);
}

function updateProgress(kart, race) {
  const near = nearestSample(kart.x, kart.y, kart.sample);
  let delta = near.index - kart.sample;
  if (delta > N / 2) delta -= N;
  if (delta < -N / 2) delta += N;
  kart.sample = near.index;
  kart.progress += delta;
  kart.offTrack = near.dist > TRACK_WIDTH / 2 - 4 && !onShortcut(kart.x, kart.y);
  const lapNow = Math.floor(kart.progress / N) + 1;
  if (lapNow > kart.lap && !kart.finished) {
    kart.lap = lapNow;
    if (kart.lap > race.laps) {
      kart.finished = true;
      kart.finishTime = race.time;
      race.finishOrder.push(kart.id);
      if (kart.isPlayer) race.playerFinishedAt = race.time;
    } else if (kart.isPlayer) {
      race.toast = kart.lap === race.laps ? 'FINAL LAP!' : `LAP ${kart.lap} / ${race.laps}`;
      race.toastAt = race.time;
    }
  }
}

function driveAI(kart, race, dt) {
  const look = 13 + kart.speed * 0.075;
  const wob = Math.sin(race.time * 0.7 + kart.wobble) * 8;
  const target = pointAt(kart.sample + look, kart.line + wob);
  let diff = Math.atan2(target.y - kart.y, target.x - kart.x) - kart.angle;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  const bend = bendAhead(kart.sample + 30);
  // Gentle rubber-banding keeps the pack honest but beatable.
  const player = race.karts[0];
  const gap = (player.progress - kart.progress) / N;
  const pace = Math.max(0.88, Math.min(1.1, 1 + gap * 0.35));
  const wantSpeed = TOP_SPEED * kart.skill * pace * (1 - bend * 0.5) * (Math.abs(diff) > 0.7 ? 0.55 : 1);
  const throttle = kart.speed < wantSpeed ? 1 : -0.45;
  integrate(kart, dt, throttle, Math.max(-1, Math.min(1, diff * 3.1)), bend > 0.62 && kart.speed > 170);
  kart.itemTimer -= dt;
  if (kart.item && kart.itemTimer <= 0) {
    const msg = useItem(kart, race);
    if (msg && kart.place <= 3) { race.toast = msg; race.toastAt = race.time; }
    kart.itemTimer = 3 + race.rand() * 5;
  }
}

export function stepKarts(race, input, dt) {
  for (const kart of race.karts) {
    if (race.phase === 'countdown') { kart.speed = 0; continue; }
    if (kart.isPlayer && !kart.finished) {
      let steer = input.steer;
      if (input.mouseSteer !== null) {
        let diff = input.mouseSteer - kart.angle;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        steer = Math.max(-1, Math.min(1, diff * 2.2));
      }
      integrate(kart, dt, input.throttle, steer, input.drift);
    } else {
      driveAI(kart, race, dt);
    }
    updateProgress(kart, race);
  }
  // Soft kart-to-kart bumps.
  for (let i = 0; i < race.karts.length; i++) {
    for (let j = i + 1; j < race.karts.length; j++) {
      const a = race.karts[i], b = race.karts[j];
      const dx = b.x - a.x, dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      if (d > 0.01 && d < 34) {
        const push = (34 - d) / 2, ux = dx / d, uy = dy / d;
        a.x -= ux * push; a.y -= uy * push;
        b.x += ux * push; b.y += uy * push;
        const swap = (a.vx - b.vx) * ux + (a.vy - b.vy) * uy;
        if (swap > 0) {
          a.vx -= swap * ux * 0.7; a.vy -= swap * uy * 0.7;
          b.vx += swap * ux * 0.7; b.vy += swap * uy * 0.7;
        }
      }
    }
  }
  // Places by total progress; finishers keep their order.
  const ranked = [...race.karts].sort((a, b) =>
    (b.finished - a.finished) || (a.finished ? a.finishTime - b.finishTime : b.progress - a.progress));
  ranked.forEach((k, i) => { k.place = i + 1; });
  race.ranked = ranked;
}

/** Pods, pads and slicks: everything a kart can run over. */
export function stepPickups(race, dt) {
  for (const row of race.pods) for (const pod of row) {
    pod.taken = Math.max(0, pod.taken - dt);
    if (pod.taken > 0) continue;
    for (const kart of race.karts) {
      if (!kart.item && Math.hypot(kart.x - pod.x, kart.y - pod.y) < 30) {
        kart.item = drawItem(kart.place, race.karts.length, race.rand);
        kart.itemTimer = 1.2 + race.rand() * 3.5;
        pod.taken = 6;
        if (kart.isPlayer) { race.toast = `Picked up: ${kart.item === 'mango' ? 'Turbo Mango' : kart.item === 'bubble' ? 'Bubble Shield' : 'Coconut Slick'}`; race.toastAt = race.time; }
        break;
      }
    }
  }
  for (const pad of race.pads) {
    for (const kart of race.karts) {
      if (Math.hypot(kart.x - pad.x, kart.y - pad.y) < 34 && kart.spin <= 0) {
        kart.boost = Math.max(kart.boost, 0.85);
      }
    }
  }
  for (const slick of race.slicks) {
    slick.age += dt;
    for (const kart of race.karts) {
      if (slick.age < 0.8 && kart.id === slick.owner) continue;
      if (kart.spin > 0 || Math.hypot(kart.x - slick.x, kart.y - slick.y) > 26) continue;
      if (kart.shield > 0) {
        kart.shield = 0; slick.age = 99;
        if (kart.isPlayer) { race.toast = 'Bubble Shield saved you!'; race.toastAt = race.time; }
      } else {
        kart.spin = 1.15; slick.age = 99;
        race.toast = `${kart.name} spun on a Coconut Slick!`;
        race.toastAt = race.time;
      }
    }
  }
  race.slicks = race.slicks.filter((s) => s.age < 26);
}
