// Every tuning number and colour of EDGEHOLD in one place: the sky-island's size and placement,
// the block kinds and their palette, the crumble rhythm and the explorer's body and speed.
// A tile is one block, so distances below are in blocks; times are in seconds.

/** The fixed simulation step: the whole game advances in these slices. */
export const STEP = 1 / 60;
/** The drawing surface in pixels; the canvas is letterboxed to the window. */
export const VIEW = { width: 1280, height: 720 };
/** One block on screen, in pixels. */
export const TILE = 32;
/** The sky volume the island floats in. */
export const WORLD = { width: 116, height: 64 };

/** The main island: a wide lens of land that the crumble eats from both rims inward. */
export const ISLAND = { center: 52, halfWidth: 18, surface: 24, depth: 13 };

/** The three goal islets, measured from the island's right rim, with their surface heights. */
export const ISLETS = [
  { out: 12, surface: 23, half: 4 },
  { out: 24, surface: 25, half: 3 },
  { out: 36, surface: 22, half: 4 },
];

/** The crumble rhythm: a wave every interval, each block cracking one wave before it drops. */
export const CRUMBLE = {
  interval: 8,
  firstWave: 10,
  minPerWave: 3,
  maxPerWave: 5,
  crackTime: 8,
  shake: 0.6,
  flash: 2.4,
};

/** The explorer. */
export const PLAYER = {
  width: 0.72,
  height: 1.68,
  speed: 5.7,
  jump: 12.2,
  gravity: 34,
  rise: 12,
  coyote: 0.09,
  reach: 5.2,
};

export const LIVES = 3;

/** The screens a run moves between. */
export const MODE_TITLE = 'title';
export const MODE_PLAY = 'play';
export const MODE_PAUSED = 'paused';
export const MODE_WON = 'won';
export const MODE_LOST = 'lost';
export const BEACON_TOTAL = ISLETS.length;
export const BEST_KEY = 'edgehold-best';

/** Block kinds. Index is the id stored in the grid. */
export const AIR = 0;
export const GRASS = 1;
export const DIRT = 2;
export const STONE = 3;
export const WOOD = 4;
export const PLANK = 5;
export const LEAF = 6;
export const GLOW = 7;
export const COAL = 8;
export const IRON = 9;
export const GOLD = 10;
export const BEACON = 11;

export const BLOCKS = [
  { name: 'Air', solid: false, hardness: 0, color: null },
  { name: 'Turf', solid: true, hardness: 1, color: '#5f9c56', top: '#83c169', side: '#45743f' },
  { name: 'Soil', solid: true, hardness: 1, color: '#7f583a', top: '#966a46', side: '#634229' },
  { name: 'Stone', solid: true, hardness: 2, color: '#6f7885', top: '#87919e', side: '#555d68' },
  { name: 'Wood', solid: true, hardness: 2, color: '#8a6238', top: '#a3763f', side: '#69482a' },
  { name: 'Plank', solid: true, hardness: 1, color: '#c49a63', top: '#d9b077', side: '#9d7748' },
  { name: 'Leaf', solid: true, hardness: 1, color: '#4f9160', top: '#68ad70', side: '#3b6f49' },
  { name: 'Glowstone', solid: true, hardness: 2, color: '#f0c04c', top: '#ffdd82', side: '#c49333' },
  { name: 'Coal', solid: true, hardness: 3, color: '#5d6773', top: '#737d8a', side: '#46505b' },
  { name: 'Iron', solid: true, hardness: 3, color: '#7d8797', top: '#939cab', side: '#5f6875' },
  { name: 'Gold', solid: true, hardness: 3, color: '#7d8797', top: '#939cab', side: '#5f6875' },
  { name: 'Beacon', solid: true, hardness: 0, color: '#4c5273', top: '#656c92', side: '#363a52' },
];

/** The five blocks the explorer can place, in hotbar order (keys 1 to 5). */
export const PLACEABLE = [DIRT, STONE, WOOD, PLANK, GLOW];
export const HOTBAR_KEYS = ['1', '2', '3', '4', '5'];

/** What a dug block leaves behind. Ores leave no block but gems; leaves leave nothing. */
export const DROPS = { [GRASS]: DIRT, [DIRT]: DIRT, [STONE]: STONE, [WOOD]: WOOD, [PLANK]: PLANK, [GLOW]: GLOW, [LEAF]: AIR, [COAL]: AIR, [IRON]: AIR, [GOLD]: AIR };

/** Gems a block is worth when mined. */
export const GEMS = { [COAL]: 1, [IRON]: 3, [GOLD]: 6 };

/** Blocks that hold their place in a crumble wave once the explorer places them. */
export const REINFORCED = new Set([STONE, GLOW]);

/** What the explorer carries on the first run. */
export const START_CARRY = { [DIRT]: 10, [STONE]: 6, [WOOD]: 2, [PLANK]: 4, [GLOW]: 1 };

/** A palette for everything drawn that is not a block. */
export const PALETTE = {
  skyTop: '#101c33',
  skyMid: '#274866',
  skyLow: '#5d6f7d',
  horizon: '#c98a5e',
  voidTop: '#1a2436',
  voidBottom: '#080c15',
  ink: '#0d1420',
  paper: '#f3ead6',
  muted: '#a9b4c4',
  accent: '#f2b24a',
  ember: '#ef7a45',
  good: '#7fe0b0',
  bad: '#ef6a6a',
  beacon: '#8ff0ff',
  beaconWarm: '#ffe9a8',
  crack: 'rgba(12, 16, 24, 0.85)',
};
