// TIDEWHEEL GP - shared race configuration: racers, items, cups.
// The novel hook: every kart leaves a wake. Drift inside a rival's wake to
// steal it as boost, and time the tide gates that flood open a shortcut.
export const VIEW = { w: 1280, h: 720 };
export const LAPS = 3;
export const RACERS = [
  { name: "YOU",    driver: "Pippa",  color: "#ffcf3f", dark: "#b97e00", skin: "#8a5a3b", skill: 1.00 },
  { name: "MARLO",  driver: "Marlo",  color: "#ff4d6d", dark: "#a4133c", skin: "#f2c49b", skill: 0.985 },
  { name: "ZINNIA", driver: "Zinnia", color: "#2ee6a8", dark: "#0b7a5c", skin: "#6b4226", skill: 0.975 },
  { name: "OTTO",   driver: "Otto",   color: "#4da3ff", dark: "#1555a8", skin: "#ffd9b3", skill: 0.965 },
  { name: "SABLE",  driver: "Sable",  color: "#b388ff", dark: "#5e35b1", skin: "#8a5a3b", skill: 0.955 },
  { name: "KEKO",   driver: "Keko",   color: "#ff8a3d", dark: "#b34a00", skin: "#5b3a29", skill: 0.945 },
  { name: "WREN",   driver: "Wren",   color: "#37e0e6", dark: "#0e7c86", skin: "#f2c49b", skill: 0.935 },
  { name: "BRUNO",  driver: "Bruno",  color: "#a6e22e", dark: "#558b00", skin: "#ffd9b3", skill: 0.925 },
];
export const ITEMS = [
  { id: "chili",  label: "CHILI BOOST", icon: "🌶", color: "#ff3b30", blurb: "Surge forward" },
  { id: "bubble", label: "BUBBLE SHIELD", icon: "🫧", color: "#4dd0e1", blurb: "Block one hit" },
  { id: "anchor", label: "ANCHOR DROP", icon: "⚓", color: "#90a4ae", blurb: "Trap behind you" },
  { id: "gust",   label: "GUST SHELL", icon: "🐚", color: "#ffd54f", blurb: "Spin the kart ahead" },
  { id: "magnet", label: "TIDE MAGNET", icon: "🧲", color: "#ba68c8", blurb: "Pull toward the leader" },
  { id: "star",   label: "LANTERN STAR", icon: "⭐", color: "#ffee58", blurb: "Briefly untouchable" },
];
export const itemById = (id) => ITEMS.find((i) => i.id === id);
// Comeback-weighted item table: leaders get defence, trailers get rockets.
export function rollItem(position, rng) {
  const r = rng();
  if (position <= 2) return r < 0.4 ? "bubble" : r < 0.7 ? "anchor" : "chili";
  if (position <= 5) return r < 0.3 ? "chili" : r < 0.55 ? "gust" : r < 0.8 ? "bubble" : "magnet";
  return r < 0.3 ? "star" : r < 0.6 ? "magnet" : r < 0.85 ? "chili" : "gust";
}
export const POINTS = [15, 12, 10, 8, 6, 4, 2, 1];
export const CONTROLS = [
  ["W / ↑", "accelerate"], ["S / ↓", "brake + reverse"],
  ["A D / ← →", "steer"], ["SHIFT / SPACE", "drift (release = boost)"],
  ["E / ENTER / click", "use item"], ["R", "reset to track"], ["P", "pause"],
];
