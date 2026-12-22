// Karts: arcade physics (velocity split into forward / lateral grip),
// drift charging, rubber-banded AI drivers and top-down kart rendering.

import { pointAt, ROAD_HALF } from './track.js';

export const RACERS = [
  { name: 'YOU', color: '#ffcf3f', accent: '#e4572e', helmet: '#ffffff' },
  { name: 'Marina', color: '#ef476f', accent: '#ffffff', helmet: '#ffd166' },
  { name: 'Finn', color: '#118ab2', accent: '#ffd166', helmet: '#ffffff' },
  { name: 'Coral', color: '#f78c6b', accent: '#7b2d8b', helmet: '#ffffff' },
  { name: 'Pearl', color: '#f1fa8c', accent: '#118ab2', helmet: '#ef476f' },
  { name: 'Reef', color: '#06d6a0', accent: '#073b4c', helmet: '#ffffff' },
  { name: 'Sandy', color: '#e0a458', accent: '#5f370e', helmet: '#06d6a0' },
  { name: 'Bubbles', color: '#9b5de5', accent: '#f15bb5', helmet: '#00f5d4' },
];

export function makeKart(spec, index) {
  return {
    index,
    name: spec.name,
    color: spec.color,
    accent: spec.accent,
    helmet: spec.helmet,
    isPlayer: index === 0,
    x: 0, y: 0, angle: 0, vx: 0, vy: 0,
    steerVis: 0,
    skill: 0.9 + Math.random() * 0.09,
    baseOffset: (Math.random() * 2 - 1) * 26,
    wanderPhase: Math.random() * Math.PI * 2,
    aggression: 0.4 + Math.random() * 0.6,
    item: null, itemAge: 0,
    boostTimer: 0, shieldTimer: 0, spinTimer: 0,
    drifting: false, driftCharge: 0, driftDir: 0,
    offroad: false, speed: 0, forwardSpeed: 0,
    idx: 0, sPos: 0, side: 0, total: 0,
    lap: 1, finished: false, finishTime: 0,
    lapStart: 0, lastLap: 0, bestLap: 0,
    position: index + 1,
    aiItemDelay: 0,
    bobPhase: Math.random() * Math.PI * 2,
  };
}

const wrapAngle = (a) => {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
};

// One physics step. `input` = {throttle:-1..1, steer:-1..1, drift:bool}.
// Returns event tags the caller may turn into sound/particles.
export function stepKart(kart, input, dt, trackInfo) {
  const events = [];
  const fx = Math.cos(kart.angle);
  const fy = Math.sin(kart.angle);
  const rx = -fy;
  const ry = fx;
  let vf = kart.vx * fx + kart.vy * fy;
  let vl = kart.vx * rx + kart.vy * ry;

  kart.boostTimer = Math.max(0, kart.boostTimer - dt);
  kart.shieldTimer = Math.max(0, kart.shieldTimer - dt);
  kart.itemAge += dt;
  kart.offroad = trackInfo.dist > ROAD_HALF + 4;

  if (kart.spinTimer > 0) {
    kart.spinTimer -= dt;
    kart.angle += 11 * dt * (kart.spinDir || 1);
    vf *= Math.exp(-2.6 * dt);
    vl *= Math.exp(-2.6 * dt);
    kart.drifting = false;
    kart.driftCharge = 0;
  } else {
    // Steering bites harder as speed builds, then eases off at top speed.
    const speedFactor = Math.min(1, Math.abs(vf) / 150) / (1 + Math.max(0, vf) / 1100);
    const wantDrift = input.drift && Math.abs(input.steer) > 0.25 && vf > 165;
    if (wantDrift && !kart.drifting) {
      kart.drifting = true;
      kart.driftDir = Math.sign(input.steer);
      kart.driftCharge = 0;
    }
    if (kart.drifting) {
      if (!input.drift || vf < 120) {
        // Releasing a charged drift pays out a mini-turbo.
        if (kart.driftCharge > 1.35) {
          kart.boostTimer = Math.max(kart.boostTimer, 1.15);
          events.push('driftBoostStrong');
        } else if (kart.driftCharge > 0.65) {
          kart.boostTimer = Math.max(kart.boostTimer, 0.65);
          events.push('driftBoost');
        }
        kart.drifting = false;
        kart.driftCharge = 0;
      } else {
        kart.driftCharge += dt * (Math.abs(input.steer) > 0.7 ? 1.25 : 0.8);
      }
    }

    const turnRate = (kart.drifting ? 3.9 : 2.75) * speedFactor;
    kart.angle += input.steer * turnRate * dt * (vf < 0 ? -1 : 1);
    kart.steerVis += (input.steer - kart.steerVis) * Math.min(1, dt * 12);

    const boosting = kart.boostTimer > 0;
    const maxSpeed = (kart.isPlayer ? 338 : 318 * kart.skill + 26) + (boosting ? 128 : 0);
    if (input.throttle > 0) {
      const accel = 392 * (1 - vf / (maxSpeed * 1.28)) * input.throttle;
      vf += accel * dt;
    } else if (input.throttle < 0) {
      if (vf > 12) vf += 460 * input.throttle * dt;       // brake
      else vf += 190 * input.throttle * dt;               // reverse
      vf = Math.max(vf, -118);
    }
    if (boosting) vf += 330 * dt;

    // Rolling drag, plus a heavy penalty for cutting across the sand.
    vf *= Math.exp(-0.16 * dt);
    if (kart.offroad) {
      vf *= Math.exp(-1.5 * dt);
      if (vf > 168 && !boosting) vf = Math.max(168, vf - 260 * dt);
    }
    // Lateral grip: low while drifting, which is what makes the kart slide.
    const grip = kart.drifting ? 2.1 : 8.5;
    vl *= Math.exp(-grip * dt);
  }

  // Recompose velocity in the (possibly rotated) kart frame.
  const nfx = Math.cos(kart.angle);
  const nfy = Math.sin(kart.angle);
  kart.vx = nfx * vf - nfy * vl;
  kart.vy = nfy * vf + nfx * vl;
  kart.x += kart.vx * dt;
  kart.y += kart.vy * dt;
  kart.forwardSpeed = vf;
  kart.speed = Math.hypot(kart.vx, kart.vy);
  return events;
}

// Soft circle collision between every pair of karts: shove apart and trade
// a little momentum so pack racing feels physical without spinning anyone.
export function collideKarts(karts) {
  const minDist = 33;
  for (let i = 0; i < karts.length; i++) {
    for (let j = i + 1; j < karts.length; j++) {
      const a = karts[i];
      const b = karts[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d2 = dx * dx + dy * dy;
      if (d2 >= minDist * minDist || d2 === 0) continue;
      const d = Math.sqrt(d2);
      const nx = dx / d;
      const ny = dy / d;
      const push = (minDist - d) / 2;
      a.x -= nx * push;
      a.y -= ny * push;
      b.x += nx * push;
      b.y += ny * push;
      const rel = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
      if (rel < 0) {
        const impulse = -rel * 0.62;
        a.vx -= nx * impulse;
        a.vy -= ny * impulse;
        b.vx += nx * impulse;
        b.vy += ny * impulse;
      }
    }
  }
}

// AI driver: chase a lookahead point on the racing line, brake for curvature,
// dodge oil slicks and slower karts, and rubber-band gently around the player.
export function aiInput(kart, ctx) {
  const { track, karts, slicks, player, time } = ctx;
  const lookahead = 78 + kart.forwardSpeed * 0.44;
  let offset = kart.baseOffset + Math.sin(time * 0.32 + kart.wanderPhase) * 15;

  for (const slick of slicks) {
    const dx = slick.x - kart.x;
    const dy = slick.y - kart.y;
    const ahead = dx * Math.cos(kart.angle) + dy * Math.sin(kart.angle);
    if (ahead > 10 && ahead < 120 && Math.abs(dx * -Math.sin(kart.angle) + dy * Math.cos(kart.angle)) < 34) {
      offset += (kart.side >= 0 ? 1 : -1) * 40;
    }
  }
  for (const other of karts) {
    if (other === kart) continue;
    const dx = other.x - kart.x;
    const dy = other.y - kart.y;
    const ahead = dx * Math.cos(kart.angle) + dy * Math.sin(kart.angle);
    const sideGap = dx * -Math.sin(kart.angle) + dy * Math.cos(kart.angle);
    if (ahead > 6 && ahead < 74 && Math.abs(sideGap) < 26 && other.forwardSpeed < kart.forwardSpeed + 12) {
      offset += (sideGap >= 0 ? -1 : 1) * 34 * kart.aggression;
    }
  }
  offset = Math.max(-42, Math.min(42, offset));

  const target = pointAt(track, kart.sPos + lookahead, offset);
  const desired = Math.atan2(target.y - kart.y, target.x - kart.x);
  const diff = wrapAngle(desired - kart.angle);
  const steer = Math.max(-1, Math.min(1, diff * 2.5));

  // Curvature ahead decides the cornering speed.
  const here = pointAt(track, kart.sPos, 0);
  const aheadPt = pointAt(track, kart.sPos + 175, 0);
  const curve = Math.abs(wrapAngle(aheadPt.angle - here.angle));
  let topSpeed = (318 * kart.skill + 26) * Math.max(0.46, 1.12 - curve * 1.35);
  // Gentle rubber-banding keeps the pack honest but beatable.
  const gap = player.total - kart.total;
  if (gap > 420) topSpeed *= 1.055;
  else if (gap < -520) topSpeed *= 0.955;

  let throttle = 1;
  if (kart.boostTimer > 0) throttle = 1; // never brake against a boost
  else if (kart.forwardSpeed > topSpeed + 26) throttle = -0.55;
  else if (kart.forwardSpeed > topSpeed) throttle = 0.15;

  const drift = curve > 0.62 && kart.forwardSpeed > 238 && Math.abs(steer) > 0.55;
  return { throttle, steer, drift };
}

// Should this AI spend its item right now?
export function aiWantsItem(kart, ctx) {
  if (!kart.item || kart.spinTimer > 0) return false;
  kart.aiItemDelay -= ctx.dt;
  if (kart.aiItemDelay > 0) return false;
  if (kart.item === 'shield') return kart.itemAge > 0.8;
  if (kart.item === 'boost') {
    const here = pointAt(ctx.track, kart.sPos, 0);
    const aheadPt = pointAt(ctx.track, kart.sPos + 200, 0);
    const curve = Math.abs(wrapAngle(aheadPt.angle - here.angle));
    return curve < 0.34 && kart.forwardSpeed > 190;
  }
  // Slick: drop it when a rival is close behind.
  for (const other of ctx.karts) {
    if (other === kart) continue;
    const dx = other.x - kart.x;
    const dy = other.y - kart.y;
    const behind = -(dx * Math.cos(kart.angle) + dy * Math.sin(kart.angle));
    if (behind > 24 && behind < 130 && Math.abs(dx * -Math.sin(kart.angle) + dy * Math.cos(kart.angle)) < 40) {
      return true;
    }
  }
  return kart.itemAge > 14;
}

// ---------------------------------------------------------------- drawing

export function drawKart(ctx, kart, time) {
  ctx.save();
  ctx.translate(kart.x, kart.y);

  // Ground shadow (drawn unrotated so it always falls the same way).
  ctx.fillStyle = 'rgba(10,25,35,0.32)';
  ctx.beginPath();
  ctx.ellipse(3, 6, 21, 13, kart.angle, 0, Math.PI * 2);
  ctx.fill();

  ctx.rotate(kart.angle);
  const bob = Math.sin(time * 17 + kart.bobPhase) * Math.min(1, kart.speed / 300) * 0.7;
  ctx.translate(0, bob * 0.4);

  // Wheels: front pair follows the steering, all four get a hub dot.
  ctx.fillStyle = '#191c22';
  const wheel = (x, y, steerAngle) => {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(steerAngle);
    roundRectPath(ctx, -7, -4.5, 14, 9, 3.5);
    ctx.fill();
    ctx.fillStyle = '#c8ccd4';
    ctx.beginPath();
    ctx.arc(0, 0, 2.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#191c22';
    ctx.restore();
  };
  wheel(13, -14, kart.steerVis * 0.45);
  wheel(13, 14, kart.steerVis * 0.45);
  wheel(-13, -14.5, 0);
  wheel(-13, 14.5, 0);

  // Body: tapered nose, wide rear haunches, accent stripe down the middle.
  ctx.fillStyle = kart.color;
  ctx.beginPath();
  ctx.moveTo(24, 0);
  ctx.quadraticCurveTo(23, -8, 14, -10.5);
  ctx.lineTo(-4, -12.5);
  ctx.quadraticCurveTo(-19, -13, -20, -7);
  ctx.lineTo(-20, 7);
  ctx.quadraticCurveTo(-19, 13, -4, 12.5);
  ctx.lineTo(14, 10.5);
  ctx.quadraticCurveTo(23, 8, 24, 0);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.25)';
  ctx.lineWidth = 1.4;
  ctx.stroke();

  ctx.fillStyle = kart.accent;
  ctx.beginPath();
  ctx.moveTo(23, 0);
  ctx.quadraticCurveTo(20, -4.5, 12, -5);
  ctx.lineTo(-8, -5);
  ctx.lineTo(-8, 5);
  ctx.lineTo(12, 5);
  ctx.quadraticCurveTo(20, 4.5, 23, 0);
  ctx.closePath();
  ctx.fill();

  // Rear spoiler on two struts.
  ctx.fillStyle = '#23272f';
  ctx.fillRect(-21, -9, 3, 4);
  ctx.fillRect(-21, 5, 3, 4);
  ctx.fillStyle = kart.accent;
  roundRectPath(ctx, -25, -15, 6, 30, 2.5);
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.3)';
  ctx.stroke();

  // Seat and driver: torso, arms to the wheel, helmet with a visor stripe.
  ctx.fillStyle = '#2b3038';
  roundRectPath(ctx, -13, -8.5, 13, 17, 4);
  ctx.fill();
  ctx.strokeStyle = kart.accent;
  ctx.lineWidth = 4.6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-3, -6.5);
  ctx.lineTo(6, -5);
  ctx.moveTo(-3, 6.5);
  ctx.lineTo(6, 5);
  ctx.stroke();
  ctx.fillStyle = kart.accent;
  ctx.beginPath();
  ctx.arc(-4, 0, 7.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = kart.helmet;
  ctx.beginPath();
  ctx.arc(-2.5, 0, 6.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#173042';
  ctx.beginPath();
  ctx.arc(0.5, 0, 4.6, -1.05, 1.05);
  ctx.lineTo(0.5, 0);
  ctx.closePath();
  ctx.fill();
  // Steering wheel.
  ctx.strokeStyle = '#191c22';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.arc(7.5, 0, 4.4, 0, Math.PI * 2);
  ctx.stroke();

  ctx.restore();

  // Shield bubble rides above the kart, gently pulsing.
  if (kart.shieldTimer > 0) {
    const r = 30 + Math.sin(time * 5 + kart.bobPhase) * 2;
    const grad = ctx.createRadialGradient(kart.x - 8, kart.y - 10, 4, kart.x, kart.y, r);
    grad.addColorStop(0, 'rgba(190,240,255,0.10)');
    grad.addColorStop(0.8, 'rgba(76,201,240,0.16)');
    grad.addColorStop(1, 'rgba(76,201,240,0.55)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(kart.x, kart.y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(160,230,255,0.85)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.beginPath();
    ctx.ellipse(kart.x - 13, kart.y - 16, 7, 3.6, -0.7, 0, Math.PI * 2);
    ctx.fill();
  }
}

function roundRectPath(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
