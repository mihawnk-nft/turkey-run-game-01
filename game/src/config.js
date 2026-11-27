// Every tuning number and colour for Gobble Dash in one place. The playfield is a fixed
// 1280x720 logical area; the renderer scales it to the window, so no rule below depends on
// the screen size. The turkey runs from the farmyard (0 m) through the barn (500 m) to the
// kitchen (1000 m) and escapes into the forest at 1500 m.

export const FIELD = { width: 1280, height: 720, groundY: 620 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** One metre of escape is this many scrolled pixels. */
export const PX_PER_METRE = 40;

/** The distance that means freedom: reach the forest and the turkey escapes. */
export const ESCAPE_DISTANCE = 1500;

export const TURKEY = {
  /** Fixed horizontal spot on the screen; the world scrolls past it. */
  x: 280,
  width: 66,
  height: 58,
  slideHeight: 32,
  jumpVelocity: 950,
  gravity: 2600,
  invulnerable: 1.5,
};

export const FARMER = {
  /** How far behind the turkey (px) the farmer starts, and the furthest he ever falls. */
  startGap: 260,
  maxGap: 340,
  /** Gap lost on a stumble, and gained back per clean second of running. */
  hitGapLoss: 95,
  puddleGapLoss: 35,
  recoverPerSecond: 14,
  sprintRecoverPerSecond: 30,
  /** Gap under which the warning flashes and the farmer is drawn on screen. */
  warnGap: 150,
};

export const LIVES = 3;

/** Difficulty modes. Medium is the game exactly as it shipped: every multiplier 1.
 * Easy: the farmer falls behind faster (gap recovers 1.25x), stumbles cost less
 * (0.8x), hazards come 1.25x less often and knives 1.4x less often. Hard: the
 * farmer closes in (gap recovers 0.8x), stumbles cost more (1.25x), hazards 1.25x
 * denser and knives 1.43x more often. Lives stay 3 in every mode. */
export const DIFFICULTY = {
  easy: { label: 'Easy', gapRecover: 1.25, hitLoss: 0.8, spawnInterval: 1.25, knifeEvery: 1.4 },
  medium: { label: 'Medium', gapRecover: 1, hitLoss: 1, spawnInterval: 1, knifeEvery: 1 },
  hard: { label: 'Hard', gapRecover: 0.8, hitLoss: 1.25, spawnInterval: 0.8, knifeEvery: 0.7 },
};
export const DIFFICULTY_KEY = 'gobble-dash.difficulty';
export const DEFAULT_DIFFICULTY = 'medium';

/** A mystery box spawns on the road at every multiple of this score. */
export const BOX_EVERY_SCORE = 150;

/** The six gacha items. Weights add up to 100: common 60, rare 30, epic 10.
 * No item attacks the farmer: traps are dropped behind the turkey and only slow
 * him when he runs into them; the rest speed the turkey up or shield it. */
export const ITEMS = {
  oil: { name: 'Oli Licin', kind: 'trap', rarity: 'common', weight: 20, gapBoost: 70, slowSeconds: 2 },
  banana: { name: 'Kulit Pisang', kind: 'trap', rarity: 'common', weight: 20, gapBoost: 60, slowSeconds: 1.5 },
  turbo: { name: 'Sprint Turbo', kind: 'boost', rarity: 'common', weight: 20, seconds: 3, speed: 2 },
  mud: { name: 'Jebakan Lumpur', kind: 'trap', rarity: 'rare', weight: 15, gapBoost: 90, slowSeconds: 3 },
  shield: { name: 'Perisai Jagung', kind: 'shield', rarity: 'rare', weight: 15, seconds: 3 },
  jet: { name: 'Jet Ayam', kind: 'jet', rarity: 'epic', weight: 10, seconds: 3 },
};
export const ITEM_ORDER = ['oil', 'banana', 'turbo', 'mud', 'shield', 'jet'];

export const RUN = {
  baseSpeed: 430,
  sprintSpeed: 580,
  easeSpeed: 290,
  /** Seconds of play per stage; the last stage repeats its tuning to the escape. */
  stageSeconds: 14,
};

/** Three stages of the escape, by distance in metres. */
export const STAGES = [
  { name: 'The Farmyard', from: 0, to: 500 },
  { name: 'The Barn', from: 500, to: 1000 },
  { name: 'The Kitchen', from: 1000, to: 1500 },
];

/** Obstacle kinds, their boxes and what beats them. Jump clears fence, bale and pumpkin; a
 * puddle is slid over or jumped; a thrown knife lands on a marked spot — be elsewhere when
 * it lands; an oven vent burns while its jet is on — jump clean over it or ease off. */
export const OBSTACLE = {
  fence: { width: 26, height: 66 },
  haybale: { width: 72, height: 72 },
  puddle: { width: 96, height: 14 },
  pumpkin: { width: 48, height: 48 },
  knifeSpot: { width: 70, height: 10 },
  ovenVent: { width: 84, height: 90 },
  haystack: { width: 96, height: 84 },
};

/** Spawn tuning per stage: how often hazards appear and how fast they come. */
export const SPAWN = [
  { interval: 1.3, intervalJitter: 0.55, knivesEvery: 7, pumpkins: false, oven: false },
  { interval: 0.95, intervalJitter: 0.5, knivesEvery: 6, pumpkins: true, oven: false },
  { interval: 0.8, intervalJitter: 0.45, knivesEvery: 5, pumpkins: true, oven: true },
];

/** The farmer throws a knife every so many seconds; it arcs and lands ahead of the turkey. */
export const KNIFE_THROW = { every: 6.5, arcSeconds: 0.9, warnSeconds: 0.55 };

/** The oven vent's flame jet: burning seconds of each cycle. The off-window is the
 * longer half, so easing off to wait it out is a real option. */
export const JET = { on: 1.2, cycle: 2.8 };

export const PICKUP = {
  corn: { size: 30, points: 10 },
  pie: { size: 34, points: 25 },
  feather: { size: 30, points: 50 },
  box: { size: 38, points: 0 },
};

/** Hiding in a haystack: how long the turkey stays hidden and how long before it can hide again. */
export const HIDE = { seconds: 1.6, cooldown: 4 };

/** How many hazards and pickups can exist at once; the pools are allocated once, at boot. */
export const POOL_SIZE = 48;

export const PALETTE = {
  backdrop: '#2b1a12',
  skyTop: '#f9c86b',
  skyBottom: '#f08a3c',
  sun: '#fff3c4',
  cloud: '#fff6dd',
  hillFar: '#c98a4b',
  hillNear: '#a86532',
  ground: '#7a4a26',
  groundTop: '#9c6b3f',
  barnRed: '#a83c2a',
  barnRoof: '#7c2d20',
  fenceWood: '#6b4423',
  hay: '#e8b64c',
  hayDark: '#c9932f',
  kitchenWall: '#f3e3c2',
  kitchenTile: '#d9a066',
  oven: '#4a4a55',
  ovenDoor: '#2e2e38',
  flame: '#ff9d2e',
  flameCore: '#ffe066',
  turkeyBody: '#8a5230',
  turkeyDark: '#6e3f22',
  tail: ['#b4552d', '#d2691e', '#e8a33c', '#c94f38', '#f2c94c'],
  head: '#e8dcc8',
  beak: '#e8a33c',
  wattle: '#e5534b',
  farmerShirt: '#c0392b',
  farmerOveralls: '#2f5d8a',
  farmerSkin: '#e8b88a',
  farmerHat: '#e8c85a',
  knifeBlade: '#dfe3ea',
  knifeHandle: '#5a3a22',
  corn: '#f2c94c',
  pie: '#d97b4f',
  featherGold: '#ffd94d',
  panel: '#241610',
  panelEdge: '#e8a33c',
  text: '#fff6e8',
  muted: '#e8c9a0',
  danger: '#ff5a4e',
  safe: '#7ed957',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'gobble-dash.best';
