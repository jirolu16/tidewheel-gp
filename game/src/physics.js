// Arcade kart physics: velocity split into forward/lateral parts so drift
// is a real grip loss you can hold, charge, and release into a boost.
// Wake-stealing: sitting in a rival's wake fills your WAKE meter; a full
// meter (or a charged drift) pays out as boost flames.
import { nearestOnTrack } from "./tracks.js";
import { LAPS } from "./config.js";

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export function stepKart(kart, drive, track, race, dt) {
  const fx = Math.cos(kart.angle), fy = Math.sin(kart.angle);
  let fwd = kart.vx * fx + kart.vy * fy;
  let lat = kart.vx * -fy + kart.vy * fx;
  const boosting = kart.boost > 0 || kart.star > 0;
  const maxSpeed = (boosting ? 620 : 452) * (kart.offTrack ? 0.52 : 1);

  if (kart.spin > 0) {
    kart.spin -= dt;
    kart.angle += dt * 11 * (kart.spin > 0.4 ? 1 : 0.4);
    fwd *= Math.pow(0.12, dt); lat *= Math.pow(0.12, dt);
    drive = { steer: 0, throttle: 0, brake: false, drift: false };
  } else {
    const steerRate = 2.55 * clamp(Math.abs(fwd) / 220, 0.25, 1) * (fwd < 0 ? -1 : 1);
    const wantDrift = drive.drift && Math.abs(drive.steer) > 0.15 && fwd > 215;
    if (wantDrift && !kart.drift) { kart.drift = 1; kart.driftDir = Math.sign(drive.steer); }
    if (kart.drift && (!drive.drift || fwd < 150)) {
      if (kart.driftCharge > 0.55) { kart.boost = Math.max(kart.boost, 0.55 + kart.driftCharge * 0.5); race.events.push({ type: "boost", kart }); }
      kart.drift = 0; kart.driftCharge = 0;
    }
    if (kart.drift) {
      kart.driftCharge = Math.min(1.6, kart.driftCharge + dt * 0.85);
      kart.angle += (kart.driftDir * 1.55 + drive.steer * 0.85) * dt * clamp(fwd / 300, 0.4, 1.15);
      kart.smoke = 1;
    } else {
      kart.angle += drive.steer * steerRate * dt;
    }
    kart.steerVis += ((drive.steer || 0) - kart.steerVis) * Math.min(1, dt * 10);
    if (drive.throttle) fwd += (boosting ? 560 : 385) * dt;
    if (drive.brake) fwd -= (fwd > 30 ? 620 : 260) * dt;
    fwd -= fwd * (kart.offTrack ? 0.85 : 0.22) * dt;
    if (!drive.throttle && !boosting) fwd -= fwd * 0.55 * dt;
    fwd = clamp(fwd, -130, maxSpeed);
    const grip = kart.drift ? 1.7 : 8.5;
    lat *= Math.exp(-grip * dt);
  }
  kart.boost = Math.max(0, kart.boost - dt);
  kart.shield = Math.max(0, kart.shield - dt);
  kart.star = Math.max(0, kart.star - dt);
  kart.magnet = Math.max(0, kart.magnet - dt);
  kart.smoke = Math.max(0, kart.smoke - dt * 2);

  const nfx = Math.cos(kart.angle), nfy = Math.sin(kart.angle);
  kart.vx = nfx * fwd + -nfy * lat;
  kart.vy = nfy * fwd + nfx * lat;
  kart.x += kart.vx * dt;
  kart.y += kart.vy * dt;
  kart.speed = fwd;
  kart.wheelSpin += fwd * dt * 0.06;

  // Progress along the loop, unwrapped so laps and ranks are one number.
  const near = nearestOnTrack(track, kart.x, kart.y, kart.sIndex);
  let ds = near.s - kart.lastS;
  if (ds > track.length / 2) ds -= track.length;
  if (ds < -track.length / 2) ds += track.length;
  if (Math.abs(ds) < 90) kart.progress += ds;
  kart.lastS = near.s; kart.sIndex = near.index; kart.lateral = near.lateral;
  kart.offTrack = Math.abs(near.lateral) > track.width / 2 + 6;
  const lapNow = clamp(Math.floor(kart.progress / track.length) + 1, 1, LAPS);
  if (lapNow > kart.lap) { kart.lap = lapNow; if (kart.isPlayer) race.events.push({ type: "lap", kart }); }
  if (!kart.finished && kart.progress >= LAPS * track.length) {
    kart.finished = true; kart.finishTime = race.time;
    race.events.push({ type: "finish", kart });
  }
}

// Kart-vs-kart bumps and wake-stealing between every pair.
export function collideKarts(karts, race, dt) {
  for (let i = 0; i < karts.length; i++) for (let j = 0; j < karts.length; j++) {
    if (i === j) continue;
    const a = karts[i], b = karts[j];
    const dx = b.x - a.x, dy = b.y - a.y, d2 = dx * dx + dy * dy;
    if (d2 < 46 * 46 && d2 > 0.01) {
      const d = Math.sqrt(d2), push = (46 - d) / 2;
      a.x -= dx / d * push; a.y -= dy / d * push;
      b.x += dx / d * push; b.y += dy / d * push;
      if (a.star > 0 && b.spin <= 0 && b.shield <= 0) { b.spin = 1.1; race.events.push({ type: "hit", kart: b }); }
    }
    // Wake: b directly ahead of a, close, both moving fast.
    const fx = Math.cos(a.angle), fy = Math.sin(a.angle);
    const ahead = dx * fx + dy * fy, side = Math.abs(dx * -fy + dy * fx);
    if (ahead > 40 && ahead < 150 && side < 34 && a.speed > 240 && b.speed > 200) {
      a.wake = Math.min(1, a.wake + dt * (a.drift ? 0.85 : 0.5));
      if (a.wake >= 1) { a.wake = 0; a.boost = Math.max(a.boost, 1.15); race.events.push({ type: "wake", kart: a }); }
    }
  }
  for (const k of karts) k.wake = Math.max(0, k.wake - dt * 0.06);
}
