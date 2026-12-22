// TIDEWHEEL GP - race state machine: menu, starting grid countdown, racing,
// results, and a 3-track cup. Also hosts the deterministic ?shot= scenes the
// screenshots are taken from (real game states, posed mid-action).
import { TRACKS, buildTrack } from "./tracks.js";
import { makeKarts, aiDrive, rankKarts } from "./karts.js";
import { stepKart, collideKarts } from "./physics.js";
import { makeProjectiles, useItem, stepItems } from "./items.js";
import { drawWorld, makeScenery, seededRng } from "./render.js";
import { drawHud, drawCountdown, drawMenu, drawResults, drawHelp } from "./hud.js";
import { createInput } from "./input.js";
import { createAudio } from "./audio.js";
import { LAPS } from "./config.js";

const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
const input = createInput(canvas);
const audio = createAudio();
const params = new URLSearchParams(location.search);
const rng = seededRng(Number(params.get("seed") || 7));

const game = {
  tracks: TRACKS.map(buildTrack), trackIndex: 0, screen: "menu",
  race: null, cupPoints: new Array(8).fill(0), help: false, paused: false,
  menuTime: 0, lastCount: 4,
};

function newRace(trackIndex) {
  const track = game.tracks[trackIndex];
  for (const row of track.itemRows) for (const b of row) b.taken = 0;
  for (const c of track.coins) c.taken = 0;
  const race = {
    track, karts: makeKarts(track), time: 0, countdown: 3.2,
    projectiles: makeProjectiles(), particles: [], events: [],
    scenery: makeScenery(track, 1000 + trackIndex * 77),
    banner: "", bannerUntil: 0, over: false, overTimer: 0,
    camera: { x: 0, y: 0, angle: 0, zoom: 1 },
  };
  const start = track.at(0.985);
  race.camera = { x: start.x, y: start.y, angle: start.angle, zoom: 0.92 };
  game.race = race; game.screen = "grid"; game.lastCount = 4;
  return race;
}

function spawnParticles(race, kart, kind) {
  for (let i = 0; i < (kind === "smoke" ? 2 : 10); i++) {
    race.particles.push({
      x: kart.x - Math.cos(kart.angle) * 26 + (rng() - 0.5) * 22,
      y: kart.y - Math.sin(kart.angle) * 26 + (rng() - 0.5) * 22,
      vx: -kart.vx * 0.25 + (rng() - 0.5) * 70, vy: -kart.vy * 0.25 + (rng() - 0.5) * 70,
      size: kind === "smoke" ? 9 + rng() * 10 : 3 + rng() * 5,
      color: kind === "smoke" ? "rgba(240,240,240,.75)"
        : kind === "spark" ? "#ff9100" : "#7df9ff",
      life: 0.55, maxLife: 0.55,
    });
  }
}

function handleEvents(race) {
  for (const e of race.events.splice(0)) {
    if (e.type === "lap" && e.kart.isPlayer) {
      race.banner = e.kart.lap >= LAPS ? "FINAL LAP!" : `LAP ${e.kart.lap}!`;
      race.bannerUntil = race.time + 2.2; audio.lap();
    }
    if (e.type === "wake" && e.kart.isPlayer) {
      race.banner = "WAKE STOLEN! 💨"; race.bannerUntil = race.time + 1.6; audio.boost();
    }
    if (e.type === "boost" && e.kart.isPlayer) audio.boost();
    if (e.type === "pickup") audio.pickup();
    if (e.type === "coin") audio.coin();
    if (e.type === "hit" && e.kart.isPlayer) audio.hit();
    if (e.type === "blocked" && e.kart.isPlayer) audio.shield();
    if (e.type === "item" && e.kart.isPlayer) audio.pickup();
    if (e.type === "finish" && e.kart.isPlayer) {
      race.banner = e.kart.position === 1 ? "🏆 YOU CROSS FIRST!" : "FINISH!";
      race.bannerUntil = race.time + 3; audio.fanfare();
    }
  }
}

function stepRace(race, dt) {
  race.time += dt;
  const player = race.karts[0];
  for (const kart of race.karts) {
    let drive;
    if (kart.finished) drive = aiDrive(kart, race.track, race, dt);
    else if (kart.isPlayer) {
      const s = input.poll();
      drive = { steer: s.steer, throttle: s.throttle, brake: s.brake, drift: s.drift };
      if (s.itemPressed) useItem(kart, race);
      if (s.resetPressed) resetKart(kart, race.track);
    } else {
      drive = aiDrive(kart, race.track, race, dt);
      if (drive.useItem) { useItem(kart, race); kart.aiItemTimer = 3 + rng() * 5; }
    }
    stepKart(kart, drive, race.track, race, dt);
    if (kart.drift && kart.speed > 240) spawnParticles(race, kart, kart.driftCharge > 0.55 ? "spark" : "smoke");
    if (kart.boost > 0 && rng() < 0.7) spawnParticles(race, kart, "boost");
  }
  collideKarts(race.karts, race, dt);
  stepItems(race, dt, rng);
  rankKarts(race.karts);
  for (const p of race.particles) {
    p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt; p.size += dt * 14;
  }
  race.particles = race.particles.filter((p) => p.life > 0);
  handleEvents(race);
  // chase camera, eased so corners swing instead of snapping
  const cam = race.camera;
  const lead = 130;
  const tx = player.x + Math.cos(player.angle) * lead;
  const ty = player.y + Math.sin(player.angle) * lead;
  const k = Math.min(1, dt * 5);
  cam.x += (tx - cam.x) * k; cam.y += (ty - cam.y) * k;
  let da = Math.atan2(Math.sin(player.angle - cam.angle), Math.cos(player.angle - cam.angle));
  cam.angle += da * Math.min(1, dt * 4.2);
  cam.zoom += ((player.boost > 0 ? 0.94 : 1.04) - cam.zoom) * Math.min(1, dt * 3);
  audio.setEngine(Math.min(1, Math.abs(player.speed) / 560), player.drift > 0);
  if (player.finished && !race.over) { race.over = true; race.overTimer = 2.4; }
  if (race.over && (race.overTimer -= dt) <= 0 && game.screen === "race") {
    game.screen = "results"; audio.silence();
    race.karts.forEach((kart) => { game.cupPoints[kart.id] += [15,12,10,8,6,4,2,1][kart.position - 1]; });
  }
}

function resetKart(kart, track) {
  const frac = ((kart.progress % track.length) + track.length) % track.length / track.length;
  const p = track.at(frac, 0);
  kart.x = p.x; kart.y = p.y; kart.angle = p.angle; kart.vx = 0; kart.vy = 0; kart.spin = 0;
}

// Posed real states for the entry screenshots (?shot=race|grid|menu|finish).
function poseShot(name) {
  if (name === "menu") { game.screen = "menu"; game.menuTime = 2; return; }
  const race = newRace(0);
  const place = (kart, frac, lateral, progress, speed) => {
    const p = race.track.at(frac, lateral);
    kart.x = p.x; kart.y = p.y; kart.angle = p.angle;
    kart.vx = Math.cos(p.angle) * speed; kart.vy = Math.sin(p.angle) * speed;
    kart.speed = speed; kart.progress = progress; kart.sIndex = p.index;
    kart.lastS = race.track.samples[p.index].s; kart.lateral = lateral;
  };
  const L = race.track.length;
  if (name === "grid") {
    race.countdown = 2.4; race.time = 0.8; game.screen = "grid";
    race.karts.forEach((k, i) => { k.position = i + 1; });
    const cam = race.track.at(0.982);
    race.camera = { x: cam.x, y: cam.y, angle: cam.angle, zoom: 0.84 };
  } else if (name === "finish") {
    game.screen = "results"; race.time = 118.4; race.countdown = 0;
    const order = [0, 1, 2, 3, 4, 5, 6, 7];
    order.forEach((id, i) => {
      const k = race.karts[id];
      place(k, 0.012 - i * 0.006, (i % 2 ? 36 : -36), LAPS * L - i * 130, 430 - i * 18);
      k.position = i + 1; k.lap = LAPS; k.finished = i === 0;
      k.finishTime = 118.4 + i * 1.7; k.coins = 23 - i;
      if (i === 0) { k.boost = 1.2; k.item = "chili"; }
    });
    const p = race.karts[0];
    race.camera = { x: p.x + Math.cos(p.angle) * 90, y: p.y + Math.sin(p.angle) * 90,
      angle: p.angle, zoom: 1.02 };
    race.banner = ""; race.bannerUntil = 0;
  } else { // race: mid-drift action frame, lap 2, fighting for 2nd
    game.screen = "race"; race.countdown = 0; race.time = 47.6;
    const spots = [
      [0, 0.222, -14, 3], [1, 0.252, 32, 1], [2, 0.240, -42, 2], [3, 0.208, 44, 4],
      [4, 0.196, -40, 5], [5, 0.186, 20, 6], [6, 0.176, -24, 7], [7, 0.166, 42, 8],
    ];
    for (const [id, frac, lat, pos] of spots) {
      const k = race.karts[id];
      place(k, frac, lat, L + frac * L, 468 - pos * 9);
      k.position = pos; k.lap = 2; k.coins = 14 - pos;
    }
    const p = race.karts[0];
    p.drift = 1; p.driftDir = 1; p.driftCharge = 1.15; p.wake = 0.82;
    p.boost = 0.9; p.item = "gust"; p.angle += 0.34; p.steerVis = 0.9;
    race.karts[2].shield = 5; race.karts[3].boost = 1;
    race.projectiles.anchors.push({ x: race.track.at(0.235, 24).x, y: race.track.at(0.235, 24).y,
      owner: 4, life: 20, born: 0 });
    for (let i = 0; i < 26; i++) spawnParticles(race, p, i % 3 ? "smoke" : "spark");
    race.camera = { x: p.x + Math.cos(p.angle) * 78, y: p.y + Math.sin(p.angle) * 78,
      angle: p.angle - 0.1, zoom: 1.12 };
    race.banner = "WAKE STOLEN! 💨"; race.bannerUntil = 999;
  }
  rankKarts(race.karts);
  if (name === "race") { // keep the posed fight order readable
    race.karts[0].position = 3; race.karts[1].position = 1; race.karts[2].position = 2;
  }
  if (name === "finish") race.karts.forEach((k, i) => { k.position = i + 1; });
}

const shot = params.get("shot");
if (shot) poseShot(shot);

let last = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  let dt = Math.min(0.05, (now - last) / 1000); last = now;
  if (shot) dt = 0; // screenshots hold the posed frame
  const s = input.poll();
  if (s.anyPressed) audio.unlock();
  if (game.screen === "menu") {
    game.menuTime += dt || 0.016;
    if (["Digit1", "Digit2", "Digit3"].includes(s.lastCode))
      game.trackIndex = Number(s.lastCode.slice(-1)) - 1;
    if (s.clickX !== undefined && s.clickY > 0.38 && s.clickY < 0.76)
      game.trackIndex = Math.min(2, Math.floor(s.clickX * 3));
    if (s.lastCode === "Enter" || (s.clickY > 0.78 && s.clickY < 0.93)) newRace(game.trackIndex);
    if (s.lastCode === "KeyH") game.help = !game.help;
    drawMenu(ctx, game, game.menuTime);
    if (game.help) drawHelp(ctx);
  } else if (game.screen === "grid") {
    const race = game.race;
    if (dt > 0) {
      race.countdown -= dt; race.time += dt;
      const n = Math.ceil(race.countdown);
      if (n !== game.lastCount && n >= 0) { game.lastCount = n; audio.count(n === 0); }
      if (race.countdown <= 0) { game.screen = "race"; race.time = 0;
        race.banner = "GO! GO! GO!"; race.bannerUntil = 1.4; }
    }
    drawWorld(ctx, race, race.camera);
    drawHud(ctx, race);
    drawCountdown(ctx, race);
  } else if (game.screen === "race") {
    if (s.pausePressed) game.paused = !game.paused;
    if (!game.paused && dt > 0) stepRace(game.race, dt);
    drawWorld(ctx, game.race, game.race.camera);
    drawHud(ctx, game.race);
    if (game.paused) drawHelp(ctx);
  } else if (game.screen === "results") {
    drawWorld(ctx, game.race, game.race.camera);
    drawHud(ctx, game.race);
    drawResults(ctx, game.race, game.cupPoints);
    if (s.lastCode === "Enter") {
      game.trackIndex = (game.trackIndex + 1) % 3; newRace(game.trackIndex);
    }
    if (s.lastCode === "KeyR") newRace(game.trackIndex);
    if (s.lastCode === "KeyM") game.screen = "menu";
  }
  input.consume();
}
requestAnimationFrame(frame);
