// Gift pods and the three items they grant: boost, shield and oil slick.
// Pods sit in rows across the road and respawn a few seconds after pickup.

import { pointAt } from './track.js';

export const ITEMS = {
  boost: { label: 'BOOST', color: '#ff9f1c' },
  shield: { label: 'SHIELD', color: '#4cc9f0' },
  slick: { label: 'SLICK', color: '#9b5de5' },
};

const POD_ROWS = [0.07, 0.29, 0.51, 0.73, 0.91]; // fractions of lap length
const POD_OFFSETS = [-34, 0, 34];

export function makePods(track) {
  const pods = [];
  for (const frac of POD_ROWS) {
    for (const offset of POD_OFFSETS) {
      const s = frac * track.length;
      const p = pointAt(track, s, offset);
      pods.push({
        s, offset, x: p.x, y: p.y,
        active: true, timer: 0,
        phase: Math.random() * Math.PI * 2,
      });
    }
  }
  return pods;
}

export function updatePods(pods, dt) {
  for (const pod of pods) {
    if (!pod.active) {
      pod.timer -= dt;
      if (pod.timer <= 0) pod.active = true;
    }
  }
}

export function drawPods(ctx, pods, time) {
  for (const pod of pods) {
    if (!pod.active) continue;
    const bob = Math.sin(time * 3.2 + pod.phase) * 3;
    const pulse = 1 + Math.sin(time * 4 + pod.phase) * 0.08;
    ctx.save();
    ctx.translate(pod.x, pod.y);
    // Soft glow ring on the asphalt so pods read at speed.
    ctx.fillStyle = 'rgba(255,209,102,0.20)';
    ctx.beginPath();
    ctx.arc(0, 0, 21 * pulse, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,209,102,0.55)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, 21 * pulse, 0, Math.PI * 2);
    ctx.stroke();
    // Shadow, then the floating gift box itself.
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.beginPath();
    ctx.ellipse(2, 9, 13, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.translate(0, bob - 4);
    ctx.rotate(Math.sin(time * 2 + pod.phase) * 0.14);
    const box = 13;
    ctx.fillStyle = '#ef476f';
    roundRect(ctx, -box, -box, box * 2, box * 2, 4);
    ctx.fill();
    ctx.fillStyle = '#d90452';
    roundRect(ctx, -box - 2, -box - 3, box * 2 + 4, 8, 3);
    ctx.fill();
    // Ribbon cross and bow.
    ctx.fillStyle = '#ffd166';
    ctx.fillRect(-3, -box - 3, 6, box * 2 + 3);
    ctx.fillRect(-box, -3, box * 2, 6);
    ctx.beginPath();
    ctx.ellipse(-6, -box - 6, 6, 4, -0.6, 0, Math.PI * 2);
    ctx.ellipse(6, -box - 6, 6, 4, 0.6, 0, Math.PI * 2);
    ctx.fill();
    // Question sparkle.
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('?', 0, 1);
    ctx.restore();
  }
}

// Weighted roll: leaders get fewer boosts, trailers get more.
export function rollItem(position, rng) {
  const boostChance = position <= 1 ? 0.16 : position <= 4 ? 0.36 : 0.52;
  const shieldChance = 0.32;
  const r = rng();
  if (r < boostChance) return 'boost';
  if (r < boostChance + shieldChance) return 'shield';
  return 'slick';
}

// Applies a kart's held item. Returns an event tag for sound/FX, or null.
export function useItem(kart, slicks) {
  if (!kart.item || kart.spinTimer > 0) return null;
  const item = kart.item;
  kart.item = null;
  kart.itemAge = 0;
  if (item === 'boost') {
    kart.boostTimer = Math.max(kart.boostTimer, 1.7);
    return 'boost';
  }
  if (item === 'shield') {
    kart.shieldTimer = 9;
    return 'shield';
  }
  // Oil slick dropped just behind the kart.
  const back = 30;
  slicks.push({
    x: kart.x - Math.cos(kart.angle) * back,
    y: kart.y - Math.sin(kart.angle) * back,
    owner: kart,
    age: 0,
    life: 26,
    wobble: Math.random() * Math.PI * 2,
  });
  return 'slick';
}

export function drawSlicks(ctx, slicks, time) {
  for (const slick of slicks) {
    const fade = Math.min(1, (slick.life - slick.age) / 3);
    ctx.save();
    ctx.translate(slick.x, slick.y);
    ctx.globalAlpha = 0.85 * fade;
    ctx.fillStyle = '#241b33';
    ctx.beginPath();
    for (let i = 0; i < 9; i++) {
      const a = i / 9 * Math.PI * 2;
      const r = 19 + Math.sin(a * 3 + slick.wobble) * 4.5;
      const vx = Math.cos(a) * r;
      const vy = Math.sin(a) * r * 0.82;
      if (i === 0) ctx.moveTo(vx, vy); else ctx.lineTo(vx, vy);
    }
    ctx.closePath();
    ctx.fill();
    // Iridescent sheen so the hazard is visible against dark asphalt.
    ctx.globalAlpha = 0.5 * fade;
    ctx.strokeStyle = '#9b5de5';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(0, 0, 13 + Math.sin(time * 2.4 + slick.wobble) * 1.6, 0.4, 2.4);
    ctx.stroke();
    ctx.strokeStyle = '#4cc9f0';
    ctx.beginPath();
    ctx.arc(0, 0, 8, 3.4, 5.2);
    ctx.stroke();
    ctx.restore();
  }
}

// Moves slicks through time and resolves kart contact. Events are pushed
// into `events` as {type:'spin'|'shieldBreak', kart} for the caller.
export function updateSlicks(slicks, karts, dt, events) {
  for (let i = slicks.length - 1; i >= 0; i--) {
    const slick = slicks[i];
    slick.age += dt;
    if (slick.age >= slick.life) {
      slicks.splice(i, 1);
      continue;
    }
    for (const kart of karts) {
      if (kart.finished || kart.spinTimer > 0) continue;
      if (kart === slick.owner && slick.age < 1.1) continue;
      const dx = kart.x - slick.x;
      const dy = kart.y - slick.y;
      if (dx * dx + dy * dy > 24 * 24) continue;
      if (kart.shieldTimer > 0) {
        kart.shieldTimer = 0;
        events.push({ type: 'shieldBreak', kart });
      } else {
        kart.spinTimer = 1.15;
        kart.boostTimer = 0;
        kart.driftCharge = 0;
        events.push({ type: 'spin', kart });
      }
      slicks.splice(i, 1);
      break;
    }
  }
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
