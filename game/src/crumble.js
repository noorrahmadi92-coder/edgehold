// The twist: the island's outer rim is always giving way. Every interval a wave cracks fresh edge
// blocks (they shake and split for one wave), and the blocks cracked by the previous wave drop into
// the void as debris. Stone and glowstone the explorer places are reinforced and never crack; the
// island's own blocks do. The module also keeps the falling debris and the wave clock.
import { AIR, BEACON, BLOCKS, CRUMBLE, REINFORCED } from './config.js';
import { KIND_ISLAND, KIND_PLACED } from './world.js';

export function createCrumble(world, random) {
  const state = {
    timer: CRUMBLE.firstWave,
    wave: 0,
    cracked: [],
    debris: [],
    shake: 0,
    flash: 0,
    warn: false,
  };

  function nearExplorer(x, y, px, py) {
    return Math.abs(x + 0.5 - px) < 1.6 && Math.abs(y + 0.5 - py) < 2.2;
  }

  /** The rim of everything the crumble may take: the island's own widest blocks, plus built ones. */
  function candidates(px, py) {
    const found = [];
    for (let y = 0; y < world.height; y += 1) {
      let left = -1;
      let right = -1;
      for (let x = 0; x < world.width; x += 1) {
        const kind = world.kindAt(x, y);
        if (kind !== KIND_ISLAND && kind !== KIND_PLACED) continue;
        if (world.get(x, y) === AIR) continue;
        if (left < 0) left = x;
        right = x;
      }
      for (const x of [left, right]) {
        if (x < 0) continue;
        const id = world.get(x, y);
        const kind = world.kindAt(x, y);
        if (kind === KIND_PLACED && REINFORCED.has(id)) continue;
        if (id === BEACON) continue;
        if (state.cracked.some((c) => c.x === x && c.y === y)) continue;
        if (nearExplorer(x, y, px, py)) continue;
        found.push({ x, y });
      }
    }
    return found;
  }

  function shakeOff(x, y) {
    state.cracked = state.cracked.filter((c) => c.x !== x || c.y !== y);
  }

  function spawnDebris(x, y, id) {
    const color = BLOCKS[id].color ?? '#7d8797';
    for (let i = 0; i < 4; i += 1) {
      state.debris.push({
        x: x + 0.2 + random() * 0.6,
        y: y + 0.2 + random() * 0.6,
        vx: (random() - 0.5) * 5,
        vy: -2 - random() * 4,
        size: 4 + random() * 9,
        color,
        rot: random() * Math.PI,
        spin: (random() - 0.5) * 9,
        life: 1.4 + random(),
      });
    }
  }

  /** Drop every cracked block, then crack a new set along the rim. */
  function wave(px, py) {
    state.wave += 1;
    const fell = state.cracked.slice();
    state.cracked.length = 0;
    let dropped = 0;
    for (const cell of fell) {
      const id = world.get(cell.x, cell.y);
      if (id === AIR) continue;
      world.dig(cell.x, cell.y);
      spawnDebris(cell.x, cell.y, id);
      dropped += 1;
    }
    const pool = candidates(px, py);
    const count = Math.min(pool.length, CRUMBLE.minPerWave + Math.floor(random() * (CRUMBLE.maxPerWave - CRUMBLE.minPerWave + 1)));
    const picked = [];
    for (let tries = 0; tries < pool.length * 4 && picked.length < count; tries += 1) {
      const cell = pool[Math.floor(random() * pool.length)];
      if (picked.some((p) => Math.abs(p.x - cell.x) + Math.abs(p.y - cell.y) < 3)) continue;
      if (picked.some((p) => p.x === cell.x && p.y === cell.y)) continue;
      picked.push(cell);
    }
    for (const cell of picked) state.cracked.push({ x: cell.x, y: cell.y, age: 0 });
    state.flash = CRUMBLE.flash;
    state.shake = dropped > 0 ? CRUMBLE.shake : 0;
    state.timer = CRUMBLE.interval;
    return { dropped, cracked: picked.length };
  }

  /** Advance clocks, debris and the wave; the explorer's tile is passed so new cracks spare them. */
  function update(dt, px, py) {
    state.timer = Math.max(0, state.timer - dt);
    state.warn = state.timer <= 2.2;
    state.flash = Math.max(0, state.flash - dt);
    state.shake = Math.max(0, state.shake - dt * 2);
    for (const cell of state.cracked) cell.age += dt;
    let dropped = 0;
    if (state.timer <= 0) dropped = wave(px, py).dropped;

    for (const d of state.debris) {
      d.life -= dt;
      d.vy += 26 * dt;
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      d.rot += d.spin * dt;
    }
    state.debris = state.debris.filter((d) => d.life > 0 && d.y < world.height + 4);
    return dropped;
  }

  /** The explorer mined a block: it can no longer crumble. */
  function forget(x, y) {
    shakeOff(x, y);
  }

  /** Force the next wave now (the screenshot scenes use this). */
  function forceWave(px, py) {
    return wave(px, py);
  }

  /** Crack one specific cell now (the screenshot scenes use this). */
  function addCrack(x, y) {
    if (!state.cracked.some((c) => c.x === x && c.y === y)) state.cracked.push({ x, y, age: 0 });
  }

  function shakeAt(x, y) {
    return state.cracked.some((c) => c.x === x && c.y === y);
  }

  function reset() {
    state.timer = CRUMBLE.firstWave;
    state.wave = 0;
    state.cracked.length = 0;
    state.debris.length = 0;
    state.shake = 0;
    state.flash = 0;
    state.warn = false;
  }

  return {
    state,
    update,
    reset,
    forget,
    forceWave,
    addCrack,
    shakeAt,
    crackedAt: (x, y) => state.cracked.find((c) => c.x === x && c.y === y) ?? null,
    damage: (x, y) => (state.cracked.find((c) => c.x === x && c.y === y)?.age ?? 0) / CRUMBLE.crackTime,
  };
}

/** Pixel offset of a shaking cracked block, stable within a frame. */
export function shakeOffset(cell, time) {
  if (!cell) return { x: 0, y: 0 };
  const amp = Math.min(1, cell.age / 1.2) * 2.2;
  return { x: Math.sin(time * 48 + cell.x * 3.1) * amp, y: Math.cos(time * 40 + cell.y * 2.3) * amp * 0.6 };
}


