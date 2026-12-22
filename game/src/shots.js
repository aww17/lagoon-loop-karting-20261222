// Deterministic staged scenes for the entry screenshots (?shot=race|grid|
// final|finish). Each one places the real karts, items and HUD into a
// genuine mid-race state using the game's own physics fields — the same
// render path a player sees, frozen at a readable moment.

import { N, pointAt } from './track.js';

function place(kart, sample, lateral, lap, speed = 215) {
  const p = pointAt(sample, lateral);
  kart.x = p.x; kart.y = p.y; kart.angle = p.angle;
  kart.vx = Math.cos(p.angle) * speed;
  kart.vy = Math.sin(p.angle) * speed;
  kart.speed = speed;
  kart.sample = ((Math.round(sample) % N) + N) % N;
  kart.lap = lap;
  kart.progress = (lap - 1) * N + kart.sample;
}

function rank(race) {
  race.ranked = [...race.karts].sort((a, b) => b.progress - a.progress);
  race.ranked.forEach((k, i) => { k.place = i + 1; });
}

export function stageShot(race, shot) {
  const [you, pippa, bodo, suki, marlo, nia, otto, zola] = race.karts;
  race.phase = 'racing';
  race.countdown = -1;

  if (shot === 'grid') {
    race.phase = 'countdown';
    race.countdown = 1.6;
    race.time = 0;
    return;
  }

  if (shot === 'race') {
    // Lap 2 on the bottom straight: you boost past Pippa toward the pods,
    // Bodo shielded ahead, a slick waiting behind, pack strung round the loop.
    race.time = 26.4;
    place(suki, 205, -14, 2, 228);
    place(bodo, 180, 16, 2, 222); bodo.shield = 4;
    place(you, 140, -20, 2, 330); you.boost = 1.2; you.item = 'mango'; you.driftCharge = 0.7;
    place(pippa, 116, 22, 2, 238);
    place(marlo, 92, -8, 2, 224);
    place(nia, 64, 14, 2, 218);
    place(otto, 36, -16, 2, 212);
    place(zola, 648, 10, 1, 205);
    race.slicks.push({ x: pointAt(124, 26).x, y: pointAt(124, 26).y, owner: 4, age: 4 });
    race.toast = 'Turbo Mango lit — chasing 2nd!';
    race.toastAt = race.time - 0.3;
    rank(race);
    return;
  }

  if (shot === 'final') {
    // Final lap at the hairpin: you drift the shortcut entry in the lead,
    // shield up, rivals stacked behind, pods and boost pad in frame.
    race.time = 44.8;
    place(you, 648, -6, 3, 246); you.shield = 5; you.item = 'slick'; you.drift = 1; you.driftCharge = 0.95;
    you.angle += 0.42;
    place(suki, 604, 18, 3, 232);
    place(pippa, 560, -22, 3, 226);
    place(bodo, 516, 10, 3, 220); bodo.boost = 0.9;
    place(nia, 472, -14, 3, 214);
    place(marlo, 428, 20, 3, 208);
    place(otto, 384, -6, 3, 202);
    place(zola, 340, 14, 3, 196);
    race.slicks.push({ x: pointAt(662, -24).x, y: pointAt(662, -24).y, owner: 0, age: 3 });
    race.toast = 'FINAL LAP — you lead!';
    race.toastAt = race.time - 0.3;
    rank(race);
    return;
  }

  if (shot === 'finish') {
    // Crossing the line first: results table over the live circuit.
    race.time = 54.6;
    place(you, 54, -10, 4, 240);
    you.finished = true; you.finishTime = 54.6; you.boost = 0.8;
    place(suki, 300, 14, 3, 226);
    place(pippa, 262, -18, 3, 220);
    place(bodo, 224, 8, 3, 214);
    place(nia, 186, -12, 3, 208);
    place(marlo, 150, 18, 3, 202);
    place(otto, 112, -8, 3, 198);
    place(zola, 76, 12, 3, 192);
    race.playerFinishedAt = 54.6;
    race.phase = 'finished';
    rank(race);
    // The winner ranks first even though raw progress wraps the line.
    race.ranked = [you, ...race.ranked.filter((k) => k !== you)];
    race.ranked.forEach((k, i) => { k.place = i + 1; });
  }
}
