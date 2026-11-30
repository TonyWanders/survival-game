// Every tuning number and colour for Emberwild, in one place. The camera shows a
// 1280x720 window onto a 2400x1500 world; no rule below depends on the screen size.

export const VIEW = { width: 1280, height: 720 };

export const WORLD = { width: 2400, height: 1500 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** Seconds in one full day (dawn, day, dusk, night). */
export const DAY_LENGTH = 90;

/** Survive this many days and the game is won. */
export const WIN_DAYS = 5;

export const PLAYER = {
  radius: 16,
  walk: 250,
  sprint: 335,
  reach: 78,
  swingSeconds: 0.34,
  swingRange: 84,
  invulnerable: 1.0,
};

export const STATS = {
  healthMax: 100,
  hungerMax: 100,
  hungerDrainDay: 0.42,
  hungerDrainNight: 0.6,
  hungerDrainSprint: 0.35,
  starveDamage: 2.5,
  regenFed: 1.2,
  regenNearFire: 1.6,
  berryFood: 18,
  meatFood: 30,
  wolfBite: 9,
};

/** What each resource gives per hit, and how many hits it takes to use up. */
export const HARVEST = {
  tree: { hits: 3, wood: 2 },
  rock: { hits: 3, stone: 2 },
  bush: { hits: 2, berries: 2, fibre: 1 },
};

/** One hold-to-gather hit takes this long, in seconds. */
export const GATHER_SECONDS = 0.42;

export const BUILD = {
  campfire: { wood: 5, stone: 3, light: 270, label: 'Campfire' },
  spikes: { wood: 3, stone: 0, label: 'Spike trap' },
  torch: { wood: 2, fibre: 1, light: 330, label: 'Torch' },
};

export const WOLF = {
  radius: 15,
  health: 3,
  speed: 205,
  biteRange: 34,
  biteCooldown: 1.1,
  /** Wolves keep this far from a lit campfire. */
  fireFear: 190,
  spikeDamage: 1,
  meatDrop: 2,
};

export const SPAWN = {
  trees: 26,
  rocks: 14,
  bushes: 16,
  flowers: 90,
  /** Wolves at night: this many, plus one per day already survived. */
  nightWolves: 1,
  /** Seconds between night spawns once the night has begun. */
  nightInterval: 14,
};

/** Where the best run is kept between visits (this browser only). */
export const BEST_KEY = 'emberwild.best';

export const PALETTE = {
  backdrop: '#0b0f14',
  grass: '#4a7c3a',
  grassDark: '#3f6d33',
  grassLight: '#558748',
  dirt: '#7a5c38',
  dirtDark: '#6b4f2f',
  pond: '#3f7fa8',
  pondDeep: '#2f6488',
  treeTrunk: '#5d4126',
  treeLeaf: '#2e6b2a',
  treeLeafLight: '#3f8a35',
  rock: '#8d8d94',
  rockDark: '#6f6f76',
  bushLeaf: '#2f7a33',
  berry: '#d9394d',
  playerCloak: '#2e6f6a',
  playerHood: '#245954',
  playerSkin: '#e8b98a',
  axeHandle: '#6b4a2a',
  axeHead: '#c8ccd2',
  wolf: '#4a4a55',
  wolfDark: '#33333d',
  wolfEye: '#ff4d3d',
  fireCore: '#ffd23f',
  fireMid: '#ff7b2f',
  fireEdge: '#e83e1f',
  spike: '#8a6a3b',
  panel: '#171d26',
  panelEdge: '#2c3644',
  text: '#f2f0e6',
  muted: '#a8b0a0',
  health: '#e5484d',
  hunger: '#f2a33c',
  gold: '#f2c94c',
  night: '#060a28',
};
