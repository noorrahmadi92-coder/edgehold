// The block grid and the island it is made of: generation from the seed (a tapering sky-island,
// ore veins, a cave, two trees, three beacon islets and distant scenery), reading and writing
// cells, and the bookkeeping the crumble and the explorer need (what is solid, what the explorer
// placed, and how much of the island is left).
import {
  AIR,
  BEACON,
  BEACON_TOTAL,
  BLOCKS,
  COAL,
  DIRT,
  GOLD,
  GRASS,
  IRON,
  ISLAND,
  ISLETS,
  LEAF,
  STONE,
  WOOD,
  WORLD,
} from './config.js';

/** Cell provenance: what built each block, which the crumble wave reads. */
export const KIND_NONE = 0;
export const KIND_ISLAND = 1;
export const KIND_PLACED = 2;
export const KIND_ISLET = 3;
export const KIND_SCENERY = 4;

export function createWorld(random) {
  const w = WORLD.width;
  const h = WORLD.height;
  const cells = new Uint8Array(w * h);
  const kinds = new Uint8Array(w * h);
  const state = {
    cells,
    kinds,
    beacons: [],
    islandSolid: 0,
    islandTotal: 0,
    spawnX: ISLAND.center,
  };

  const index = (x, y) => y * w + x;
  const inside = (x, y) => x >= 0 && y >= 0 && x < w && y < h;
  const get = (x, y) => (inside(x, y) ? cells[index(x, y)] : AIR);
  const kindAt = (x, y) => (inside(x, y) ? kinds[index(x, y)] : KIND_NONE);
  const solid = (x, y) => BLOCKS[get(x, y)].solid;

  function set(x, y, id, kind) {
    if (!inside(x, y)) return;
    const i = index(x, y);
    if (id === AIR) kinds[i] = KIND_NONE;
    else if (kind !== undefined) kinds[i] = kind;
    cells[i] = id;
  }

  function countIsland() {
    let left = 0;
    for (let i = 0; i < cells.length; i += 1) if (kinds[i] === KIND_ISLAND && cells[i] !== AIR) left += 1;
    state.islandSolid = left;
  }

  /** The top solid row of a column, or WORLD.height when the column is empty sky. */
  function topAt(x) {
    for (let y = 0; y < h; y += 1) if (solid(x, y)) return y;
    return h;
  }

  function carveTree(x, groundY) {
    const trunk = 4 + (random() < 0.5 ? 1 : 0);
    for (let i = 1; i <= trunk; i += 1) set(x, groundY - i, WOOD, KIND_ISLAND);
    const crown = groundY - trunk;
    for (let dy = -2; dy <= 1; dy += 1) {
      const reach = dy === -2 ? 1 : dy === 1 ? 1 : 2;
      for (let dx = -reach; dx <= reach; dx += 1) {
        if (Math.abs(dx) === reach && dy === 1) continue;
        if (get(x + dx, crown + dy) === AIR) set(x + dx, crown + dy, LEAF, KIND_ISLAND);
      }
    }
  }

  function carveOres(id, veins, size) {
    for (let v = 0; v < veins; v += 1) {
      const cx = ISLAND.center - ISLAND.halfWidth + 6 + Math.floor(random() * (ISLAND.halfWidth * 2 - 12));
      const top = topAt(cx);
      const cy = top + 6 + Math.floor(random() * Math.max(1, ISLAND.depth - 9));
      for (let dy = 0; dy < size; dy += 1) {
        for (let dx = 0; dx < size; dx += 1) {
          if (random() < 0.22) continue;
          if (get(cx + dx, cy + dy) === STONE) set(cx + dx, cy + dy, id, KIND_ISLAND);
        }
      }
    }
  }

  function buildIsland() {
    const { center, halfWidth, surface, depth } = ISLAND;
    let drift = 0;
    for (let x = center - halfWidth; x <= center + halfWidth; x += 1) {
      const t = (x - center) / halfWidth;
      const taper = Math.sqrt(Math.max(0, 1 - Math.pow(Math.abs(t), 3.4)));
      const rows = Math.max(3, Math.round(3 + (depth - 3) * taper));
      drift = Math.max(-1, Math.min(1, drift + (random() - 0.5) * 0.9));
      const top = surface + Math.round(drift * 0.8);
      for (let y = top; y < top + rows; y += 1) {
        const d = y - top;
        set(x, y, d === 0 ? GRASS : d < 3 ? DIRT : STONE, KIND_ISLAND);
      }
    }
    // A pocket cave, so the island reads as hollow-able inside as well as on top.
    const caveX = center - 7;
    const caveY = surface + 8;
    for (let dy = -2; dy <= 2; dy += 1) {
      for (let dx = -4; dx <= 4; dx += 1) {
        if ((dx * dx) / 16 + (dy * dy) / 4 > 1) continue;
        if (get(caveX + dx, caveY + dy) !== AIR) set(caveX + dx, caveY + dy, AIR);
      }
    }
    carveOres(COAL, 6, 3);
    carveOres(IRON, 4, 2);
    carveOres(GOLD, 3, 2);
    carveTree(center - 13, topAt(center - 13));
    carveTree(center + 10, topAt(center + 10));
    state.spawnX = center;
  }

  function buildIslet(cx, surfaceY, half, beacon) {
    for (let dx = -half; dx <= half; dx += 1) {
      const t = Math.abs(dx) / (half + 1);
      const rows = Math.max(2, Math.round(2 + 4 * (1 - t)));
      for (let dy = 0; dy < rows; dy += 1) {
        const top = surfaceY + Math.round(Math.abs(dx) * 0.35);
        set(cx + dx, top + dy, dy === 0 ? GRASS : dy < 2 ? DIRT : STONE, KIND_ISLET);
      }
    }
    if (beacon) {
      const top = topAt(cx) - 1;
      set(cx, top, BEACON, KIND_ISLET);
      state.beacons.push({ x: cx, y: top, lit: false, glow: 0 });
    }
  }

  function buildScenery(cx, surfaceY, half, tree) {
    for (let dx = -half; dx <= half; dx += 1) {
      const rows = Math.max(1, Math.round(2 + 3 * (1 - Math.abs(dx) / (half + 1))));
      for (let dy = 0; dy < rows; dy += 1) set(cx + dx, surfaceY + dy, dy === 0 ? GRASS : STONE, KIND_SCENERY);
    }
    if (tree) carveTree(cx, topAt(cx));
  }

  function generate() {
    cells.fill(AIR);
    kinds.fill(KIND_NONE);
    state.beacons.length = 0;
    buildIsland();
    const rim = ISLAND.center + ISLAND.halfWidth;
    for (let i = 0; i < ISLETS.length; i += 1) {
      const spec = ISLETS[i];
      buildIslet(rim + spec.out, spec.surface, spec.half, true);
    }
    buildScenery(11, 31, 3, false);
    buildScenery(18, 35, 2, false);
    buildScenery(112, 10, 2, true);
    buildScenery(104, 40, 3, false);
    // Small rocks adrift in the void, far enough out to read as scale, never part of the goal.
    buildScenery(8, 44, 1, false);
    buildScenery(26, 47, 2, false);
    buildScenery(68, 44, 1, false);
    buildScenery(98, 45, 2, false);
    buildScenery(113, 32, 1, false);
    countIsland();
    state.islandTotal = state.islandSolid || 1;
    for (const beacon of state.beacons) beacon.lit = false;
  }

  /** Break a block: returns the id that was there, or AIR when that cell can't be mined. */
  function dig(x, y) {
    const id = get(x, y);
    if (!inside(x, y) || id === AIR || id === BEACON) return AIR;
    const kind = kindAt(x, y);
    set(x, y, AIR);
    if (kind === KIND_ISLAND) countIsland();
    return id;
  }

  /** Place a block in an empty cell; records that the explorer built it. */
  function place(x, y, id) {
    if (!inside(x, y) || get(x, y) !== AIR) return false;
    set(x, y, id, KIND_PLACED);
    return true;
  }

  /** Whether a cell touches at least one solid block (blocks can't be placed in open sky). */
  function hasSupport(x, y) {
    return solid(x - 1, y) || solid(x + 1, y) || solid(x, y - 1) || solid(x, y + 1);
  }

  /** 0..1, how much of the main island still stands. */
  function integrity() {
    countIsland();
    return Math.max(0, Math.min(1, state.islandSolid / state.islandTotal));
  }

  function beaconAt(x, y) {
    return state.beacons.find((b) => b.x === x && b.y === y) ?? null;
  }

  generate();

  return {
    state,
    width: w,
    height: h,
    get,
    set,
    kindAt,
    solid,
    inside,
    topAt,
    dig,
    place,
    hasSupport,
    integrity,
    beaconAt,
    generate,
    totalBeacons: BEACON_TOTAL,
  };
}
