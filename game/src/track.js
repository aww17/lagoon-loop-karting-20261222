// The Lagoon Loop circuit: a closed spline sampled once, plus every
// trackside fact the race logic needs (grid slots, item pods, boost pads,
// the sandy shortcut). All coordinates are world pixels on a 1280x720 field,
// seen straight from above.

export const WORLD = { w: 1280, h: 720 };
export const TRACK_WIDTH = 96;

// Control points, clockwise from the start straight at the bottom.
const CONTROL = [
  [300, 585], [560, 612], [830, 600], [1045, 535], [1135, 405],
  [1040, 285], [1095, 165], [905, 108], [700, 172], [525, 112],
  [345, 152], [215, 262], [305, 385], [185, 478],
];

function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t, t3 = t2 * t;
  return [
    0.5 * ((2 * p1[0]) + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

export const SAMPLES = (() => {
  const pts = [];
  const per = 48;
  for (let i = 0; i < CONTROL.length; i++) {
    const p0 = CONTROL[(i - 1 + CONTROL.length) % CONTROL.length];
    const p1 = CONTROL[i];
    const p2 = CONTROL[(i + 1) % CONTROL.length];
    const p3 = CONTROL[(i + 2) % CONTROL.length];
    for (let j = 0; j < per; j++) pts.push(catmullRom(p0, p1, p2, p3, j / per));
  }
  return pts.map(([x, y], i) => {
    const [nx, ny] = pts[(i + 1) % pts.length];
    const [px, py] = pts[(i - 1 + pts.length) % pts.length];
    const dx = nx - px, dy = ny - py;
    const len = Math.hypot(dx, dy) || 1;
    return { x, y, tx: dx / len, ty: dy / len, angle: Math.atan2(dy, dx) };
  });
})();

export const N = SAMPLES.length;
export const wrapIndex = (i) => ((Math.round(i) % N) + N) % N;
export const sampleAt = (i) => SAMPLES[wrapIndex(i)];

/** Point `lateral` pixels to the left of the racing line at sample i. */
export function pointAt(i, lateral = 0) {
  const s = sampleAt(i);
  return { x: s.x - s.ty * lateral, y: s.y + s.tx * lateral, angle: s.angle };
}

/** Nearest sample to (x, y), searching a window around `hint`. */
export function nearestSample(x, y, hint) {
  let best = wrapIndex(hint), bestD = Infinity;
  for (let k = -70; k <= 70; k++) {
    const i = wrapIndex(hint + k);
    const s = SAMPLES[i];
    const d = (s.x - x) ** 2 + (s.y - y) ** 2;
    if (d < bestD) { bestD = d; best = i; }
  }
  return { index: best, dist: Math.sqrt(bestD) };
}

/** How sharply the track bends ahead of sample i (0 straight, 1 hairpin). */
export function bendAhead(i, span = 46) {
  const a = sampleAt(i).angle, b = sampleAt(i + span).angle;
  let d = Math.abs(b - a) % (Math.PI * 2);
  if (d > Math.PI) d = Math.PI * 2 - d;
  return Math.min(1, d / 1.5);
}

// The start/finish line sits at sample 6 on the bottom straight.
export const START_INDEX = 38;

// Eight grid slots in two staggered columns behind the line.
export const GRID = Array.from({ length: 8 }, (_, k) => {
  const row = Math.floor(k / 2);
  const side = k % 2 === 0 ? -24 : 24;
  const at = START_INDEX - 12 - row * 14 + (k % 2) * 6;
  const p = pointAt(at, side);
  return { ...p, sample: wrapIndex(at) };
});

// Gift pods: floating item pickups in rows across the track.
export const POD_ROWS = [150, 300, 500, 600].map((at) =>
  [-30, 0, 30].map((lateral, i) => ({ ...pointAt(at + (i - 1) * 5, lateral), sample: at, taken: 0 })));

// Boost pads on the racing line out of the slow corners.
export const BOOST_PADS = [88, 322, 640].map((at) => ({ ...pointAt(at, 0), sample: at }));

// The sandy shortcut: a pale cut across the infield hairpin. It is shorter
// but draggy, so it only pays with a Turbo Mango lit.
export const SHORTCUT = { from: pointAt(548, -42), to: pointAt(608, -42) };

export function onShortcut(x, y) {
  const { from: a, to: b } = SHORTCUT;
  const vx = b.x - a.x, vy = b.y - a.y;
  const t = Math.max(0, Math.min(1, ((x - a.x) * vx + (y - a.y) * vy) / (vx * vx + vy * vy)));
  return Math.hypot(x - (a.x + vx * t), y - (a.y + vy * t)) < 34;
}

// Fixed scenery, all drawn flat from above with a contact shadow.
export const TREES = [
  [120, 120, 30], [160, 640, 26], [640, 295, 30], [760, 430, 28],
  [455, 470, 30], [1180, 640, 30], [1185, 110, 26], [90, 330, 24],
  [560, 250, 24], [905, 330, 22], [395, 300, 20], [700, 520, 20],
];
export const POND = { x: 640, y: 385, rx: 118, ry: 62 };
export const TENTS = [[430, 360, '#ff7a59'], [845, 235, '#ffd166'], [340, 462, '#4ecdc4']];
export const TYRE_STACKS = [70, 250, 430, 610].map((at) => pointAt(at, TRACK_WIDTH / 2 + 22));
