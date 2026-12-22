// Heads-up display: lap counter and place up top, the held item in its
// slot, a live position tower, a minimap of the whole loop, countdown
// lights, toasts, and the finish banner with the results table.

import { SAMPLES } from './track.js';
import { ITEMS } from './items.js';
import { drawItemIcon } from './render.js';

const INK = '#10231f';
const PANEL = 'rgba(13,43,38,0.88)';

function panel(ctx, x, y, w, h, r = 14) {
  ctx.fillStyle = PANEL;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, r); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, r); ctx.stroke();
}

export function ordinal(n) {
  return n + (['th', 'st', 'nd', 'rd'][((n % 100) > 10 && (n % 100) < 14) ? 0 : Math.min(n % 10, 4)] || 'th');
}

export function formatTime(sec) {
  const m = Math.floor(sec / 60), s = sec - m * 60;
  return `${m}:${s.toFixed(1).padStart(4, '0')}`;
}

function drawLapAndPlace(ctx, race) {
  const player = race.karts[0];
  panel(ctx, 16, 14, 252, 76);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffd32a';
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.fillText('LAP', 34, 40);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 40px system-ui, sans-serif';
  ctx.fillText(`${Math.min(player.lap, race.laps)} / ${race.laps}`, 34, 80);
  ctx.fillStyle = '#ffd32a';
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.fillText('PLACE', 168, 40);
  ctx.fillStyle = player.place === 1 ? '#7bed9f' : '#ffffff';
  ctx.font = 'bold 40px system-ui, sans-serif';
  ctx.fillText(`${ordinal(player.place)}`, 168, 80);
}

function drawItemSlot(ctx, race) {
  const player = race.karts[0];
  panel(ctx, 1012, 14, 252, 76);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffd32a';
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.fillText('ITEM', 1030, 40);
  if (player.item) {
    drawItemIcon(ctx, player.item, 1052, 66, 17);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 19px system-ui, sans-serif';
    ctx.fillText(ITEMS[player.item].name, 1078, 64);
    ctx.fillStyle = '#a8f0e8';
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.fillText(ITEMS[player.item].hint, 1078, 84);
  } else {
    ctx.fillStyle = 'rgba(255,255,255,0.65)';
    ctx.font = 'bold 17px system-ui, sans-serif';
    ctx.fillText('Grab a gift pod!', 1030, 70);
  }
}

function drawTower(ctx, race) {
  panel(ctx, 16, 102, 168, 8 * 27 + 16);
  ctx.textAlign = 'left';
  race.ranked.forEach((kart, i) => {
    const y = 102 + 14 + i * 27;
    if (kart.isPlayer) {
      ctx.fillStyle = 'rgba(255,71,87,0.35)';
      ctx.beginPath(); ctx.roundRect(24, y - 3, 152, 24, 7); ctx.fill();
    }
    ctx.fillStyle = kart.colour;
    ctx.beginPath(); ctx.roundRect(32, y + 2, 16, 14, 4); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 16px system-ui, sans-serif';
    ctx.fillText(`${i + 1}. ${kart.name}`, 56, y + 15);
    ctx.fillStyle = 'rgba(255,255,255,0.7)';
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(kart.finished ? 'FIN' : `L${Math.min(kart.lap, race.laps)}`, 172, y + 15);
    ctx.textAlign = 'left';
  });
}

function drawMinimap(ctx, race) {
  const x = 1046, y = 512, w = 218, h = 128;
  panel(ctx, x, y, w, h);
  ctx.fillStyle = '#ffd32a';
  ctx.font = 'bold 13px system-ui, sans-serif'; ctx.textAlign = 'left';
  ctx.fillText('LAGOON LOOP', x + 14, y + 22);
  const sx = (wx) => x + 12 + (wx / 1280) * (w - 24);
  const sy = (wy) => y + 30 + (wy / 720) * (h - 40);
  ctx.beginPath();
  SAMPLES.forEach((s, i) => { if (i === 0) ctx.moveTo(sx(s.x), sy(s.y)); else ctx.lineTo(sx(s.x), sy(s.y)); });
  ctx.closePath();
  ctx.strokeStyle = '#f4f6f8'; ctx.lineWidth = 7; ctx.lineJoin = 'round'; ctx.stroke();
  ctx.strokeStyle = '#4a4e57'; ctx.lineWidth = 4; ctx.stroke();
  for (const kart of race.karts) {
    ctx.fillStyle = kart.colour;
    ctx.strokeStyle = kart.isPlayer ? '#ffffff' : 'rgba(0,0,0,0.4)';
    ctx.lineWidth = kart.isPlayer ? 2.5 : 1;
    ctx.beginPath(); ctx.arc(sx(kart.x), sy(kart.y), kart.isPlayer ? 6 : 4.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  }
}

function drawSpeedAndHints(ctx, race) {
  const player = race.karts[0];
  panel(ctx, 16, 640, 352, 66);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 30px system-ui, sans-serif';
  ctx.fillText(`${Math.round(player.speed * 0.36)}`, 34, 682);
  ctx.fillStyle = '#a8f0e8';
  ctx.font = 'bold 14px system-ui, sans-serif';
  ctx.fillText('km/h', 96, 682);
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.font = 'bold 12.5px system-ui, sans-serif';
  ctx.fillText('WASD / arrows drive · SHIFT drift', 148, 664);
  ctx.fillText('SPACE item · mouse steers held', 148, 686);
  if (player.driftCharge > 0.1) {
    ctx.fillStyle = 'rgba(255,255,255,0.25)';
    ctx.beginPath(); ctx.roundRect(34, 690, 120, 8, 4); ctx.fill();
    ctx.fillStyle = player.driftCharge > 0.45 ? '#54d8e8' : '#ffd32a';
    ctx.beginPath(); ctx.roundRect(34, 690, 120 * Math.min(1, player.driftCharge / 0.9), 8, 4); ctx.fill();
  }
}

function drawToast(ctx, race) {
  if (!race.toast || race.time - race.toastAt > 2.6) return;
  const age = race.time - race.toastAt;
  const alpha = age < 0.15 ? age / 0.15 : age > 2.2 ? (2.6 - age) / 0.4 : 1;
  ctx.globalAlpha = Math.max(0, alpha);
  ctx.font = 'bold 30px system-ui, sans-serif';
  const w = ctx.measureText(race.toast).width + 56;
  panel(ctx, 640 - w / 2, 104, w, 52, 26);
  ctx.fillStyle = '#ffffff'; ctx.textAlign = 'center';
  ctx.fillText(race.toast, 640, 140);
  ctx.globalAlpha = 1;
}

function drawCountdown(ctx, race) {
  const t = race.countdown;
  panel(ctx, 640 - 235, 238, 470, 150, 22);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd32a';
  ctx.font = 'bold 25px system-ui, sans-serif';
  ctx.fillText('LAGOON LOOP KARTING', 640, 278);
  const lit = t > 2.2 ? 1 : t > 1.2 ? 2 : t > 0.25 ? 3 : 0;
  for (let i = 0; i < 3; i++) {
    ctx.fillStyle = lit === 0 ? '#2ed573' : i < lit ? '#ff4757' : 'rgba(255,255,255,0.22)';
    ctx.beginPath(); ctx.arc(640 + (i - 1) * 74, 330, 27, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(640 + (i - 1) * 74, 330, 27, 0, Math.PI * 2); ctx.stroke();
  }
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 21px system-ui, sans-serif';
  ctx.fillText(lit === 0 ? 'GO!' : 'On the grid — 3 laps, first home wins', 640, 374);
}

function drawFinish(ctx, race) {
  ctx.fillStyle = 'rgba(10,30,26,0.45)';
  ctx.fillRect(0, 0, 1280, 720);
  const player = race.karts[0];
  panel(ctx, 390, 108, 500, 470, 24);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd32a';
  ctx.font = 'bold 44px system-ui, sans-serif';
  ctx.fillText(player.place === 1 ? '🏆 YOU WIN!' : 'FINISH!', 640, 172);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 23px system-ui, sans-serif';
  ctx.fillText(`You crossed ${ordinal(player.place)} of 8 · ${formatTime(race.playerFinishedAt || race.time)}`, 640, 208);
  race.ranked.forEach((kart, i) => {
    const y = 252 + i * 38;
    if (kart.isPlayer) {
      ctx.fillStyle = 'rgba(255,71,87,0.4)';
      ctx.beginPath(); ctx.roundRect(430, y - 26, 420, 34, 9); ctx.fill();
    }
    ctx.fillStyle = kart.colour;
    ctx.beginPath(); ctx.roundRect(452, y - 20, 24, 20, 5); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 21px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(`${i + 1}.  ${kart.name}`, 492, y - 3);
    ctx.textAlign = 'right';
    ctx.fillStyle = 'rgba(255,255,255,0.8)';
    ctx.font = 'bold 17px system-ui, sans-serif';
    ctx.fillText(kart.finished ? formatTime(kart.finishTime) : `Lap ${Math.min(kart.lap, race.laps)}`, 826, y - 3);
    ctx.textAlign = 'center';
  });
  ctx.fillStyle = '#a8f0e8';
  ctx.font = 'bold 19px system-ui, sans-serif';
  ctx.fillText('Press ENTER or click to race again', 640, 552);
}

export function drawHud(ctx, race) {
  drawLapAndPlace(ctx, race);
  drawItemSlot(ctx, race);
  drawTower(ctx, race);
  drawMinimap(ctx, race);
  drawSpeedAndHints(ctx, race);
  // Race clock, top centre.
  panel(ctx, 566, 14, 148, 48, 12);
  ctx.fillStyle = '#ffffff'; ctx.textAlign = 'center';
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.fillText(formatTime(Math.max(0, race.time)), 640, 48);
  if (race.phase === 'countdown') drawCountdown(ctx, race);
  else drawToast(ctx, race);
  if (race.phase === 'finished') drawFinish(ctx, race);
  void INK;
}
