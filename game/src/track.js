// Lagoon Loop track: a closed Catmull-Rom spline ringing a turquoise lagoon.
// The whole island (water, sand, asphalt, palms, buoys) is pre-rendered once
// into an offscreen canvas so each frame only blits the visible slice.

export const WORLD = { w: 1680, h: 1260 };
export const ROAD_HALF = 58;   // half the asphalt width, in world px
export const SAND_HALF = 96;   // half the sandy island width

// Control points of the loop, clockwise starting on the bottom straight.
const CONTROL = [
  [430, 985], [770, 1045], [1120, 1005], [1375, 865], [1425, 600],
  [1285, 385], [1025, 265], [765, 305], [525, 225], [335, 365],
  [262, 625], [302, 845],
];

function catmull(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return [
    0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

export function buildTrack(rng) {
  const pts = [];
  const n = CONTROL.length;
  const perSegment = 60;
  for (let i = 0; i < n; i++) {
    const p0 = CONTROL[(i - 1 + n) % n];
    const p1 = CONTROL[i];
    const p2 = CONTROL[(i + 1) % n];
    const p3 = CONTROL[(i + 2) % n];
    for (let j = 0; j < perSegment; j++) {
      const [x, y] = catmull(p0, p1, p2, p3, j / perSegment);
      pts.push({ x, y, tx: 0, ty: 0, s: 0 });
    }
  }
  // Cumulative arc length and unit tangents.
  let length = 0;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % pts.length];
    a.s = length;
    length += Math.hypot(b.x - a.x, b.y - a.y);
  }
  for (let i = 0; i < pts.length; i++) {
    const prev = pts[(i - 1 + pts.length) % pts.length];
    const next = pts[(i + 1) % pts.length];
    const dx = next.x - prev.x;
    const dy = next.y - prev.y;
    const m = Math.hypot(dx, dy) || 1;
    pts[i].tx = dx / m;
    pts[i].ty = dy / m;
  }
  const track = { pts, length, layer: null };
  track.layer = renderLayer(track, rng);
  return track;
}

// Position (and heading) at arc length s, shifted sideways by `offset`
// (positive = left of travel direction... actually along the left normal).
export function pointAt(track, s, offset = 0) {
  const L = track.length;
  const wrapped = ((s % L) + L) % L;
  const pts = track.pts;
  let lo = 0;
  let hi = pts.length - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (pts[mid].s <= wrapped) lo = mid; else hi = mid - 1;
  }
  const a = pts[lo];
  const b = pts[(lo + 1) % pts.length];
  const segLen = ((b.s - a.s) + L) % L || 1;
  const t = Math.min(1, (wrapped - a.s) / segLen);
  const x = a.x + (b.x - a.x) * t;
  const y = a.y + (b.y - a.y) * t;
  const tx = a.tx + (b.tx - a.tx) * t;
  const ty = a.ty + (b.ty - a.ty) * t;
  const m = Math.hypot(tx, ty) || 1;
  const ux = tx / m;
  const uy = ty / m;
  return {
    x: x - uy * offset,
    y: y + ux * offset,
    angle: Math.atan2(uy, ux),
    tx: ux,
    ty: uy,
    idx: lo,
  };
}

// Nearest centerline sample to (x, y). Searches a window around hintIdx so it
// stays cheap per kart per frame; falls back to a full scan without a hint.
export function nearestOnTrack(track, x, y, hintIdx = -1) {
  const pts = track.pts;
  const n = pts.length;
  let best = -1;
  let bestD2 = Infinity;
  const consider = (i) => {
    const p = pts[((i % n) + n) % n];
    const d2 = (p.x - x) * (p.x - x) + (p.y - y) * (p.y - y);
    if (d2 < bestD2) { bestD2 = d2; best = ((i % n) + n) % n; }
  };
  if (hintIdx >= 0) {
    for (let d = -56; d <= 56; d++) consider(hintIdx + d);
  } else {
    for (let i = 0; i < n; i += 2) consider(i);
    for (let d = -3; d <= 3; d++) consider(best + d);
  }
  const p = pts[best];
  // Signed sideways distance: positive when left of the travel direction.
  const side = (x - p.x) * -p.ty + (y - p.y) * p.tx;
  return { idx: best, s: p.s, dist: Math.sqrt(bestD2), side, tx: p.tx, ty: p.ty };
}

// ---------------------------------------------------------------- rendering

function tracePath(ctx, track) {
  const pts = track.pts;
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
  ctx.closePath();
}

function strokeLoop(ctx, track, width, style, dash = null, dashOffset = 0) {
  ctx.save();
  ctx.lineWidth = width;
  ctx.strokeStyle = style;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  if (dash) {
    ctx.setLineDash(dash);
    ctx.lineDashOffset = dashOffset;
  }
  tracePath(ctx, track);
  ctx.stroke();
  ctx.restore();
}

function renderLayer(track, rng) {
  const layer = document.createElement('canvas');
  layer.width = WORLD.w;
  layer.height = WORLD.h;
  const ctx = layer.getContext('2d');

  // Lagoon water: deep teal at the edges, bright turquoise in the middle.
  const water = ctx.createRadialGradient(
    WORLD.w / 2, WORLD.h / 2, 120, WORLD.w / 2, WORLD.h / 2, WORLD.w * 0.72,
  );
  water.addColorStop(0, '#17b6c9');
  water.addColorStop(0.55, '#0d86a8');
  water.addColorStop(1, '#07597e');
  ctx.fillStyle = water;
  ctx.fillRect(0, 0, WORLD.w, WORLD.h);

  // Gentle wave sparkles scattered over the water.
  ctx.strokeStyle = 'rgba(255,255,255,0.16)';
  ctx.lineWidth = 2;
  ctx.lineCap = 'round';
  for (let i = 0; i < 520; i++) {
    const x = rng() * WORLD.w;
    const y = rng() * WORLD.h;
    const w = 9 + rng() * 20;
    ctx.beginPath();
    ctx.arc(x, y, w, Math.PI * 1.08, Math.PI * 1.55);
    ctx.stroke();
  }
  // Darker depth patches.
  for (let i = 0; i < 46; i++) {
    const x = rng() * WORLD.w;
    const y = rng() * WORLD.h;
    const r = 40 + rng() * 110;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, 'rgba(4,60,86,0.20)');
    g.addColorStop(1, 'rgba(4,60,86,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Shallows, then the sandy island ring, then a wet-sand inner edge.
  strokeLoop(ctx, track, (SAND_HALF + 30) * 2, 'rgba(140,232,214,0.40)');
  strokeLoop(ctx, track, SAND_HALF * 2, '#eed49c');
  strokeLoop(ctx, track, (SAND_HALF - 9) * 2, '#e6c98c');

  // Sand speckles on the island ring.
  for (let i = 0; i < 900; i++) {
    const s = rng() * track.length;
    const off = (ROAD_HALF + 6 + rng() * (SAND_HALF - ROAD_HALF - 8)) * (rng() < 0.5 ? -1 : 1);
    const p = pointAt(track, s, off);
    ctx.fillStyle = rng() < 0.5 ? 'rgba(190,150,90,0.35)' : 'rgba(255,246,214,0.5)';
    ctx.beginPath();
    ctx.arc(p.x, p.y, 1 + rng() * 2.2, 0, Math.PI * 2);
    ctx.fill();
  }

  // Red/white kerbs, asphalt, worn centre dashes.
  strokeLoop(ctx, track, (ROAD_HALF + 7) * 2, '#e4572e', [30, 30]);
  strokeLoop(ctx, track, (ROAD_HALF + 7) * 2, '#f6f1e7', [30, 30], 30);
  strokeLoop(ctx, track, ROAD_HALF * 2, '#3c434f');
  strokeLoop(ctx, track, (ROAD_HALF - 5) * 2, '#454d5a');
  strokeLoop(ctx, track, 4, 'rgba(255,255,255,0.5)', [24, 34]);

  // Asphalt grain.
  for (let i = 0; i < 1400; i++) {
    const s = rng() * track.length;
    const off = (rng() * 2 - 1) * (ROAD_HALF - 6);
    const p = pointAt(track, s, off);
    ctx.fillStyle = rng() < 0.5 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.10)';
    ctx.fillRect(p.x, p.y, 2.4, 2.4);
  }

  // Direction chevrons painted on the road.
  ctx.fillStyle = 'rgba(255,255,255,0.20)';
  for (let k = 0; k < 10; k++) {
    const p = pointAt(track, (k + 0.5) * track.length / 10, 0);
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.angle);
    ctx.beginPath();
    ctx.moveTo(20, 0);
    ctx.lineTo(-8, -17);
    ctx.lineTo(-2, 0);
    ctx.lineTo(-8, 17);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  drawStartLine(ctx, track);
  drawDecor(ctx, track, rng);
  return layer;
}

function drawStartLine(ctx, track) {
  const p = pointAt(track, 0, 0);
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(p.angle);
  const cols = 8;
  const rows = 3;
  const cw = (ROAD_HALF * 2) / cols;
  const ch = 9;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      ctx.fillStyle = (r + c) % 2 === 0 ? '#f8f8f8' : '#16181d';
      ctx.fillRect(-ch * rows / 2 + r * ch, -ROAD_HALF + c * cw, ch, cw);
    }
  }
  ctx.restore();
}

function drawDecor(ctx, track, rng) {
  // Buoys bobbing just off both shores.
  const buoyCount = 26;
  for (let i = 0; i < buoyCount; i++) {
    const s = (i + 0.5) * track.length / buoyCount;
    const side = i % 2 === 0 ? 1 : -1;
    const p = pointAt(track, s, side * (SAND_HALF + 34));
    ctx.fillStyle = 'rgba(0,40,60,0.25)';
    ctx.beginPath();
    ctx.ellipse(p.x + 3, p.y + 5, 11, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#e4572e';
    ctx.beginPath();
    ctx.arc(p.x, p.y, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(p.x, p.y, 9, -0.5, 0.9);
    ctx.lineTo(p.x, p.y);
    ctx.fill();
    ctx.fillStyle = '#ffd166';
    ctx.beginPath();
    ctx.arc(p.x, p.y, 3, 0, Math.PI * 2);
    ctx.fill();
  }

  // Palm trees on the sand: a soft shadow, radiating fronds, coconuts.
  for (let i = 0; i < 44; i++) {
    const s = rng() * track.length;
    const side = rng() < 0.5 ? -1 : 1;
    const off = side * (ROAD_HALF + 20 + rng() * 16);
    const p = pointAt(track, s, off);
    drawPalm(ctx, p.x, p.y, 0.8 + rng() * 0.55, rng);
  }

  // Beach umbrellas planted in the sand.
  const umbrellaColors = ['#ef476f', '#ffd166', '#06d6a0', '#4cc9f0', '#f78c6b'];
  for (let i = 0; i < 12; i++) {
    const s = rng() * track.length;
    const side = rng() < 0.5 ? -1 : 1;
    const p = pointAt(track, s, side * (ROAD_HALF + 24 + rng() * 12));
    const r = 17 + rng() * 6;
    ctx.fillStyle = 'rgba(120,90,40,0.25)';
    ctx.beginPath();
    ctx.ellipse(p.x + 5, p.y + 7, r, r * 0.55, 0, 0, Math.PI * 2);
    ctx.fill();
    for (let seg = 0; seg < 8; seg++) {
      ctx.fillStyle = seg % 2 === 0 ? umbrellaColors[i % umbrellaColors.length] : '#fff7ea';
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.arc(p.x, p.y, r, seg * Math.PI / 4, (seg + 1) * Math.PI / 4);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = '#8a5a33';
    ctx.beginPath();
    ctx.arc(p.x, p.y, 2.6, 0, Math.PI * 2);
    ctx.fill();
  }

  // Starfish sprinkled on the beach.
  for (let i = 0; i < 26; i++) {
    const s = rng() * track.length;
    const side = rng() < 0.5 ? -1 : 1;
    const p = pointAt(track, s, side * (ROAD_HALF + 12 + rng() * 24));
    drawStar(ctx, p.x, p.y, 5 + rng() * 4, rng() * Math.PI, '#f4845f');
  }

  // Lily pads drifting in the inner lagoon.
  let placed = 0;
  let guard = 0;
  while (placed < 34 && guard < 600) {
    guard++;
    const x = 480 + rng() * 720;
    const y = 400 + rng() * 460;
    if (nearestOnTrack(track, x, y).dist < SAND_HALF + 46) continue;
    const r = 11 + rng() * 15;
    ctx.fillStyle = rng() < 0.5 ? '#2a9d5c' : '#35b06a';
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.arc(x, y, r, 0.45, Math.PI * 2 - 0.45);
    ctx.closePath();
    ctx.fill();
    if (rng() < 0.4) {
      ctx.fillStyle = '#ff8fab';
      ctx.beginPath();
      ctx.arc(x + r * 0.3, y - r * 0.2, 4, 0, Math.PI * 2);
      ctx.fill();
    }
    placed++;
  }

  // Grey rocks poking out of the outer water.
  for (let i = 0; i < 18; i++) {
    const s = rng() * track.length;
    const side = rng() < 0.5 ? -1 : 1;
    const p = pointAt(track, s, side * (SAND_HALF + 70 + rng() * 90));
    if (p.x < 30 || p.y < 30 || p.x > WORLD.w - 30 || p.y > WORLD.h - 30) continue;
    const r = 12 + rng() * 20;
    ctx.fillStyle = 'rgba(0,40,60,0.22)';
    ctx.beginPath();
    ctx.ellipse(p.x + 4, p.y + 7, r * 1.05, r * 0.55, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#7d8590';
    ctx.beginPath();
    for (let k = 0; k < 7; k++) {
      const a = k / 7 * Math.PI * 2;
      const rr = r * (0.75 + rng() * 0.4);
      const vx = p.x + Math.cos(a) * rr;
      const vy = p.y + Math.sin(a) * rr * 0.8;
      if (k === 0) ctx.moveTo(vx, vy); else ctx.lineTo(vx, vy);
    }
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.28)';
    ctx.beginPath();
    ctx.ellipse(p.x - r * 0.25, p.y - r * 0.3, r * 0.4, r * 0.22, -0.5, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawPalm(ctx, x, y, scale, rng) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.fillStyle = 'rgba(110,80,35,0.28)';
  ctx.beginPath();
  ctx.ellipse(9, 13, 30, 13, 0.4, 0, Math.PI * 2);
  ctx.fill();
  const fronds = 8;
  const baseAngle = rng() * Math.PI * 2;
  for (let i = 0; i < fronds; i++) {
    const a = baseAngle + i / fronds * Math.PI * 2;
    const len = 30 + rng() * 9;
    const tipX = Math.cos(a) * len;
    const tipY = Math.sin(a) * len;
    const midX = Math.cos(a + 0.35) * len * 0.55;
    const midY = Math.sin(a + 0.35) * len * 0.55;
    ctx.strokeStyle = i % 2 === 0 ? '#1e8a4c' : '#27a35a';
    ctx.lineWidth = 5.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(midX, midY, tipX, tipY);
    ctx.stroke();
  }
  ctx.fillStyle = '#8a5a33';
  for (let i = 0; i < 3; i++) {
    const a = baseAngle + i * 2.1;
    ctx.beginPath();
    ctx.arc(Math.cos(a) * 5, Math.sin(a) * 5, 4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawStar(ctx, x, y, r, rot, color) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.fillStyle = color;
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = i / 10 * Math.PI * 2 - Math.PI / 2;
    const rr = i % 2 === 0 ? r : r * 0.45;
    const vx = Math.cos(a) * rr;
    const vy = Math.sin(a) * rr;
    if (i === 0) ctx.moveTo(vx, vy); else ctx.lineTo(vx, vy);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}
