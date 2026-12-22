// Heads-up display and full-screen overlays: position/lap counters, race
// clock, item slot, minimap, countdown lights, title card and results table.

import { WORLD } from './track.js';
import { ITEMS } from './items.js';

export const VIEW = { w: 960, h: 640 };

export function formatTime(seconds) {
  if (!isFinite(seconds) || seconds <= 0) return '--:--.--';
  const m = Math.floor(seconds / 60);
  const s = seconds - m * 60;
  return `${m}:${s.toFixed(2).padStart(5, '0')}`;
}

export function ordinal(n) {
  return ['1st', '2nd', '3rd', '4th', '5th', '6th', '7th', '8th'][n - 1] || `${n}th`;
}

function panel(ctx, x, y, w, h, radius = 14) {
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
  ctx.fillStyle = 'rgba(4,38,54,0.72)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.22)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
}

function text(ctx, str, x, y, size, color = '#ffffff', align = 'left', weight = 800) {
  ctx.font = `italic ${weight} ${size}px "Segoe UI", system-ui, sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(0,20,30,0.55)';
  ctx.fillText(str, x + 2, y + 2);
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
}

export function drawItemIcon(ctx, item, cx, cy, size) {
  ctx.save();
  ctx.translate(cx, cy);
  const s = size / 40;
  ctx.scale(s, s);
  if (item === 'boost') {
    // Lightning bolt.
    ctx.fillStyle = '#ffd166';
    ctx.strokeStyle = '#e07b00';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(4, -18);
    ctx.lineTo(-9, 3);
    ctx.lineTo(-1, 3);
    ctx.lineTo(-5, 18);
    ctx.lineTo(10, -4);
    ctx.lineTo(1.5, -4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (item === 'shield') {
    ctx.fillStyle = 'rgba(76,201,240,0.35)';
    ctx.strokeStyle = '#aee9ff';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, -17);
    ctx.quadraticCurveTo(13, -12, 14, -11);
    ctx.quadraticCurveTo(14, 6, 0, 17);
    ctx.quadraticCurveTo(-14, 6, -14, -11);
    ctx.quadraticCurveTo(-13, -12, 0, -17);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.ellipse(-5, -7, 4.5, 2.4, -0.7, 0, Math.PI * 2);
    ctx.fill();
  } else if (item === 'slick') {
    ctx.fillStyle = '#241b33';
    ctx.beginPath();
    for (let i = 0; i < 9; i++) {
      const a = i / 9 * Math.PI * 2;
      const r = 15 + Math.sin(a * 3) * 3.4;
      const vx = Math.cos(a) * r;
      const vy = Math.sin(a) * r * 0.85;
      if (i === 0) ctx.moveTo(vx, vy); else ctx.lineTo(vx, vy);
    }
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#9b5de5';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(0, 0, 9.5, 0.4, 2.4);
    ctx.stroke();
    ctx.strokeStyle = '#4cc9f0';
    ctx.beginPath();
    ctx.arc(0, 0, 5.5, 3.4, 5.2);
    ctx.stroke();
  }
  ctx.restore();
}

export function drawHud(ctx, state) {
  const { player, position, lap, totalLaps, raceTime, track, karts, phase, gapMeters } = state;

  // Position + lap + gap to the kart ahead, top-left.
  panel(ctx, 16, 14, 216, 118);
  text(ctx, ordinal(position), 34, 48, 46, position === 1 ? '#ffd166' : '#ffffff');
  text(ctx, '/ 8', 118, 58, 22, 'rgba(255,255,255,0.75)');
  text(ctx, `LAP ${Math.min(lap, totalLaps)} / ${totalLaps}`, 34, 88, 21, '#aee9ff');
  text(ctx, position === 1 ? 'LEADING THE PACK' : `GAP +${gapMeters}m TO ${ordinal(position - 1)}`,
    34, 114, 15, 'rgba(255,255,255,0.78)', 'left', 700);

  // Race clock + best/last lap, top-right.
  panel(ctx, VIEW.w - 216, 14, 200, 118);
  if (phase === 'countdown') {
    text(ctx, 'GET READY', VIEW.w - 36, 52, 32, '#ffd166', 'right');
    text(ctx, '3 LAPS · 8 RACERS', VIEW.w - 36, 92, 17, '#aee9ff', 'right', 700);
  } else {
    text(ctx, formatTime(raceTime), VIEW.w - 36, 44, 34, '#ffffff', 'right');
    text(ctx, `BEST ${formatTime(player.bestLap)}`, VIEW.w - 36, 80, 18, '#aee9ff', 'right', 700);
    if (player.lastLap > 0) {
      text(ctx, `LAST ${formatTime(player.lastLap)}`, VIEW.w - 36, 106, 16, 'rgba(255,255,255,0.8)', 'right', 700);
    }
  }

  // Item slot + speed, bottom-left.
  panel(ctx, 16, VIEW.h - 118, 196, 102);
  if (player.item) {
    const meta = ITEMS[player.item];
    ctx.save();
    ctx.strokeStyle = meta.color;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(62, VIEW.h - 74, 31, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
    drawItemIcon(ctx, player.item, 62, VIEW.h - 74, 46);
    text(ctx, meta.label, 104, VIEW.h - 86, 19, meta.color);
    text(ctx, 'SPACE', 104, VIEW.h - 62, 14, 'rgba(255,255,255,0.7)', 'left', 700);
  } else {
    ctx.save();
    ctx.strokeStyle = 'rgba(255,255,255,0.28)';
    ctx.setLineDash([6, 6]);
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(62, VIEW.h - 74, 31, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
    text(ctx, 'NO ITEM', 104, VIEW.h - 74, 16, 'rgba(255,255,255,0.55)', 'left', 700);
  }
  const kmh = Math.round(Math.abs(player.forwardSpeed) * 0.42);
  text(ctx, `${kmh} km/h`, 200, VIEW.h - 38, 24, '#ffffff', 'right');
  // Speed bar.
  const ratio = Math.min(1, Math.abs(player.forwardSpeed) / 470);
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  ctx.fillRect(28, VIEW.h - 30, 104, 8);
  ctx.fillStyle = player.boostTimer > 0 ? '#ff9f1c' : '#06d6a0';
  ctx.fillRect(28, VIEW.h - 30, 104 * ratio, 8);

  drawMinimap(ctx, track, karts, player);

  if (state.wrongWay) {
    const blink = Math.sin(state.time * 9) > -0.2;
    if (blink) text(ctx, 'WRONG WAY!', VIEW.w / 2, 128, 34, '#ff5964', 'center');
  }
}

function drawMinimap(ctx, track, karts, player) {
  const w = 204;
  const h = 156;
  const x = VIEW.w - w - 16;
  const y = VIEW.h - h - 16;
  panel(ctx, x, y, w, h);
  const pad = 16;
  const sx = (w - pad * 2) / WORLD.w;
  const sy = (h - pad * 2) / WORLD.h;
  const scale = Math.min(sx, sy);
  const ox = x + (w - WORLD.w * scale) / 2;
  const oy = y + (h - WORLD.h * scale) / 2;

  ctx.save();
  ctx.lineJoin = 'round';
  ctx.beginPath();
  track.pts.forEach((p, i) => {
    const px = ox + p.x * scale;
    const py = oy + p.y * scale;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  });
  ctx.closePath();
  ctx.strokeStyle = 'rgba(238,212,156,0.9)';
  ctx.lineWidth = 13;
  ctx.stroke();
  ctx.strokeStyle = '#454d5a';
  ctx.lineWidth = 8;
  ctx.stroke();
  ctx.restore();

  for (const kart of karts) {
    if (kart === player) continue;
    ctx.fillStyle = kart.color;
    ctx.beginPath();
    ctx.arc(ox + kart.x * scale, oy + kart.y * scale, 4.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.45)';
    ctx.lineWidth = 1.2;
    ctx.stroke();
  }
  // Player dot on top, ringed white with a heading tick.
  const px = ox + player.x * scale;
  const py = oy + player.y * scale;
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(px, py);
  ctx.lineTo(px + Math.cos(player.angle) * 11, py + Math.sin(player.angle) * 11);
  ctx.stroke();
  ctx.fillStyle = player.color;
  ctx.beginPath();
  ctx.arc(px, py, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#ffffff';
  ctx.stroke();
}

export function drawBanner(ctx, banner) {
  if (!banner) return;
  const { label, sub, age, ttl } = banner;
  const inT = Math.min(1, age / 0.28);
  const outT = Math.min(1, (ttl - age) / 0.4);
  const alpha = Math.max(0, Math.min(inT, outT));
  const scale = 0.82 + 0.18 * (1 - Math.pow(1 - inT, 3));
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(VIEW.w / 2, 196);
  ctx.scale(scale, scale);
  text(ctx, label, 0, 0, 58, '#ffd166', 'center');
  if (sub) text(ctx, sub, 0, 46, 22, '#ffffff', 'center', 700);
  ctx.restore();
}

export function drawCountdown(ctx, count) {
  // count: 3, 2, 1 during the lights, 0 for GO!
  const cx = VIEW.w / 2;
  const cy = 210;
  panel(ctx, cx - 118, cy - 118, 236, 150, 20);
  for (let i = 0; i < 3; i++) {
    // Reds fill left to right (3, 2, 1), then all three flip green for GO.
    const lit = count === 0 || i < 4 - count;
    ctx.fillStyle = count === 0 ? '#06d6a0' : lit ? '#ff5964' : 'rgba(255,255,255,0.18)';
    ctx.beginPath();
    ctx.arc(cx - 56 + i * 56, cy - 66, 21, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.35)';
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  text(ctx, count === 0 ? 'GO!' : String(count), cx, cy + 8, 72,
    count === 0 ? '#06d6a0' : '#ffffff', 'center');
}

export function drawTitle(ctx, time) {
  ctx.fillStyle = 'rgba(3,32,46,0.42)';
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  const cx = VIEW.w / 2;
  text(ctx, 'LAGOON LOOP', cx, 168, 76, '#ffd166', 'center');
  text(ctx, 'KARTING', cx, 238, 76, '#ffffff', 'center');
  text(ctx, '8 racers · 3 laps · gift pods hide boosts, shields and oil slicks',
    cx, 302, 20, '#aee9ff', 'center', 700);

  panel(ctx, cx - 252, 336, 504, 128, 18);
  const rows = [
    ['WASD / Arrows', 'drive'],
    ['Shift (hold in corners)', 'drift to charge a mini-turbo'],
    ['Space', 'use the item from a gift pod'],
  ];
  rows.forEach(([key, what], i) => {
    text(ctx, key, cx - 226, 366 + i * 34, 19, '#ffd166', 'left', 800);
    text(ctx, what, cx + 226, 366 + i * 34, 18, '#ffffff', 'right', 600);
  });

  const pulse = 0.72 + Math.sin(time * 4) * 0.28;
  ctx.save();
  ctx.globalAlpha = pulse;
  text(ctx, 'PRESS ENTER OR CLICK TO RACE', cx, 528, 27, '#06d6a0', 'center');
  ctx.restore();
}

export function drawResults(ctx, results, player) {
  ctx.fillStyle = 'rgba(3,32,46,0.44)';
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  const cx = VIEW.w / 2;
  const w = 520;
  const x = cx - w / 2;
  const y = 74;
  panel(ctx, x, y, w, 472, 20);
  const won = results[0] && results[0].kart === player;
  text(ctx, won ? 'YOU WIN!' : 'RACE RESULTS', cx, y + 44, 44, won ? '#ffd166' : '#ffffff', 'center');
  text(ctx, won ? 'Champion of the lagoon' : `You finished ${ordinal(player.position)} of 8`,
    cx, y + 84, 19, '#aee9ff', 'center', 700);

  results.forEach((row, i) => {
    const ry = y + 128 + i * 40;
    if (row.kart === player) {
      ctx.fillStyle = 'rgba(255,209,102,0.18)';
      ctx.beginPath();
      ctx.roundRect(x + 18, ry - 17, w - 36, 34, 9);
      ctx.fill();
    }
    text(ctx, ordinal(i + 1), x + 44, ry, 21, i === 0 ? '#ffd166' : '#ffffff', 'left');
    ctx.fillStyle = row.kart.color;
    ctx.beginPath();
    ctx.arc(x + 116, ry, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.4)';
    ctx.lineWidth = 1.4;
    ctx.stroke();
    text(ctx, row.kart.name, x + 140, ry, 21, '#ffffff', 'left');
    text(ctx, row.projected ? `~${formatTime(row.time)}` : formatTime(row.time),
      x + w - 44, ry, 21, 'rgba(255,255,255,0.9)', 'right', 700);
  });

  text(ctx, 'PRESS R OR ENTER TO RACE AGAIN', cx, y + 440, 20, '#06d6a0', 'center', 800);
}
