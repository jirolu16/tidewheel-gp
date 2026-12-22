// HUD and screens. Big, high-contrast numbers: lap, position, speed, item,
// wake meter and a live minimap must all read at thumbnail size.
import { LAPS, itemById, CONTROLS, POINTS } from "./config.js";
import { gateOpen } from "./render.js";

const panel = (ctx, x, y, w, h, fill = "rgba(4,32,48,.82)") => {
  ctx.fillStyle = fill; ctx.strokeStyle = "rgba(255,255,255,.55)"; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 18); ctx.fill(); ctx.stroke();
};
const text = (ctx, s, x, y, size, color = "#fff", align = "left", weight = 900) => {
  ctx.font = `${weight} ${size}px system-ui`; ctx.textAlign = align;
  ctx.lineWidth = Math.max(3, size / 7); ctx.strokeStyle = "rgba(4,32,48,.8)";
  ctx.strokeText(s, x, y); ctx.fillStyle = color; ctx.fillText(s, x, y);
};
const fmtTime = (t) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, "0")}.${Math.floor(t % 1 * 10)}`;
export { fmtTime, text, panel };

export function drawHud(ctx, race) {
  const p = race.karts[0], theme = race.track.def.theme;
  // top-left: lap + position
  panel(ctx, 22, 20, 330, 118);
  text(ctx, `LAP ${p.lap}/${LAPS}`, 44, 76, 52, "#ffcf3f");
  text(ctx, `POS ${p.position}/8`, 44, 122, 34, "#ffffff");
  text(ctx, fmtTime(race.time), 330, 122, 30, "#7df9ff", "right");
  // top-centre: track + gate state
  panel(ctx, 430, 20, 420, 74);
  text(ctx, race.track.def.name.toUpperCase(), 640, 54, 27, "#ffffff", "center");
  const open = gateOpen(race), left = Math.ceil(open ? 9 - race.time % 18 : 18 - race.time % 18);
  text(ctx, `${race.track.def.gate.label} ${open ? "OPEN" : "FLOODED"} · ${left}s`, 640, 84, 22,
    open ? "#2ee6a8" : "#ff8a65", "center");
  // top-right: item slot
  panel(ctx, 1086, 20, 172, 138);
  if (p.itemRoll > 0) {
    text(ctx, "🎲", 1172, 92, 58, "#fff", "center");
    text(ctx, "ROLLING…", 1172, 132, 20, "#7df9ff", "center");
  } else if (p.item) {
    const item = itemById(p.item);
    text(ctx, item.icon, 1172, 94, 62, "#fff", "center");
    text(ctx, item.label, 1172, 134, 19, item.color, "center");
  } else {
    text(ctx, "?", 1172, 94, 58, "rgba(255,255,255,.5)", "center");
    text(ctx, "GRAB A BOX!", 1172, 134, 19, "#ffffff", "center");
  }
  // bottom-left: standings tower
  panel(ctx, 22, 408, 216, 292);
  text(ctx, "STANDINGS", 40, 442, 21, theme.accent);
  [...race.karts].sort((a, b) => a.position - b.position).forEach((k, i) => {
    const y = 474 + i * 28;
    ctx.fillStyle = k.color; ctx.beginPath(); ctx.roundRect(40, y - 18, 18, 18, 5); ctx.fill();
    text(ctx, `${k.position} ${k.name}`, 66, y, 21, k.isPlayer ? "#ffcf3f" : "#ffffff");
    if (k.finished) text(ctx, "🏁", 222, y, 19, "#fff", "right");
  });
  // bottom-right: speed + wake + drift
  panel(ctx, 978, 520, 280, 180);
  text(ctx, `${Math.round(Math.abs(p.speed) * 0.36)}`, 1236, 606, 74, "#ffffff", "right");
  text(ctx, "km/h", 1236, 636, 22, "#7df9ff", "right");
  text(ctx, "WAKE", 1000, 556, 20, "#7df9ff");
  ctx.fillStyle = "rgba(255,255,255,.22)"; ctx.beginPath(); ctx.roundRect(1000, 564, 118, 16, 8); ctx.fill();
  ctx.fillStyle = "#00e5ff"; ctx.beginPath(); ctx.roundRect(1000, 564, 118 * p.wake, 16, 8); ctx.fill();
  text(ctx, p.drift ? "DRIFT!" : "DRIFT", 1000, 616, 20, p.driftCharge > 0.55 ? "#ff9100" : "#ffffff");
  ctx.fillStyle = "rgba(255,255,255,.22)"; ctx.beginPath(); ctx.roundRect(1000, 624, 118, 16, 8); ctx.fill();
  ctx.fillStyle = p.driftCharge > 1.1 ? "#ff3d00" : "#ff9100";
  ctx.beginPath(); ctx.roundRect(1000, 624, 118 * Math.min(1, p.driftCharge / 1.6), 16, 8); ctx.fill();
  text(ctx, `¢ ${p.coins}`, 1000, 678, 24, "#ffd54f");
  if (p.shield > 0) text(ctx, "🫧 SHIELD", 1150, 678, 21, "#7df9ff", "right");
  if (p.star > 0) text(ctx, "⭐ STAR!", 1150, 678, 21, "#ffee58", "right");
  drawMinimap(ctx, race);
  if (race.banner && race.time < race.bannerUntil)
    text(ctx, race.banner, 640, 238, 64, "#ffcf3f", "center");
  const tangent = race.track.samples[p.sIndex];
  if (tangent && p.speed > 80 &&
      Math.cos(p.angle) * tangent.tx + Math.sin(p.angle) * tangent.ty < -0.5)
    text(ctx, "⚠ WRONG WAY! ⚠", 640, 320, 54, "#ff4d6d", "center");
}

function drawMinimap(ctx, race) {
  const x0 = 1064, y0 = 196, w = 194, h = 194;
  panel(ctx, x0 - 12, y0 - 12, w + 24, h + 24, "rgba(4,32,48,.72)");
  const pts = race.track.samples;
  let minX = 1e9, maxX = -1e9, minY = 1e9, maxY = -1e9;
  for (const p of pts) { minX = Math.min(minX, p.x); maxX = Math.max(maxX, p.x);
    minY = Math.min(minY, p.y); maxY = Math.max(maxY, p.y); }
  const sx = w / (maxX - minX), sy = h / (maxY - minY), s = Math.min(sx, sy);
  const map = (x, y) => [x0 + (x - minX) * s + (w - (maxX - minX) * s) / 2,
                         y0 + (y - minY) * s + (h - (maxY - minY) * s) / 2];
  ctx.beginPath();
  pts.forEach((p, i) => { const [x, y] = map(p.x, p.y); i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); });
  ctx.closePath(); ctx.lineWidth = 13; ctx.strokeStyle = "rgba(255,255,255,.9)";
  ctx.lineJoin = "round"; ctx.stroke();
  ctx.lineWidth = 8; ctx.strokeStyle = race.track.def.theme.road; ctx.stroke();
  const [gx, gy] = map(race.track.gateA.x, race.track.gateA.y);
  ctx.fillStyle = gateOpen(race) ? "#00e5ff" : "#78909c";
  ctx.beginPath(); ctx.arc(gx, gy, 8, 0, 6.29); ctx.fill();
  for (const k of race.karts) {
    const [x, y] = map(k.x, k.y);
    ctx.fillStyle = k.color; ctx.strokeStyle = k.isPlayer ? "#fff" : "rgba(0,0,0,.5)";
    ctx.lineWidth = k.isPlayer ? 3.5 : 1.5;
    ctx.beginPath(); ctx.arc(x, y, k.isPlayer ? 9 : 6.5, 0, 6.29); ctx.fill(); ctx.stroke();
  }
}

export function drawCountdown(ctx, race) {
  const n = Math.ceil(race.countdown);
  panel(ctx, 566, 148, 148, 118, "rgba(4,32,48,.88)");
  text(ctx, race.countdown > 0.15 ? String(n) : "GO!", 640, 238, 96,
    race.countdown > 0.15 ? "#ff4d6d" : "#2ee6a8", "center");
  text(ctx, "W accelerate · A/D steer · SHIFT drift · E item · click also works",
    640, 668, 27, "#ffffff", "center");
}

export function drawMenu(ctx, game, time) {
  const grad = ctx.createLinearGradient(0, 0, 0, 720);
  grad.addColorStop(0, "#0b3d66"); grad.addColorStop(0.55, "#0b6e8c"); grad.addColorStop(1, "#ff9e57");
  ctx.fillStyle = grad; ctx.fillRect(0, 0, 1280, 720);
  ctx.fillStyle = "#ffd54f"; ctx.beginPath(); ctx.arc(1080, 130, 74, 0, 6.29); ctx.fill();
  ctx.fillStyle = "rgba(255,255,255,.18)";
  for (let i = 0; i < 26; i++) {
    const y = 470 + (i * 37) % 230, x = (i * 173 + time * 26) % 1400 - 60;
    ctx.beginPath(); ctx.ellipse(x, y, 66, 9, 0, 0, 6.29); ctx.fill();
  }
  text(ctx, "🏁 TIDEWHEEL GP 🏁", 640, 132, 96, "#ffcf3f", "center");
  text(ctx, "Drift inside a rival's wake to steal their boost. Time the tide gate",
    640, 190, 31, "#ffffff", "center");
  text(ctx, "that floods open a shortcut — or get left on the long way round.",
    640, 230, 31, "#ffffff", "center");
  game.tracks.forEach((t, i) => {
    const x = 86 + i * 386, y = 286, sel = game.trackIndex === i;
    panel(ctx, x, y, 356, 252, sel ? "rgba(255,207,63,.94)" : "rgba(4,32,48,.86)");
    // mini circuit outline
    const pts = t.samples; let minX = 1e9, maxX = -1e9, minY = 1e9, maxY = -1e9;
    for (const p of pts) { minX = Math.min(minX, p.x); maxX = Math.max(maxX, p.x);
      minY = Math.min(minY, p.y); maxY = Math.max(maxY, p.y); }
    const s = Math.min(300 / (maxX - minX), 128 / (maxY - minY));
    ctx.beginPath();
    pts.forEach((p, j) => { const px = x + 178 + (p.x - (minX + maxX) / 2) * s;
      const py = y + 78 + (p.y - (minY + maxY) / 2) * s; j ? ctx.lineTo(px, py) : ctx.moveTo(px, py); });
    ctx.closePath(); ctx.lineWidth = 15; ctx.strokeStyle = "#ffffff"; ctx.lineJoin = "round"; ctx.stroke();
    ctx.lineWidth = 9; ctx.strokeStyle = t.def.theme.road; ctx.stroke();
    text(ctx, `${i + 1}. ${t.def.name}`, x + 178, y + 182, t.def.name.length > 20 ? 23 : 27, sel ? "#4a2c00" : "#ffffff", "center");
    text(ctx, t.def.sub, x + 178, y + 214, 20, sel ? "#6d4c00" : "#7df9ff", "center");
    text(ctx, sel ? "▶ SELECTED" : "click / press " + (i + 1), x + 178, y + 242, 19,
      sel ? "#b34a00" : "rgba(255,255,255,.75)", "center");
  });
  const pulse = 1 + Math.sin(time * 5) * 0.03;
  ctx.save(); ctx.translate(640, 612); ctx.scale(pulse, pulse);
  panel(ctx, -300, -42, 600, 84, "#ff4d6d");
  text(ctx, "▶  START RACE  (ENTER)", 0, 14, 42, "#ffffff", "center");
  ctx.restore();
  text(ctx, "3 tracks · 8 karts · 6 items · 24 item boxes + 36 coins per track · wake-stealing + tide gates",
    640, 692, 23, "#ffffff", "center");
}

export function drawResults(ctx, race, cupPoints) {
  ctx.fillStyle = "rgba(3,24,40,.55)"; ctx.fillRect(0, 0, 1280, 720);
  panel(ctx, 330, 66, 620, 588);
  const p = race.karts[0];
  text(ctx, p.position === 1 ? "🏆 YOU WIN!" : `FINISHED ${p.position}${["st","nd","rd"][p.position - 1] || "th"}`,
    640, 142, 62, p.position === 1 ? "#ffcf3f" : "#ffffff", "center");
  text(ctx, `${race.track.def.name} · your time ${fmtTime(p.finishTime || race.time)} · ¢ ${p.coins} coins`,
    640, 188, 25, "#7df9ff", "center");
  [...race.karts].sort((a, b) => a.position - b.position).forEach((k, i) => {
    const y = 244 + i * 46;
    if (k.isPlayer) { ctx.fillStyle = "rgba(255,207,63,.28)";
      ctx.beginPath(); ctx.roundRect(372, y - 32, 536, 42, 10); ctx.fill(); }
    ctx.fillStyle = k.color; ctx.beginPath(); ctx.roundRect(392, y - 26, 26, 26, 7); ctx.fill();
    text(ctx, `${k.position}. ${k.name} (${k.driver})`, 432, y, 28, k.isPlayer ? "#ffcf3f" : "#ffffff");
    text(ctx, `+${POINTS[i]} pts`, 892, y, 26, "#2ee6a8", "right");
  });
  text(ctx, "ENTER next track · M menu · R race again", 640, 626, 27, "#ffffff", "center");
}

export function drawHelp(ctx) {
  panel(ctx, 356, 150, 568, 420);
  text(ctx, "HOW TO RACE", 640, 216, 44, "#ffcf3f", "center");
  CONTROLS.forEach(([key, what], i) => {
    text(ctx, key, 420, 272 + i * 40, 25, "#7df9ff");
    text(ctx, what, 700, 272 + i * 40, 25, "#ffffff");
  });
  text(ctx, "Steal wakes. Time the gate. Cross first.", 640, 552, 26, "#ffcf3f", "center");
}
