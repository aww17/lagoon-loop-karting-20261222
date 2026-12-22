// Drawing the Lagoon Loop from directly overhead: mown grass, a lagoon in
// the infield, kerbed asphalt, gift pods, boost pads, and eight chunky
// karts with ground-contact shadows. Nothing floats, no horizon — the
// whole circuit reads at a glance.

import { BOOST_PADS, GRID, POND, SAMPLES, SHORTCUT, START_INDEX, TENTS, TRACK_WIDTH, TREES, TYRE_STACKS, pointAt } from './track.js';

const PALETTE = {
  grassA: '#3fae5a', grassB: '#379c50', sand: '#eed9a3', asphalt: '#4a4e57',
  asphaltEdge: '#f4f6f8', kerb: '#e84118', line: '#ffd32a',
};

function ribbon(ctx, width, style, dash = null, dashOffset = 0) {
  ctx.beginPath();
  SAMPLES.forEach((s, i) => { if (i === 0) ctx.moveTo(s.x, s.y); else ctx.lineTo(s.x, s.y); });
  ctx.closePath();
  ctx.lineWidth = width;
  ctx.strokeStyle = style;
  ctx.lineJoin = 'round';
  ctx.setLineDash(dash ?? []);
  ctx.lineDashOffset = dashOffset;
  ctx.stroke();
  ctx.setLineDash([]);
}

function drawGround(ctx, time) {
  for (let x = 0; x < 1280; x += 80) {
    ctx.fillStyle = (x / 80) % 2 ? PALETTE.grassA : PALETTE.grassB;
    ctx.fillRect(x, 0, 80, 720);
  }
  // Lagoon in the infield, with a sandy shore and slow sparkle.
  ctx.fillStyle = PALETTE.sand;
  ctx.beginPath(); ctx.ellipse(POND.x, POND.y, POND.rx + 16, POND.ry + 14, 0, 0, Math.PI * 2); ctx.fill();
  const water = ctx.createRadialGradient(POND.x - 30, POND.y - 18, 12, POND.x, POND.y, POND.rx);
  water.addColorStop(0, '#54d8e8'); water.addColorStop(1, '#1b9aaa');
  ctx.fillStyle = water;
  ctx.beginPath(); ctx.ellipse(POND.x, POND.y, POND.rx, POND.ry, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = 3;
  for (let i = 0; i < 3; i++) {
    const wob = Math.sin(time * 1.4 + i * 2.1) * 6;
    ctx.beginPath();
    ctx.ellipse(POND.x - 44 + i * 44, POND.y - 14 + i * 15, 22 + wob, 6, 0, Math.PI * 0.15, Math.PI * 0.85);
    ctx.stroke();
  }
  // Sandy shortcut across the hairpin.
  ctx.strokeStyle = PALETTE.sand; ctx.lineWidth = 64; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(SHORTCUT.from.x, SHORTCUT.from.y); ctx.lineTo(SHORTCUT.to.x, SHORTCUT.to.y); ctx.stroke();
  ctx.strokeStyle = 'rgba(190,150,80,0.8)'; ctx.lineWidth = 4; ctx.setLineDash([10, 12]);
  ctx.beginPath(); ctx.moveTo(SHORTCUT.from.x, SHORTCUT.from.y); ctx.lineTo(SHORTCUT.to.x, SHORTCUT.to.y); ctx.stroke();
  ctx.setLineDash([]);
}

function drawTrack(ctx) {
  ribbon(ctx, TRACK_WIDTH + 30, PALETTE.sand);                 // runoff apron
  ribbon(ctx, TRACK_WIDTH + 14, PALETTE.asphaltEdge);          // white edge
  ribbon(ctx, TRACK_WIDTH + 14, PALETTE.kerb, [26, 26]);       // red kerb blocks
  ribbon(ctx, TRACK_WIDTH, PALETTE.asphalt);
  ribbon(ctx, 5, 'rgba(255,255,255,0.75)', [30, 34]);          // centre dashes
  // Start/finish chequer band across the full width.
  const s = SAMPLES[START_INDEX];
  ctx.save();
  ctx.translate(s.x, s.y); ctx.rotate(s.angle);
  const cell = 12, rows = 3, cols = Math.floor(TRACK_WIDTH / cell);
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    ctx.fillStyle = (r + c) % 2 ? '#14161a' : '#ffffff';
    ctx.fillRect(-rows * cell / 2 + r * cell, -TRACK_WIDTH / 2 + c * cell, cell, cell);
  }
  ctx.restore();
  // Grid slot outlines behind the line.
  ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = 3;
  for (const p of GRID) {
    ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.angle);
    ctx.strokeRect(-24, -17, 48, 34);
    ctx.restore();
  }
  // Direction chevrons painted on the asphalt.
  ctx.fillStyle = 'rgba(255,211,42,0.85)';
  for (const at of [60, 240, 360, 640]) {
    const p = pointAt(at, 0);
    ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.angle);
    ctx.beginPath(); ctx.moveTo(16, 0); ctx.lineTo(-8, -15); ctx.lineTo(-2, 0); ctx.lineTo(-8, 15); ctx.closePath(); ctx.fill();
    ctx.restore();
  }
}

function drawScenery(ctx) {
  // Grandstand along the top straight (flat roof, seen from above).
  ctx.fillStyle = 'rgba(0,0,0,0.18)'; ctx.fillRect(764, 30, 236, 40);
  ctx.fillStyle = '#ff7a59'; ctx.fillRect(760, 24, 236, 40);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 16px system-ui, sans-serif'; ctx.textAlign = 'center';
  ctx.fillText('LAGOON LOOP GRAND PRIX', 878, 50);
  for (const [x, y, colour] of TENTS) {
    ctx.fillStyle = 'rgba(0,0,0,0.16)';
    ctx.beginPath(); ctx.ellipse(x + 4, y + 8, 30, 16, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = colour;
    ctx.beginPath(); ctx.moveTo(x - 30, y + 16); ctx.lineTo(x, y - 24); ctx.lineTo(x + 30, y + 16); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.beginPath(); ctx.moveTo(x - 11, y + 16); ctx.lineTo(x, y - 8); ctx.lineTo(x + 11, y + 16); ctx.closePath(); ctx.fill();
  }
  for (const [x, y, r] of TREES) {
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    ctx.beginPath(); ctx.ellipse(x + 5, y + 7, r, r * 0.72, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#1e7d46';
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#27ae60';
    ctx.beginPath(); ctx.arc(x - r * 0.28, y - r * 0.28, r * 0.66, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#2ecc71';
    ctx.beginPath(); ctx.arc(x - r * 0.38, y - r * 0.4, r * 0.36, 0, Math.PI * 2); ctx.fill();
  }
  for (const t of TYRE_STACKS) {
    for (let i = 0; i < 3; i++) {
      ctx.fillStyle = i % 2 ? '#57606f' : '#2f3542';
      ctx.beginPath(); ctx.arc(t.x + (i - 1) * 17, t.y, 11, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#2f3542';
      ctx.beginPath(); ctx.arc(t.x + (i - 1) * 17, t.y, 5, 0, Math.PI * 2); ctx.fill();
    }
  }
}

export function drawItemIcon(ctx, kind, x, y, size) {
  ctx.save(); ctx.translate(x, y);
  if (kind === 'mango') {
    ctx.fillStyle = '#ff9f1c';
    ctx.beginPath(); ctx.ellipse(0, size * 0.1, size * 0.52, size * 0.66, 0.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffcf5c';
    ctx.beginPath(); ctx.ellipse(-size * 0.18, -size * 0.12, size * 0.26, size * 0.38, 0.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#27ae60';
    ctx.beginPath(); ctx.ellipse(size * 0.28, -size * 0.58, size * 0.34, size * 0.15, -0.6, 0, Math.PI * 2); ctx.fill();
  } else if (kind === 'bubble') {
    ctx.fillStyle = 'rgba(78,205,196,0.35)';
    ctx.strokeStyle = '#4ecdc4'; ctx.lineWidth = Math.max(2, size * 0.12);
    ctx.beginPath(); ctx.arc(0, 0, size * 0.68, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.lineWidth = Math.max(2, size * 0.14);
    ctx.beginPath(); ctx.arc(0, 0, size * 0.46, Math.PI * 1.05, Math.PI * 1.55); ctx.stroke();
  } else {
    ctx.fillStyle = '#6d4c41';
    ctx.beginPath(); ctx.arc(0, 0, size * 0.62, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#8d6e63';
    ctx.beginPath(); ctx.arc(-size * 0.2, -size * 0.2, size * 0.34, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#3e2723';
    for (const [dx, dy] of [[-0.16, -0.05], [0.16, -0.05], [0, 0.18]]) {
      ctx.beginPath(); ctx.arc(dx * size, dy * size, size * 0.09, 0, Math.PI * 2); ctx.fill();
    }
  }
  ctx.restore();
}

function drawPickups(ctx, race) {
  for (const pad of BOOST_PADS) {
    ctx.save(); ctx.translate(pad.x, pad.y); ctx.rotate(pad.angle);
    ctx.fillStyle = '#0e7c86';
    ctx.beginPath(); ctx.roundRect(-20, -24, 40, 48, 9); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.roundRect(-20, -24, 40, 48, 9); ctx.stroke();
    ctx.fillStyle = '#54d8e8';
    for (const dx of [-13, 5]) {
      ctx.beginPath();
      ctx.moveTo(dx + 12, 0); ctx.lineTo(dx - 6, -17); ctx.lineTo(dx - 1, 0); ctx.lineTo(dx - 6, 17);
      ctx.closePath(); ctx.fill();
    }
    ctx.restore();
  }
  for (const slick of race.slicks) {
    ctx.fillStyle = 'rgba(30,24,20,0.82)';
    ctx.beginPath(); ctx.ellipse(slick.x, slick.y, 22, 15, slick.x * 0.01, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.beginPath(); ctx.ellipse(slick.x - 6, slick.y - 4, 8, 4, -0.5, 0, Math.PI * 2); ctx.fill();
  }
  // Gift pods: teal orbs with a gold star, bobbing in place.
  for (const row of race.pods) for (const pod of row) {
    if (pod.taken > 0) continue;
    const bob = Math.sin(race.time * 3.2 + pod.x * 0.05) * 2.5;
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.beginPath(); ctx.ellipse(pod.x, pod.y + 13, 15, 6, 0, 0, Math.PI * 2); ctx.fill();
    const orb = ctx.createRadialGradient(pod.x - 5, pod.y - 7 + bob, 3, pod.x, pod.y + bob, 17);
    orb.addColorStop(0, '#a8f0e8'); orb.addColorStop(0.55, '#17b8a6'); orb.addColorStop(1, '#0e7c86');
    ctx.fillStyle = orb;
    ctx.beginPath(); ctx.arc(pod.x, pod.y + bob, 16, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(pod.x, pod.y + bob, 16, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = '#ffd32a';
    ctx.save(); ctx.translate(pod.x, pod.y + bob); ctx.rotate(race.time * 1.6);
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const r = i % 2 ? 4.5 : 10, a = (i / 10) * Math.PI * 2 - Math.PI / 2;
      if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r); else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    ctx.closePath(); ctx.fill(); ctx.restore();
  }
}

function roundRectPath(ctx, x, y, w, h, r) {
  ctx.beginPath(); ctx.roundRect(x, y, w, h, r);
}

export function drawKart(ctx, kart, time) {
  ctx.save();
  ctx.translate(kart.x, kart.y);
  // Ground-contact shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath(); ctx.ellipse(3, 6, 27, 17, kart.angle, 0, Math.PI * 2); ctx.fill();
  ctx.rotate(kart.angle);
  if (kart.boost > 0) {
    const flame = 22 + Math.sin(time * 42 + kart.id) * 7;
    const grad = ctx.createLinearGradient(-24, 0, -24 - flame - 16, 0);
    grad.addColorStop(0, '#fff3b0'); grad.addColorStop(0.45, '#ff9f1c'); grad.addColorStop(1, 'rgba(232,65,24,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(-22, -8); ctx.lineTo(-24 - flame - 16, 0); ctx.lineTo(-22, 8); ctx.closePath(); ctx.fill();
  }
  // Wheels.
  ctx.fillStyle = '#1c1e24';
  for (const [wx, wy] of [[15, -17], [15, 17], [-16, -18], [-16, 18]]) {
    roundRectPath(ctx, wx - 8, wy - 5, 16, 10, 4); ctx.fill();
  }
  // Body: nose, side pods, rear wing.
  ctx.fillStyle = kart.colour;
  roundRectPath(ctx, -24, -15, 50, 30, 12); ctx.fill();
  ctx.beginPath();
  ctx.moveTo(24, -11); ctx.lineTo(38, 0); ctx.lineTo(24, 11); ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  roundRectPath(ctx, -27, -19, 9, 38, 4); ctx.fill();
  ctx.fillStyle = '#ffffff';
  roundRectPath(ctx, -6, -15, 16, 30, 6); ctx.fill();
  ctx.fillStyle = kart.colour;
  ctx.font = 'bold 15px system-ui, sans-serif'; ctx.textAlign = 'center';
  ctx.fillText(String(kart.id + 1), 2, 5.5);
  // Seat and driver helmet.
  ctx.fillStyle = '#2f3542';
  ctx.beginPath(); ctx.arc(-13, 0, 10, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = kart.helmet;
  ctx.beginPath(); ctx.arc(-12, 0, 8.5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = kart.colour;
  ctx.beginPath(); ctx.arc(-12, 0, 8.5, -0.7, 0.7); ctx.fill();
  ctx.restore();

  if (kart.shield > 0) {
    ctx.fillStyle = 'rgba(78,205,196,0.20)';
    ctx.strokeStyle = 'rgba(78,205,196,0.95)'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(kart.x, kart.y, 34 + Math.sin(time * 5) * 2, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  }
  if (kart.spin > 0) {
    ctx.fillStyle = '#ffd32a';
    ctx.font = 'bold 18px system-ui, sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('★ ★ ★', kart.x, kart.y - 30);
  }
  if (kart.isPlayer) {
    const bob = Math.sin(time * 4) * 3;
    ctx.fillStyle = '#ff4757';
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(kart.x, kart.y - 34 + bob);
    ctx.lineTo(kart.x - 11, kart.y - 52 + bob);
    ctx.lineTo(kart.x + 11, kart.y - 52 + bob);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 13px system-ui, sans-serif'; ctx.textAlign = 'center';
    ctx.strokeStyle = 'rgba(0,0,0,0.55)'; ctx.lineWidth = 3;
    ctx.strokeText('YOU', kart.x, kart.y - 58 + bob);
    ctx.fillText('YOU', kart.x, kart.y - 58 + bob);
  }
}

export function drawParticles(ctx, particles) {
  for (const p of particles) {
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife) * 0.85;
    ctx.fillStyle = p.colour;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
}

export function drawWorld(ctx, race) {
  drawGround(ctx, race.time);
  drawTrack(ctx);
  drawScenery(ctx);
  drawPickups(ctx, race);
  const sorted = [...race.karts].sort((a, b) => a.y - b.y);
  for (const kart of sorted) drawKart(ctx, kart, race.time);
  drawParticles(ctx, race.particles);
}
