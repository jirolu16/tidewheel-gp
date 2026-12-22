// Three hand-shaped circuits. Each is a closed Catmull-Rom loop sampled into
// centreline points with tangents; karts, AI, laps and the minimap all read
// the same samples, so what you see is exactly what the physics uses.
const T = (name, sub, theme, pts, gate) => ({ name, sub, theme, pts, gate });
export const TRACKS = [
  T("Coral Crown Circuit", "Sunset lagoon · wide sweepers", {
    water: "#0b6e8c", water2: "#0a5a78", sand: "#f6d68a", grass: "#3fae5a",
    road: "#5b4a68", roadEdge: "#ffffff", kerbA: "#ff4d6d", kerbB: "#ffffff",
    sky: "#ffb36b", accent: "#ffcf3f",
  }, [[0,-620],[420,-560],[640,-260],[520,60],[700,340],[430,600],[60,520],[-180,700],[-560,560],[-680,180],[-480,-120],[-620,-420],[-320,-640]],
    { from: 0.30, to: 0.46, label: "TIDE GATE" }),
  T("Lantern Market Mile", "Night market · tight chicanes", {
    water: "#123a6d", water2: "#0d2c55", sand: "#e8c98a", grass: "#2e7d5b",
    road: "#3d3d5c", roadEdge: "#ffe082", kerbA: "#ffb300", kerbB: "#263238",
    sky: "#2b2a6b", accent: "#ff8a65",
  }, [[0,-640],[300,-600],[260,-320],[560,-180],[640,140],[360,300],[520,580],[120,640],[-80,380],[-420,520],[-640,220],[-420,-40],[-600,-360],[-300,-600]],
    { from: 0.58, to: 0.72, label: "MARKET CUT" }),
  T("Volcano Wake Speedway", "Ash coast · fast and brave", {
    water: "#5e35b1", water2: "#4527a0", sand: "#d7a06a", grass: "#6d4c41",
    road: "#37474f", roadEdge: "#ffccbc", kerbA: "#ff5722", kerbB: "#ffffff",
    sky: "#ff7043", accent: "#ffee58",
  }, [[0,-660],[460,-520],[380,-200],[680,40],[560,420],[180,560],[-40,720],[-480,600],[-700,260],[-460,20],[-660,-300],[-380,-620]],
    { from: 0.16, to: 0.30, label: "LAVA GATE" }),
];

function catmull(p0, p1, p2, p3, t) {
  const t2 = t * t, t3 = t2 * t;
  return [0, 1].map((i) => 0.5 * ((2 * p1[i]) + (-p0[i] + p2[i]) * t +
    (2 * p0[i] - 5 * p1[i] + 4 * p2[i] - p3[i]) * t2 +
    (-p0[i] + 3 * p1[i] - 3 * p2[i] + p3[i]) * t3));
}

// Build sampled centreline: 24 samples per control segment.
export function buildTrack(def) {
  const pts = def.pts.map(([x, y]) => [x * 1.55, y * 1.55]), n = pts.length, samples = [];
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < 24; j++) {
      const [x, y] = catmull(pts[(i - 1 + n) % n], pts[i], pts[(i + 1) % n], pts[(i + 2) % n], j / 24);
      samples.push({ x, y });
    }
  }
  let length = 0;
  for (let i = 0; i < samples.length; i++) {
    const a = samples[i], b = samples[(i + 1) % samples.length];
    a.dx = b.x - a.x; a.dy = b.y - a.y;
    a.seg = Math.hypot(a.dx, a.dy); a.s = length; length += a.seg;
    a.tx = a.dx / (a.seg || 1); a.ty = a.dy / (a.seg || 1);
    a.nx = -a.ty; a.ny = a.tx; // left normal
  }
  const at = (frac, lateral = 0) => {
    const target = ((frac % 1) + 1) % 1 * length;
    let lo = 0, hi = samples.length - 1;
    while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (samples[mid].s <= target) lo = mid; else hi = mid - 1; }
    const a = samples[lo], f = a.seg ? (target - a.s) / a.seg : 0;
    return {
      x: a.x + a.dx * f + a.nx * lateral, y: a.y + a.dy * f + a.ny * lateral,
      tx: a.tx, ty: a.ty, nx: a.nx, ny: a.ny, angle: Math.atan2(a.ty, a.tx), index: lo,
    };
  };
  // Item rows: 6 rows of 4 boxes = 24 boxes; boost pads: 6; coins: 36.
  const itemRows = [0.10, 0.26, 0.42, 0.58, 0.74, 0.90].map((f) =>
    [-54, -18, 18, 54].map((lat) => ({ ...at(f, lat), taken: 0 })));
  const pads = [0.18, 0.34, 0.50, 0.66, 0.82, 0.97].map((f, i) =>
    ({ ...at(f, i % 2 ? 30 : -30), spin: i }));
  const coins = [];
  for (let i = 0; i < 36; i++) coins.push({ ...at(i / 36 + 0.014, Math.sin(i * 2.4) * 44), taken: 0 });
  const gateA = at(def.gate.from), gateB = at(def.gate.to);
  return { def, samples, length, at, itemRows, pads, coins, gateA, gateB, width: 150 };
}

// Nearest centreline sample near a hint index (karts keep their last index).
export function nearestOnTrack(track, x, y, hint = 0) {
  const s = track.samples, N = s.length;
  let best = hint, bestD = Infinity;
  for (let k = -40; k <= 80; k++) {
    const i = ((hint + k) % N + N) % N;
    const d = (s[i].x - x) ** 2 + (s[i].y - y) ** 2;
    if (d < bestD) { bestD = d; best = i; }
  }
  const a = s[best];
  const lateral = (x - a.x) * a.nx + (y - a.y) * a.ny;
  return { index: best, s: a.s, lateral, dist: Math.sqrt(bestD), sample: a };
}
