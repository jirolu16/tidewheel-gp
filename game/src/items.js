// Item boxes, boost pads, coins, and the six usable items. Gust shells home
// on the kart ahead; anchors wait on the racing line; a bubble eats one hit.
import { rollItem } from "./config.js";

export function makeProjectiles() { return { shells: [], anchors: [] }; }

export function useItem(kart, race) {
  if (!kart.item || kart.spin > 0) return false;
  const id = kart.item; kart.item = null;
  if (id === "chili") kart.boost = Math.max(kart.boost, 1.5);
  else if (id === "bubble") kart.shield = 9;
  else if (id === "star") { kart.star = 4.5; kart.boost = Math.max(kart.boost, 4.5); }
  else if (id === "magnet") kart.magnet = 3.2;
  else if (id === "anchor") {
    race.projectiles.anchors.push({
      x: kart.x - Math.cos(kart.angle) * 44, y: kart.y - Math.sin(kart.angle) * 44,
      owner: kart.id, life: 22, born: race.time,
    });
  } else if (id === "gust") {
    race.projectiles.shells.push({
      x: kart.x + Math.cos(kart.angle) * 42, y: kart.y + Math.sin(kart.angle) * 42,
      angle: kart.angle, speed: 640, owner: kart.id, life: 7,
    });
  }
  race.events.push({ type: "item", kart, id });
  return true;
}

function hurt(kart, race) {
  if (kart.star > 0 || kart.spin > 0) return;
  if (kart.shield > 0) { kart.shield = 0; race.events.push({ type: "blocked", kart }); return; }
  kart.spin = 1.25; kart.boost = 0; kart.drift = 0; kart.driftCharge = 0;
  race.events.push({ type: "hit", kart });
}

export function stepItems(race, dt, rng) {
  const { track, karts } = race;
  for (const row of track.itemRows) for (const box of row) {
    box.taken = Math.max(0, box.taken - dt);
    if (box.taken > 0) continue;
    for (const k of karts) {
      if (k.item || k.itemRoll > 0) continue;
      if ((k.x - box.x) ** 2 + (k.y - box.y) ** 2 < 42 * 42) {
        box.taken = 6; k.itemRoll = 0.85; k.pendingItem = rollItem(k.position, rng);
        if (k.isPlayer) race.events.push({ type: "pickup", kart: k });
        break;
      }
    }
  }
  for (const k of karts) {
    if (k.itemRoll > 0) { k.itemRoll -= dt; if (k.itemRoll <= 0) k.item = k.pendingItem; }
    if (k.magnet > 0) { // tide magnet drags you toward the leader's line
      const leader = karts.reduce((a, b) => (b.progress > a.progress ? b : a));
      if (leader !== k) { k.boost = Math.max(k.boost, 0.4); k.vx += Math.cos(k.angle) * 260 * dt; k.vy += Math.sin(k.angle) * 260 * dt; }
    }
    for (const pad of track.pads)
      if ((k.x - pad.x) ** 2 + (k.y - pad.y) ** 2 < 40 * 40) k.boost = Math.max(k.boost, 0.85);
    for (const coin of track.coins) {
      coin.taken = Math.max(0, coin.taken - dt);
      if (!coin.taken && (k.x - coin.x) ** 2 + (k.y - coin.y) ** 2 < 34 * 34) {
        coin.taken = 14; k.coins++;
        if (k.isPlayer) race.events.push({ type: "coin", kart: k });
        if (k.coins % 10 === 0) k.boost = Math.max(k.boost, 0.9);
      }
    }
  }
  const P = race.projectiles;
  for (const sh of P.shells) {
    sh.life -= dt;
    const targets = karts.filter((k) => k.id !== sh.owner && k.progress > karts[sh.owner].progress - 60);
    const target = targets.sort((a, b) => a.progress - b.progress)[0];
    if (target) {
      const want = Math.atan2(target.y - sh.y, target.x - sh.x);
      let diff = Math.atan2(Math.sin(want - sh.angle), Math.cos(want - sh.angle));
      sh.angle += Math.max(-2.6 * dt, Math.min(2.6 * dt, diff));
    }
    sh.x += Math.cos(sh.angle) * sh.speed * dt;
    sh.y += Math.sin(sh.angle) * sh.speed * dt;
    for (const k of karts) {
      if (k.id === sh.owner) continue;
      if ((k.x - sh.x) ** 2 + (k.y - sh.y) ** 2 < 40 * 40) { hurt(k, race); sh.life = 0; }
    }
  }
  P.shells = P.shells.filter((s) => s.life > 0);
  for (const an of P.anchors) {
    an.life -= dt;
    if (race.time - an.born < 0.8) continue;
    for (const k of karts) {
      if ((k.x - an.x) ** 2 + (k.y - an.y) ** 2 < 38 * 38) { hurt(k, race); an.life = 0; }
    }
  }
  P.anchors = P.anchors.filter((a) => a.life > 0);
}
