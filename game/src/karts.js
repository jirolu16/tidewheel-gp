// Kart factory + rival AI. Rivals aim at a point ahead on the centreline,
// brake for curvature they can see coming, drift the long bends, grab item
// rows off their line, and spend items when a target is actually in range.
import { RACERS } from "./config.js";

export function makeKarts(track) {
  return RACERS.map((r, i) => {
    const row = Math.floor(i / 2), col = i % 2;
    const start = track.at(0.995 - row * 84 / track.length, col ? 36 : -36);
    return {
      ...r, id: i, isPlayer: i === 0,
      x: start.x, y: start.y, angle: start.angle, vx: 0, vy: 0,
      speed: 0, steerVis: 0, drift: 0, driftDir: 0, driftCharge: 0,
      boost: 0, spin: 0, shield: 0, star: 0, magnet: 0, wake: 0,
      item: null, itemRoll: 0, coins: 0, lap: 1, progress: -row * 60,
      lastS: start.index >= 0 ? track.samples[start.index].s : 0,
      sIndex: start.index, lateral: col ? 34 : -34, position: i + 1,
      finished: false, finishTime: 0, offTrack: false, aiOffset: (i - 3.5) * 11,
      aiPhase: i * 1.7, aiItemTimer: 2 + i, wheelSpin: 0, smoke: 0,
    };
  });
}

const wrapAngle = (a) => Math.atan2(Math.sin(a), Math.cos(a));

export function aiDrive(kart, track, race, dt) {
  const look = 90 + Math.abs(kart.speed) * 0.55;
  const frac = kart.lastS / track.length; // nearest centreline point, never progress
  const ahead = track.at(frac + look / track.length,
    kart.aiOffset + Math.sin(race.time * 0.35 + kart.aiPhase) * 26);
  const want = Math.atan2(ahead.y - kart.y, ahead.x - kart.x);
  const diff = wrapAngle(want - kart.angle);
  if (Math.abs(diff) > 1.9) { // spun around: stop, turn back, then go
    return { steer: Math.sign(diff), throttle: 0, brake: kart.speed > 60,
      drift: false, useItem: false };
  }
  // Curvature ahead: how much the centreline bends in the next stretch.
  const far = track.at(frac + 340 / track.length);
  const bend = Math.abs(wrapAngle(far.angle - ahead.angle));
  const rubber = race.karts[0].progress - kart.progress;
  const pace = kart.skill + Math.max(-0.035, Math.min(0.045, rubber / 9000));
  const targetSpeed = 430 * pace * (bend > 0.85 ? 0.62 : bend > 0.5 ? 0.78 : 1);
  return {
    steer: Math.max(-1, Math.min(1, diff * 2.6)),
    throttle: kart.speed < targetSpeed ? 1 : 0,
    brake: kart.speed > targetSpeed + 70,
    drift: Math.abs(diff) > 0.42 && kart.speed > 250,
    useItem: kart.item && (kart.aiItemTimer -= dt) <= 0,
  };
}

export function rankKarts(karts) {
  const order = [...karts].sort((a, b) =>
    (b.finished - a.finished) || (a.finished && b.finished
      ? a.finishTime - b.finishTime : b.progress - a.progress));
  order.forEach((k, i) => { k.position = i + 1; });
  return order;
}
