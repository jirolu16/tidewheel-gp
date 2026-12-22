// World rendering: a rotating chase camera keeps the player's kart upright
// and the road ahead readable. Everything is drawn with canvas paths -
// island, lagoon, kerbs, tide gate, item rows, karts with drivers - so the
// screenshots are the game itself, saturated and readable at thumbnail size.
export function seededRng(seed) {
  let a = seed >>> 0;
  return () => { a |= 0; a = a + 0x6D2B79F5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}

export function makeScenery(track, seed) {
  const rng = seededRng(seed), items = [];
  for (let i = 0; i < 340; i++) {
    const p = track.at(rng(), (rng() < 0.5 ? -1 : 1) * (130 + rng() * 420));
    items.push({ x: p.x, y: p.y, kind: rng(), s: 0.7 + rng() * 1.1, rot: rng() * 6.28 });
  }
  const buoys = [];
  for (let i = 0; i < 46; i++) {
    const p = track.at(i / 46, (i % 2 ? 1 : -1) * (240 + (i * 37) % 160));
    buoys.push({ x: p.x, y: p.y, c: ["#ff4d6d", "#ffcf3f", "#2ee6a8", "#4da3ff"][i % 4] });
  }
  return { items, buoys };
}

function ribbon(ctx, track, width, color) {
  const s = track.samples;
  ctx.beginPath();
  s.forEach((p, i) => i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y));
  ctx.closePath();
  ctx.lineWidth = width; ctx.strokeStyle = color;
  ctx.lineJoin = "round"; ctx.lineCap = "round"; ctx.stroke();
}

function kerbs(ctx, track) {
  const s = track.samples, half = track.width / 2;
  for (let i = 0; i < s.length; i += 3) {
    const a = s[i], b = s[(i + 3) % s.length];
    ctx.fillStyle = (i / 3) % 2 ? track.def.theme.kerbA : track.def.theme.kerbB;
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(a.x + a.nx * half * side, a.y + a.ny * half * side);
      ctx.lineTo(b.x + b.nx * half * side, b.y + b.ny * half * side);
      ctx.lineTo(b.x + b.nx * (half + 17) * side, b.y + b.ny * (half + 17) * side);
      ctx.lineTo(a.x + a.nx * (half + 17) * side, a.y + a.ny * (half + 17) * side);
      ctx.closePath(); ctx.fill();
    }
  }
}

function drawScenery(ctx, scenery, theme, time) {
  for (const b of scenery.buoys) {
    ctx.fillStyle = b.c;
    ctx.beginPath(); ctx.arc(b.x, b.y + Math.sin(time * 2 + b.x) * 3, 13, 0, 6.29); ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,.85)";
    ctx.beginPath(); ctx.arc(b.x - 4, b.y - 5, 5, 0, 6.29); ctx.fill();
  }
  for (const it of scenery.items) {
    ctx.save(); ctx.translate(it.x, it.y); ctx.rotate(it.rot); ctx.scale(it.s, it.s);
    if (it.kind < 0.42) { // palm
      ctx.strokeStyle = "#7a4a21"; ctx.lineWidth = 7;
      ctx.beginPath(); ctx.moveTo(0, 14); ctx.quadraticCurveTo(6, -8, 12, -24); ctx.stroke();
      ctx.strokeStyle = "#1e9e57"; ctx.lineWidth = 6; ctx.lineCap = "round";
      for (let k = 0; k < 6; k++) {
        const a = k / 6 * 6.28 + Math.sin(time + it.x) * 0.05;
        ctx.beginPath(); ctx.moveTo(12, -24);
        ctx.quadraticCurveTo(12 + Math.cos(a) * 26, -24 + Math.sin(a) * 16 - 8,
          12 + Math.cos(a) * 44, -24 + Math.sin(a) * 26 + 8); ctx.stroke();
      }
      ctx.fillStyle = "#5d3a1a";
      ctx.beginPath(); ctx.arc(8, -20, 5, 0, 6.29); ctx.arc(17, -19, 5, 0, 6.29); ctx.fill();
    } else if (it.kind < 0.62) { // market stall / lantern post
      ctx.fillStyle = ["#ff4d6d", "#ffb300", "#4da3ff", "#2ee6a8"][Math.floor(it.kind * 40) % 4];
      ctx.fillRect(-19, -13, 38, 26);
      ctx.fillStyle = "rgba(255,255,255,.9)";
      for (let k = -2; k < 3; k++) ctx.fillRect(k * 10 - 3, -16, 6, 32);
      ctx.fillStyle = "#6d4c41"; ctx.fillRect(-18, 14, 36, 10);
      ctx.fillStyle = "#ffee58"; ctx.beginPath(); ctx.arc(0, -26, 8, 0, 6.29); ctx.fill();
    } else if (it.kind < 0.82) { // rock
      ctx.fillStyle = "#78909c";
      ctx.beginPath(); ctx.moveTo(-22, 12); ctx.lineTo(-10, -16); ctx.lineTo(12, -22);
      ctx.lineTo(24, 8); ctx.lineTo(8, 16); ctx.closePath(); ctx.fill();
      ctx.fillStyle = "rgba(255,255,255,.35)";
      ctx.beginPath(); ctx.moveTo(-10, -16); ctx.lineTo(12, -22); ctx.lineTo(6, -4); ctx.lineTo(-6, -2); ctx.closePath(); ctx.fill();
    } else { // flower bed
      for (let k = 0; k < 7; k++) {
        ctx.fillStyle = ["#ff4d6d", "#ffcf3f", "#b388ff", "#ffffff"][k % 4];
        ctx.beginPath(); ctx.arc(Math.cos(k * 2.4) * 17, Math.sin(k * 2.4) * 12, 6, 0, 6.29); ctx.fill();
      }
    }
    ctx.restore();
  }
}

export function gateOpen(race) { return (race.time % 18) < 9; }

function drawGate(ctx, track, race, labelAngle = 0) {
  const { gateA: a, gateB: b } = track, open = gateOpen(race);
  ctx.save();
  ctx.setLineDash([26, 18]); ctx.lineWidth = 54; ctx.lineCap = "round";
  ctx.strokeStyle = open ? "rgba(64,224,255,.55)" : "rgba(120,130,150,.35)";
  ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
  ctx.setLineDash([]);
  for (const p of [a, b]) {
    ctx.fillStyle = open ? "#00e5ff" : "#90a4ae";
    ctx.beginPath(); ctx.arc(p.x, p.y, 24, 0, 6.29); ctx.fill();
    ctx.fillStyle = "#08304a"; ctx.font = "900 26px system-ui"; ctx.textAlign = "center";
    ctx.fillText(open ? "≋" : "✕", p.x, p.y + 9);
  }
  const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
  ctx.translate(mx, my); ctx.rotate(labelAngle); ctx.translate(-mx, -my);
  ctx.fillStyle = open ? "#00e5ff" : "#546e7a";
  ctx.beginPath(); ctx.roundRect(mx - 105, my - 24, 210, 48, 14); ctx.fill();
  ctx.fillStyle = "#06283d"; ctx.font = "900 25px system-ui"; ctx.textAlign = "center";
  ctx.fillText(`${track.def.gate.label} ${open ? "OPEN!" : "FLOODED"}`, mx, my + 9);
  ctx.restore();
}

function drawPickups(ctx, track, time) {
  for (const pad of track.pads) {
    ctx.save(); ctx.translate(pad.x, pad.y); ctx.rotate(pad.angle);
    ctx.fillStyle = "#ff9100"; ctx.strokeStyle = "#fff3e0"; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.roundRect(-34, -30, 68, 60, 10); ctx.fill(); ctx.stroke();
    ctx.fillStyle = "#ffffff";
    for (const off of [-16, 4]) {
      ctx.beginPath(); ctx.moveTo(off, -18); ctx.lineTo(off + 18, 0); ctx.lineTo(off, 18);
      ctx.lineTo(off + 8, 0); ctx.closePath(); ctx.fill();
    }
    ctx.restore();
  }
  for (const coin of track.coins) {
    if (coin.taken > 0) continue;
    const bob = Math.sin(time * 4 + coin.x * 0.05) * 3;
    ctx.fillStyle = "#ffd54f"; ctx.strokeStyle = "#b97e00"; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(coin.x, coin.y + bob, 13, 0, 6.29); ctx.fill(); ctx.stroke();
    ctx.fillStyle = "#b97e00"; ctx.font = "900 15px system-ui"; ctx.textAlign = "center";
    ctx.fillText("¢", coin.x, coin.y + bob + 5);
  }
  for (const row of track.itemRows) for (const box of row) {
    if (box.taken > 0) continue;
    const bob = Math.sin(time * 3.4 + box.x * 0.04) * 5, spin = Math.sin(time * 2.6 + box.y * 0.03);
    ctx.save(); ctx.translate(box.x, box.y + bob); ctx.scale(1, 0.92);
    ctx.shadowColor = "rgba(0,229,255,.9)"; ctx.shadowBlur = 22;
    const grad = ctx.createLinearGradient(-24, -24, 24, 24);
    grad.addColorStop(0, "#7df9ff"); grad.addColorStop(0.5, "#2979ff"); grad.addColorStop(1, "#d500f9");
    ctx.fillStyle = grad; ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.roundRect(-25 * Math.abs(spin) - 6, -25, 50 * Math.abs(spin) + 12, 50, 10);
    ctx.fill(); ctx.stroke();
    ctx.shadowBlur = 0; ctx.fillStyle = "#ffffff";
    ctx.font = "900 34px system-ui"; ctx.textAlign = "center";
    ctx.fillText("?", 0, 12);
    ctx.restore();
  }
}

export function drawKart(ctx, kart, time, label, labelAngle = 0) {
  ctx.save(); ctx.translate(kart.x, kart.y); ctx.rotate(kart.angle);
  const scale = kart.isPlayer ? 1.18 : 1.02; ctx.scale(scale, scale);
  // wake ribbon behind the kart - the thing rivals steal
  if (kart.speed > 200) {
    ctx.fillStyle = `rgba(125,249,255,${0.10 + Math.min(0.2, kart.speed / 3000)})`;
    ctx.beginPath(); ctx.moveTo(-26, -13); ctx.lineTo(-150, -30); ctx.lineTo(-150, 30);
    ctx.lineTo(-26, 13); ctx.closePath(); ctx.fill();
  }
  ctx.fillStyle = "rgba(0,0,0,.30)";
  ctx.beginPath(); ctx.ellipse(3, 7, 34, 24, 0, 0, 6.29); ctx.fill();
  if (kart.boost > 0) for (const side of [-11, 11]) {
    const len = 44 + Math.sin(time * 40 + side) * 14;
    const grad = ctx.createLinearGradient(-28, 0, -28 - len, 0);
    grad.addColorStop(0, "#ffffff"); grad.addColorStop(0.35, "#40c4ff"); grad.addColorStop(1, "rgba(255,110,0,0)");
    ctx.fillStyle = grad;
    ctx.beginPath(); ctx.moveTo(-28, side - 7); ctx.lineTo(-28 - len, side); ctx.lineTo(-28, side + 7);
    ctx.closePath(); ctx.fill();
  }
  // wheels
  for (const [wx, wy, front] of [[19, -21, 1], [19, 21, 1], [-19, -22, 0], [-19, 22, 0]]) {
    ctx.save(); ctx.translate(wx, wy); if (front) ctx.rotate(kart.steerVis * 0.42);
    ctx.fillStyle = "#212121"; ctx.beginPath(); ctx.roundRect(-11, -7, 22, 14, 6); ctx.fill();
    ctx.fillStyle = "#eceff1"; ctx.beginPath(); ctx.arc(0, 0, 4.5, 0, 6.29); ctx.fill();
    ctx.restore();
  }
  // body
  const grad = ctx.createLinearGradient(0, -24, 0, 24);
  grad.addColorStop(0, kart.color); grad.addColorStop(1, kart.dark);
  ctx.fillStyle = grad; ctx.strokeStyle = "rgba(0,0,0,.45)"; ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(36, 0); ctx.quadraticCurveTo(34, -19, 12, -21); ctx.lineTo(-16, -20);
  ctx.quadraticCurveTo(-32, -18, -32, 0); ctx.quadraticCurveTo(-32, 18, -16, 20);
  ctx.lineTo(12, 21); ctx.quadraticCurveTo(34, 19, 36, 0); ctx.closePath();
  ctx.fill(); ctx.stroke();
  ctx.fillStyle = "rgba(255,255,255,.92)";
  ctx.beginPath(); ctx.roundRect(8, -7, 24, 14, 7); ctx.fill(); // nose stripe
  ctx.fillStyle = kart.dark;
  ctx.beginPath(); ctx.roundRect(-34, -24, 10, 48, 4); ctx.fill(); // spoiler
  ctx.fillStyle = "#263238";
  ctx.beginPath(); ctx.roundRect(-18, -14, 26, 28, 9); ctx.fill(); // seat
  // driver: helmet, visor, scarf
  ctx.strokeStyle = kart.color; ctx.lineWidth = 7; ctx.lineCap = "round";
  ctx.beginPath(); ctx.moveTo(-8, 0);
  ctx.quadraticCurveTo(-26, Math.sin(time * 9 + kart.id) * 8, -42, Math.sin(time * 9 + kart.id + 1) * 12);
  ctx.stroke();
  ctx.fillStyle = kart.skin; ctx.beginPath(); ctx.arc(-4, 0, 13, 0, 6.29); ctx.fill();
  ctx.fillStyle = kart.color;
  ctx.beginPath(); ctx.arc(-4, 0, 14, Math.PI * 0.55, Math.PI * 1.45); ctx.fill();
  ctx.beginPath(); ctx.arc(-4, 0, 14, -0.5, 0.5); ctx.fill();
  ctx.fillStyle = "#10222e";
  ctx.beginPath(); ctx.roundRect(2, -9, 10, 18, 5); ctx.fill(); // visor
  ctx.fillStyle = "rgba(255,255,255,.75)";
  ctx.beginPath(); ctx.roundRect(8, -7, 3, 7, 2); ctx.fill();
  if (kart.shield > 0 || kart.star > 0) {
    ctx.strokeStyle = kart.star > 0 ? "#ffee58" : "rgba(125,249,255,.95)";
    ctx.lineWidth = 4; ctx.setLineDash([12, 8]); ctx.lineDashOffset = -time * 60;
    ctx.beginPath(); ctx.arc(0, 0, 46, 0, 6.29); ctx.stroke(); ctx.setLineDash([]);
  }
  ctx.restore();
  if (label) {
    ctx.save(); ctx.translate(kart.x, kart.y); ctx.rotate(labelAngle);
    ctx.font = "900 19px system-ui"; ctx.textAlign = "center";
    ctx.lineWidth = 5; ctx.strokeStyle = "rgba(4,32,48,.85)";
    const text = `${kart.position} ${kart.name}`;
    ctx.strokeText(text, 0, -52); ctx.fillStyle = "#ffffff"; ctx.fillText(text, 0, -52);
    ctx.restore();
  }
}

export function drawWorld(ctx, race, camera) {
  const { track } = race, theme = track.def.theme, time = race.time;
  const grad = ctx.createLinearGradient(0, 0, 0, 720);
  grad.addColorStop(0, theme.water); grad.addColorStop(1, theme.water2);
  ctx.fillStyle = grad; ctx.fillRect(0, 0, 1280, 720);
  ctx.save();
  ctx.translate(640, 430); ctx.scale(camera.zoom, camera.zoom);
  ctx.rotate(-camera.angle - Math.PI / 2);
  ctx.translate(-camera.x, -camera.y);
  // lagoon sparkle
  ctx.strokeStyle = "rgba(255,255,255,.16)"; ctx.lineWidth = 4; ctx.lineCap = "round";
  for (let i = 0; i < 60; i++) {
    const p = track.at(i / 60, (i % 2 ? 1 : -1) * (330 + (i * 53) % 300));
    const wob = Math.sin(time * 2 + i) * 8;
    ctx.beginPath(); ctx.moveTo(p.x - 34, p.y + wob); ctx.quadraticCurveTo(p.x, p.y - 10 + wob, p.x + 34, p.y + wob); ctx.stroke();
  }
  ribbon(ctx, track, track.width + 250, theme.sand);
  ribbon(ctx, track, track.width + 168, theme.grass);
  drawScenery(ctx, race.scenery, theme, time);
  ribbon(ctx, track, track.width + 34, "rgba(0,0,0,.18)");
  kerbs(ctx, track);
  ribbon(ctx, track, track.width, theme.road);
  // centre dashes + racing-line glow
  ctx.setLineDash([34, 42]); ctx.lineDashOffset = -time * 30;
  ribbon(ctx, track, 7, "rgba(255,255,255,.55)");
  ctx.setLineDash([]);
  // start / finish checker
  const start = track.at(0);
  ctx.save(); ctx.translate(start.x, start.y); ctx.rotate(start.angle);
  for (let r = 0; r < 3; r++) for (let c = 0; c < 10; c++) {
    ctx.fillStyle = (r + c) % 2 ? "#111" : "#fff";
    ctx.fillRect(-18 + r * 13, -track.width / 2 + c * (track.width / 10), 13, track.width / 10);
  }
  ctx.restore();
  drawGate(ctx, track, race, camera.angle + Math.PI / 2);
  drawPickups(ctx, track, time);
  for (const an of race.projectiles.anchors) {
    ctx.save(); ctx.translate(an.x, an.y);
    ctx.fillStyle = "#546e7a"; ctx.strokeStyle = "#eceff1"; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(0, 0, 21, 0, 6.29); ctx.fill(); ctx.stroke();
    ctx.font = "24px system-ui"; ctx.textAlign = "center"; ctx.fillText("⚓", 0, 8);
    ctx.restore();
  }
  for (const sh of race.projectiles.shells) {
    ctx.save(); ctx.translate(sh.x, sh.y); ctx.rotate(sh.angle);
    ctx.shadowColor = "#ffd54f"; ctx.shadowBlur = 18;
    ctx.fillStyle = "#ffd54f"; ctx.beginPath(); ctx.arc(0, 0, 17, 0, 6.29); ctx.fill();
    ctx.shadowBlur = 0; ctx.font = "22px system-ui"; ctx.textAlign = "center";
    ctx.fillText("🐚", 0, 8); ctx.restore();
  }
  for (const p of race.particles) {
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, 6.29); ctx.fill();
  }
  ctx.globalAlpha = 1;
  const sorted = [...race.karts].sort((a, b) => a.isPlayer - b.isPlayer);
  for (const k of sorted) drawKart(ctx, k, time, !k.isPlayer, camera.angle + Math.PI / 2);
  ctx.restore();
  // vignette
  const v = ctx.createRadialGradient(640, 360, 380, 640, 360, 820);
  v.addColorStop(0, "rgba(0,0,0,0)"); v.addColorStop(1, "rgba(2,20,36,.42)");
  ctx.fillStyle = v; ctx.fillRect(0, 0, 1280, 720);
}
