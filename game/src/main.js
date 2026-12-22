// Lagoon Loop Karting — race orchestration: states (title, countdown,
// racing, results), keyboard input, camera, lap/position tracking, item
// pickups, particle emission and the four ?shot= screenshot setups.

import { buildTrack, pointAt, nearestOnTrack, WORLD, SAND_HALF } from './track.js';
import { RACERS, makeKart, stepKart, collideKarts, aiInput, aiWantsItem, drawKart } from './karts.js';
import { makePods, updatePods, drawPods, rollItem, useItem, drawSlicks, updateSlicks } from './items.js';
import { Particles } from './fx.js';
import { VIEW, drawHud, drawBanner, drawCountdown, drawTitle, drawResults, ordinal } from './hud.js';
import { Sound } from './audio.js';

const TOTAL_LAPS = 3;
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const sound = new Sound();

// Seeded RNG so the island decor is identical on every load.
function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const track = buildTrack(mulberry32(20261222));
const particles = new Particles();
const karts = RACERS.map((spec, i) => makeKart(spec, i));
const player = karts[0];
let pods = makePods(track);
let slicks = [];

let state = 'title'; // title | countdown | racing | results
let raceTime = 0;
let clock = 0;               // wall-clock-ish time for animations
let countdownElapsed = 0;
let lastCountShown = 99;
let banner = null;
let finishCelebration = 0;   // seconds until the results table appears
let results = [];
let wrongWay = false;
let wrongWayTimer = 0;
const camera = { x: WORLD.w / 2, y: WORLD.h / 2, zoom: 0.62 };

// ------------------------------------------------------------------ input

const keys = new Set();
const KEYMAP = {
  KeyW: 'up', ArrowUp: 'up',
  KeyS: 'down', ArrowDown: 'down',
  KeyA: 'left', ArrowLeft: 'left',
  KeyD: 'right', ArrowRight: 'right',
  ShiftLeft: 'drift', ShiftRight: 'drift',
};

window.addEventListener('keydown', (e) => {
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
  sound.ensure();
  if (e.repeat) return;
  const mapped = KEYMAP[e.code];
  if (mapped) keys.add(mapped);
  if (e.code === 'Space') tryUsePlayerItem();
  if (e.code === 'KeyM') sound.toggleMute();
  if (e.code === 'KeyR' && state !== 'title') startCountdown();
  if (e.code === 'Enter') {
    if (state === 'title' || state === 'results') startCountdown();
  }
});
window.addEventListener('keyup', (e) => {
  const mapped = KEYMAP[e.code];
  if (mapped) keys.delete(mapped);
});
canvas.addEventListener('pointerdown', () => {
  sound.ensure();
  if (state === 'title' || state === 'results') startCountdown();
});

function playerInput() {
  return {
    throttle: (keys.has('up') ? 1 : 0) - (keys.has('down') ? 1 : 0),
    steer: (keys.has('right') ? 1 : 0) - (keys.has('left') ? 1 : 0),
    drift: keys.has('drift'),
  };
}

function tryUsePlayerItem() {
  if (state !== 'racing') return;
  const used = useItem(player, slicks);
  if (used) onItemUsed(player, used);
}

function onItemUsed(kart, used) {
  if (used === 'boost') {
    particles.burst(kart.x, kart.y, 16, { color: ['#ff9f1c', '#ffd166', '#ffffff'], speed: 90, life: 0.4 });
    if (kart.isPlayer) sound.boost();
  } else if (used === 'shield') {
    particles.burst(kart.x, kart.y, 18, { color: ['#aee9ff', '#4cc9f0'], speed: 110, life: 0.5 });
    if (kart.isPlayer) sound.shieldUp();
  } else if (used === 'slick' && kart.isPlayer) {
    sound.dropSlick();
  }
}

// -------------------------------------------------------------- race flow

function placeKart(kart, s, offset, speed, lapBase = 0) {
  const p = pointAt(track, s, offset);
  kart.x = p.x;
  kart.y = p.y;
  kart.angle = p.angle;
  kart.vx = Math.cos(p.angle) * speed;
  kart.vy = Math.sin(p.angle) * speed;
  kart.idx = p.idx;
  const wrapped = ((s % track.length) + track.length) % track.length;
  kart.sPos = wrapped;
  kart.prevS = wrapped;
  kart.total = lapBase * track.length + (s < 0 ? s : wrapped);
  kart.side = offset;
}

function resetRace() {
  pods = makePods(track);
  slicks = [];
  particles.clear();
  raceTime = 0;
  banner = null;
  results = [];
  finishCelebration = 0;
  wrongWay = false;
  wrongWayTimer = 0;
  // Grid: two columns behind the start line, player in 5th slot.
  const slotOrder = [1, 2, 3, 4, 0, 5, 6, 7];
  slotOrder.forEach((kartIndex, slot) => {
    const kart = karts[kartIndex];
    const row = Math.floor(slot / 2);
    const col = slot % 2;
    placeKart(kart, -42 - row * 57, col === 0 ? 27 : -27, 0);
    kart.item = null;
    kart.boostTimer = 0;
    kart.shieldTimer = 0;
    kart.spinTimer = 0;
    kart.drifting = false;
    kart.driftCharge = 0;
    kart.lap = 1;
    kart.finished = false;
    kart.finishTime = 0;
    kart.lapStart = 0;
    kart.lastLap = 0;
    kart.bestLap = 0;
    kart.position = slot + 1;
    kart.aiItemDelay = 0;
  });
  snapCameraToGrid();
}

function snapCameraToGrid() {
  const p = pointAt(track, -110, 0);
  camera.x = p.x;
  camera.y = p.y;
  camera.zoom = 0.86;
}

function startCountdown() {
  resetRace();
  state = 'countdown';
  countdownElapsed = 0;
  lastCountShown = 99;
}

function showBanner(label, sub = '', ttl = 2.2) {
  banner = { label, sub, age: 0, ttl };
}

function updateRankings() {
  const sorted = [...karts].sort((a, b) => {
    if (a.finished && b.finished) return a.finishTime - b.finishTime;
    if (a.finished) return -1;
    if (b.finished) return 1;
    return b.total - a.total;
  });
  sorted.forEach((kart, i) => { kart.position = i + 1; });
  return sorted;
}

function computeResults() {
  const rows = karts.map((kart) => {
    if (kart.finished) return { kart, time: kart.finishTime, projected: false };
    const remaining = TOTAL_LAPS * track.length - kart.total;
    const avg = Math.max(120, kart.total / Math.max(1, raceTime));
    return { kart, time: raceTime + remaining / avg, projected: true };
  });
  rows.sort((a, b) => a.time - b.time);
  return rows;
}

// ---------------------------------------------------------------- update

function updateKartProgress(kart) {
  const near = nearestOnTrack(track, kart.x, kart.y, kart.idx);
  kart.idx = near.idx;
  kart.side = near.side;
  kart.trackDist = near.dist;
  kart.tangent = near;
  let delta = near.s - kart.prevS;
  if (delta > track.length / 2) delta -= track.length;
  if (delta < -track.length / 2) delta += track.length;
  kart.total += delta;
  kart.prevS = near.s;
  kart.sPos = near.s;

  if (state !== 'racing' || kart.finished) return;
  const lapNow = Math.max(1, Math.min(TOTAL_LAPS, Math.floor(kart.total / track.length) + 1));
  if (lapNow > kart.lap) {
    kart.lap = lapNow;
    const lapTime = raceTime - kart.lapStart;
    kart.lapStart = raceTime;
    if (lapTime > 5) {
      kart.lastLap = lapTime;
      if (!kart.bestLap || lapTime < kart.bestLap) kart.bestLap = lapTime;
    }
    if (kart.isPlayer) {
      if (lapNow === TOTAL_LAPS) {
        showBanner('FINAL LAP!', `You are ${ordinal(kart.position)} — bring it home`);
        sound.lapJingle(true);
      } else {
        showBanner(`LAP ${lapNow}`, `${ordinal(kart.position)} of 8`);
        sound.lapJingle(false);
      }
    }
  }
  if (kart.total >= TOTAL_LAPS * track.length) {
    kart.finished = true;
    kart.finishTime = raceTime;
    if (kart.isPlayer) {
      showBanner('FINISH!', `${ordinal(kart.position)} place`, 2.6);
      particles.confetti(kart.x, kart.y - 10, 130);
      sound.finishJingle();
      finishCelebration = 1.7;
    }
  }
}

function emitKartFx(kart, dt) {
  const backX = kart.x - Math.cos(kart.angle) * 20;
  const backY = kart.y - Math.sin(kart.angle) * 20;
  if (kart.boostTimer > 0 && kart.speed > 60) {
    const flame = Math.random() < 0.5 ? '#ff9f1c' : '#ffd166';
    particles.trail(backX, backY, -kart.vx * 0.35, -kart.vy * 0.35, flame, 11, 0.3);
    particles.trail(backX, backY, -kart.vx * 0.2, -kart.vy * 0.2, '#fff3d6', 6, 0.2);
  }
  if (kart.drifting && kart.speed > 120) {
    const tier = kart.driftCharge > 1.35 ? '#ff9f1c' : kart.driftCharge > 0.65 ? '#4cc9f0' : '#e8f6ff';
    const sideX = -Math.sin(kart.angle) * 13;
    const sideY = Math.cos(kart.angle) * 13;
    particles.trail(backX + sideX, backY + sideY, -kart.vx * 0.15, -kart.vy * 0.15, tier, 5.5, 0.34);
    particles.trail(backX - sideX, backY - sideY, -kart.vx * 0.15, -kart.vy * 0.15, tier, 5.5, 0.34);
    if (Math.random() < 0.55) {
      particles.trail(backX, backY, -kart.vx * 0.1, -kart.vy * 0.1, 'rgba(240,240,240,0.8)', 9, 0.5);
    }
  }
  if (kart.offroad && kart.speed > 70 && Math.random() < 0.8) {
    const inWater = (kart.trackDist ?? 0) > SAND_HALF;
    particles.trail(
      kart.x, kart.y, -kart.vx * 0.25, -kart.vy * 0.25,
      inWater ? '#bdefff' : '#e6c98c', inWater ? 7 : 6, 0.45,
    );
  }
  if (kart.spinTimer > 0 && Math.random() < 0.7) {
    particles.trail(kart.x, kart.y - 14, 0, -26, '#ffd166', 6, 0.4);
  }
}

function updateRace(dt, scriptedPlayerInput = null) {
  raceTime += dt;
  updatePods(pods, dt);

  const ctxAi = { track, karts, slicks, player, time: clock, dt };
  for (const kart of karts) {
    let input;
    if (kart.isPlayer && !scriptedPlayerInput) input = playerInput();
    else if (kart.isPlayer) input = scriptedPlayerInput;
    else input = aiInput(kart, ctxAi);

    const near = nearestOnTrack(track, kart.x, kart.y, kart.idx);
    const events = stepKart(kart, input, dt, near);
    if (kart.isPlayer && events.length) sound.boost();
    emitKartFx(kart, dt);

    if (!kart.isPlayer && aiWantsItem(kart, ctxAi)) {
      const used = useItem(kart, slicks);
      if (used) onItemUsed(kart, used);
    }
  }
  collideKarts(karts);

  const slickEvents = [];
  updateSlicks(slicks, karts, dt, slickEvents);
  for (const ev of slickEvents) {
    ev.kart.spinDir = Math.random() < 0.5 ? -1 : 1;
    if (ev.type === 'spin') {
      particles.burst(ev.kart.x, ev.kart.y, 20, { color: ['#9b5de5', '#241b33', '#ffd166'], speed: 120 });
      if (ev.kart.isPlayer) sound.spinOut();
    } else {
      particles.burst(ev.kart.x, ev.kart.y, 26, { color: ['#aee9ff', '#4cc9f0', '#ffffff'], speed: 170, life: 0.6 });
      if (ev.kart.isPlayer) sound.shieldBreak();
    }
  }

  // Gift pod pickups.
  for (const kart of karts) {
    if (kart.item || kart.finished) continue;
    for (const pod of pods) {
      if (!pod.active) continue;
      const dx = kart.x - pod.x;
      const dy = kart.y - pod.y;
      if (dx * dx + dy * dy < 28 * 28) {
        pod.active = false;
        pod.timer = 6;
        kart.item = rollItem(kart.position, Math.random);
        kart.itemAge = 0;
        kart.aiItemDelay = 0.7 + Math.random() * 1.6;
        particles.burst(pod.x, pod.y, 18, {
          color: ['#ef476f', '#ffd166', '#ffffff'], speed: 110, life: 0.5,
        });
        if (kart.isPlayer) sound.pickup();
        break;
      }
    }
  }

  for (const kart of karts) updateKartProgress(kart);
  updateRankings();

  // Wrong-way detection for the player.
  const t = player.tangent;
  if (t && player.forwardSpeed > 70) {
    const dot = Math.cos(player.angle) * t.tx + Math.sin(player.angle) * t.ty;
    if (dot < -0.45) {
      wrongWayTimer += dt;
      wrongWay = wrongWayTimer > 0.8;
    } else {
      wrongWayTimer = 0;
      wrongWay = false;
    }
  } else {
    wrongWay = false;
    wrongWayTimer = 0;
  }

  if (finishCelebration > 0) {
    finishCelebration -= dt;
    if (finishCelebration <= 0 && state === 'racing') {
      results = computeResults();
      state = 'results';
    }
  }
}

function updateCamera(dt) {
  let targetX;
  let targetY;
  let targetZoom;
  if (state === 'title' || state === 'countdown') {
    const p = pointAt(track, -110, 0);
    targetX = p.x + Math.sin(clock * 0.24) * 26;
    targetY = p.y - 30;
    targetZoom = state === 'title' ? 0.8 : 0.88;
  } else {
    targetX = player.x + player.vx * 0.3;
    targetY = player.y + player.vy * 0.3;
    targetZoom = 1.02 - Math.min(0.14, player.speed / 470 * 0.14);
  }
  const blend = 1 - Math.exp(-4.2 * dt);
  camera.x += (targetX - camera.x) * blend;
  camera.y += (targetY - camera.y) * blend;
  camera.zoom += (targetZoom - camera.zoom) * blend;

  const halfW = VIEW.w / 2 / camera.zoom;
  const halfH = VIEW.h / 2 / camera.zoom;
  // Only a sliver of open water may show past the island's edge.
  const margin = 36;
  camera.x = Math.max(halfW - margin, Math.min(WORLD.w - halfW + margin, camera.x));
  camera.y = Math.max(halfH - margin, Math.min(WORLD.h - halfH + margin, camera.y));
}

// ---------------------------------------------------------------- render

function render() {
  ctx.fillStyle = '#07597e';
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);

  ctx.save();
  ctx.translate(VIEW.w / 2, VIEW.h / 2);
  ctx.scale(camera.zoom, camera.zoom);
  ctx.translate(-camera.x, -camera.y);

  ctx.drawImage(track.layer, 0, 0);
  drawSlicks(ctx, slicks, clock);
  drawPods(ctx, pods, clock);

  const drawOrder = [...karts].sort((a, b) => a.y - b.y);
  for (const kart of drawOrder) drawKart(ctx, kart, clock);
  particles.draw(ctx);

  // Bouncing marker so the player never loses their kart in the pack.
  if (state === 'racing' || state === 'countdown') {
    const bobY = Math.sin(clock * 6) * 3.5;
    ctx.fillStyle = '#ffd166';
    ctx.strokeStyle = 'rgba(0,0,0,0.45)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(player.x, player.y - 34 + bobY);
    ctx.lineTo(player.x - 9, player.y - 48 + bobY);
    ctx.lineTo(player.x + 9, player.y - 48 + bobY);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();

  if (state !== 'title') {
    const ahead = karts.find((k) => k.position === player.position - 1);
    drawHud(ctx, {
      player,
      position: player.position,
      lap: player.lap,
      totalLaps: TOTAL_LAPS,
      raceTime,
      track,
      karts,
      wrongWay,
      time: clock,
      phase: state,
      gapMeters: ahead ? Math.max(0, Math.round((ahead.total - player.total) / 9)) : 0,
    });
  }
  if (banner) drawBanner(ctx, banner);
  if (state === 'countdown') {
    const shown = countdownElapsed < 3 ? 3 - Math.floor(countdownElapsed) : 0;
    drawCountdown(ctx, shown);
  }
  if (state === 'title') drawTitle(ctx, clock);
  if (state === 'results') drawResults(ctx, results, player);
}

// ------------------------------------------------------------------ loop

let lastTimestamp = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  let dt = (now - lastTimestamp) / 1000;
  lastTimestamp = now;
  dt = Math.min(dt, 1 / 30);
  if (dt <= 0) return;
  clock += dt;

  if (banner) {
    banner.age += dt;
    if (banner.age >= banner.ttl) banner = null;
  }

  if (state === 'countdown') {
    countdownElapsed += dt;
    const shown = countdownElapsed < 3 ? 3 - Math.floor(countdownElapsed) : 0;
    if (shown !== lastCountShown) {
      lastCountShown = shown;
      sound.countBeep(shown === 0);
      if (shown === 0) {
        state = 'racing';
        raceTime = 0;
        for (const kart of karts) kart.lapStart = 0;
        showBanner('GO!', '', 0.9);
      }
    }
    sound.engine(keys.has('up') ? 0.55 : 0.14, true);
  } else if (state === 'racing') {
    // Two physics substeps keep pack collisions stable at low frame rates.
    updateRace(dt / 2);
    updateRace(dt / 2);
    sound.engine(player.forwardSpeed / 470, true);
  } else {
    sound.engine(0, false);
    if (state === 'results') {
      // Let the confetti settle behind the table.
      particles.update(dt);
    }
  }

  if (state === 'racing' || state === 'countdown' || state === 'title') {
    particles.update(dt);
  }
  updateCamera(dt);
  render();
}

// ------------------------------------------------------- screenshot modes
// ?shot=grid|race|final|finish freezes a staged moment for the store page.

function simulate(seconds, input) {
  const steps = Math.round(seconds * 60);
  for (let i = 0; i < steps; i++) {
    clock += 1 / 60;
    // 'auto' lets the AI driver pilot the player kart along the racing
    // line, which keeps staged screenshot moments on the asphalt.
    const playerStep = input === 'auto'
      ? aiInput(player, { track, karts, slicks, player, time: clock, dt: 1 / 60 })
      : input;
    updateRace(1 / 60, playerStep);
    particles.update(1 / 60);
  }
}

function setupShot(name) {
  const L = track.length;
  const fixedSkills = [1, 0.985, 0.97, 0.955, 0.945, 0.935, 0.925, 0.915];
  karts.forEach((kart, i) => { kart.skill = fixedSkills[i]; });

  if (name === 'grid') {
    resetRace();
    state = 'countdown';
    countdownElapsed = 0.45; // lights showing "3"
    clock = 2.4;
    const p = pointAt(track, -118, 0);
    camera.x = p.x;
    camera.y = p.y - 24;
    camera.zoom = 0.9;
    return;
  }

  if (name === 'race') {
    resetRace();
    state = 'racing';
    const base = L * 0.235;
    const layout = [
      // kartIndex, sOffset, lateral, speed
      [1, 212, -16, 324], [2, 132, 20, 320], [0, 0, -8, 356],
      [3, -48, 24, 316], [4, -94, -26, 310], [5, -144, 10, 306],
      [6, -200, -14, 300], [7, -260, 22, 294],
    ];
    for (const [idx, ds, off, speed] of layout) {
      placeKart(karts[idx], base + ds, off, speed, 1);
      karts[idx].lap = 2;
    }
    player.boostTimer = 1.4;
    player.item = 'shield';
    karts[1].shieldTimer = 6;
    slicks.push({ x: 0, y: 0, owner: karts[4], age: 2, life: 26, wobble: 1.3 });
    const slickSpot = pointAt(track, base - 130, 30);
    slicks[0].x = slickSpot.x;
    slicks[0].y = slickSpot.y;
    simulate(0.75, 'auto');
    raceTime = 28.44;
    player.bestLap = 13.86;
    player.lastLap = 14.21;
    player.lap = 2;
    updateRankings();
    camera.x = player.x + player.vx * 0.3;
    camera.y = player.y + player.vy * 0.3;
    camera.zoom = 0.95;
    return;
  }

  if (name === 'final') {
    resetRace();
    state = 'racing';
    const layout = [
      [1, 238, -15, 330], [0, 148, 17, 344], [2, 58, -24, 326],
      [3, -34, 12, 318], [4, -120, -10, 310], [5, -205, 24, 304],
      [6, -292, -20, 298], [7, -380, 8, 292],
    ];
    for (const [idx, s, off, speed] of layout) {
      placeKart(karts[idx], s, off, speed, 2);
      karts[idx].lap = 3;
    }
    player.shieldTimer = 7;
    player.item = 'boost';
    simulate(0.8, 'auto');
    raceTime = 41.27;
    player.bestLap = 13.86;
    player.lastLap = 14.02;
    player.lap = 3;
    showBanner('FINAL LAP!', 'You are 2nd — bring it home', 2.4);
    banner.age = 0.55;
    updateRankings();
    camera.x = player.x + player.vx * 0.3;
    camera.y = player.y + player.vy * 0.3;
    camera.zoom = 0.95;
    return;
  }

  if (name === 'finish') {
    resetRace();
    state = 'racing';
    const layout = [
      [0, 330, 0, 240], [1, 238, -22, 252], [2, 168, 20, 246],
      [3, 96, -14, 238], [4, 30, 24, 232], [5, -38, -20, 226],
      [6, -104, 12, 220], [7, -172, -8, 214],
    ];
    for (const [idx, s, off, speed] of layout) {
      placeKart(karts[idx], s, off, speed, 3);
      karts[idx].lap = 3;
      karts[idx].finished = true;
    }
    const times = [48.36, 49.71, 50.58, 51.94, 52.83, 54.02, 55.47, 57.19];
    karts.forEach((kart, i) => { kart.finishTime = times[i]; });
    raceTime = 48.36;
    player.bestLap = 13.86;
    player.lastLap = 14.44;
    simulate(0.5, { throttle: 0.4, steer: 0, drift: false });
    // Re-pin the staged result after the celebration roll-out.
    raceTime = 48.36;
    karts.forEach((kart, i) => { kart.finishTime = times[i]; kart.finished = true; });
    updateRankings();
    results = computeResults();
    state = 'results';
    particles.confetti(player.x, player.y - 16, 150);
    particles.confetti(player.x - 150, player.y - 30, 70);
    particles.confetti(player.x + 150, player.y - 30, 70);
    for (let i = 0; i < 26; i++) particles.update(1 / 60);
    clock = 6.2;
    camera.x = player.x + 40;
    camera.y = player.y - 10;
    camera.zoom = 0.92;
    return;
  }
}

// Staged cameras bypass the follow-cam, so apply the same world-edge clamp
// here: at most a sliver of open water may show past the island.
function clampShotCamera() {
  const halfW = VIEW.w / 2 / camera.zoom;
  const halfH = VIEW.h / 2 / camera.zoom;
  camera.x = Math.max(halfW - 36, Math.min(WORLD.w - halfW + 36, camera.x));
  camera.y = Math.max(halfH - 36, Math.min(WORLD.h - halfH + 36, camera.y));
}

const shot = new URLSearchParams(window.location.search).get('shot');
if (shot && ['grid', 'race', 'final', 'finish'].includes(shot)) {
  setupShot(shot);
  clampShotCamera();
  render();
  // Keep redrawing the frozen moment so headless capture always sees it.
  const redraw = () => { render(); requestAnimationFrame(redraw); };
  requestAnimationFrame(redraw);
} else {
  resetRace();
  state = 'title';
  requestAnimationFrame(frame);
}
