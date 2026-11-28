// Gobble Run: every tuning number and colour in one place. The playfield is a fixed
// 1280x720 logical area; the renderer scales it to the window, so no rule below depends
// on the screen size. The turkey runs right on its own; the player steers speed, jumps,
// dashes and hides. The farmer closes in from behind whenever the turkey dawdles.

export const FIELD = { width: 1280, height: 720, groundY: 664 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

export const PLAYER = {
  width: 64,
  height: 56,
  /** Screen band the turkey may steer inside. */
  minX: 180,
  maxX: 620,
  startX: 320,
  baseSpeed: 230,
  minSpeed: 120,
  maxSpeed: 390,
  jumpVelocity: 780,
  gravity: 2100,
  /** Dash: a burst of extra speed, then a cooldown before it can fire again. */
  dashSpeed: 300,
  dashTime: 0.35,
  dashCooldown: 2.5,
  /** How long one hide in a haystack lasts, and the grace after a hit. */
  hideTime: 2.5,
  invulnerable: 1.5,
};

export const LIVES = 3;

/** The farmer, chasing from behind: the gap is the distance in pixels between him and the turkey. */
export const FARMER = {
  startGap: 280,
  /** Below this gap the alarm sounds and the farmer is drawn at the left edge. */
  alarmGap: 150,
  /** Gap zero means caught. */
  catchGap: 0,
  /** How fast the gap closes per second when the turkey runs at base speed, plus per stage. */
  basePressure: 5,
  pressurePerStage: 2.5,
  /** Gap the turkey gains from one dash, and per second while hidden. */
  dashGain: 46,
  hideGain: 70,
};

/** One stage per place on the escape route: name, length in pixels of running, and spawn pacing. */
export const STAGES = [
  { name: 'Farmyard', length: 2400, knifeInterval: 1.15, ovenInterval: 999, cornInterval: 1.1, fenceInterval: 2.6, hayInterval: 3.2 },
  { name: 'Barn', length: 3000, knifeInterval: 0.9, ovenInterval: 3.4, cornInterval: 1.0, fenceInterval: 2.2, hayInterval: 3.0 },
  { name: 'Kitchen', length: 3600, knifeInterval: 0.7, ovenInterval: 2.6, cornInterval: 0.9, fenceInterval: 1.9, hayInterval: 2.8 },
];

export const KNIFE = { width: 34, height: 52, fallSpeed: 520, fallAccel: 900 };
export const OVEN = { width: 84, height: 64 };
export const FENCE = { width: 70, height: 44 };
export const CORN = { size: 26, points: 10, goldPoints: 50, goldChance: 0.12 };
export const HAYSTACK = { width: 96, height: 64 };
export const GATE = { width: 90, height: 150 };

/** Points for distance, a stage cleared, escaping, and each life still held at the escape. */
export const SCORE = { perPixel: 0.1, stageClear: 200, escape: 500, lifeBonus: 100 };

/** How many things can exist at once; the pool is allocated once, at boot. */
export const POOL_SIZE = 72;

/** An autumn dusk over the farm: warm sky, dark barn reds, straw golds. */
export const PALETTE = {
  backdrop: '#1a1210',
  skyTop: '#f2a65a',
  skyBottom: '#e2703a',
  sun: '#ffd97a',
  cloud: '#f7c98b',
  hillFar: '#8a5a2e',
  hillNear: '#6b4423',
  barn: '#7e2f23',
  barnRoof: '#5d2018',
  ground: '#5a3a1e',
  groundTop: '#7a5228',
  turkeyBody: '#8a5230',
  turkeyWing: '#6e3f22',
  tail: ['#a0522d', '#c96a2e', '#d2691e', '#e8a33c', '#f2c94c'],
  head: '#e8dcc8',
  beak: '#e8a33c',
  wattle: '#e5534b',
  leg: '#e8a33c',
  farmerHat: '#3d2b1f',
  farmerShirt: '#4a6b8a',
  farmerOveralls: '#2f4a68',
  farmerSkin: '#d9a066',
  knife: '#c9ced6',
  knifeHandle: '#7a4a26',
  ovenBrick: '#8a4a34',
  ovenFire: '#ff7a1a',
  ovenFireCore: '#ffd23e',
  fence: '#a97c50',
  hay: '#e8c25a',
  hayDark: '#c9a13a',
  corn: '#f2c94c',
  cornHusk: '#5a8a3a',
  goldCorn: '#ffe066',
  gate: '#6e4a2a',
  gateSign: '#3d2b1f',
  panel: '#241812',
  panelEdge: '#e8a33c',
  text: '#fff3e0',
  muted: '#e8c9a0',
  danger: '#ff4d3d',
  safe: '#7ac74f',
  dash: '#7ac8e8',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'gobble-run.best';
