// The rules of a run: the island, the explorer, the crumble clock, mining and building, the three
// beacons, the lives, and how a run ends. One step moves the crumble, the body and the one block the
// mouse or key asked for; everything that should make a sound is pushed onto `events`.
import {
  AIR,
  BEACON_TOTAL,
  BLOCKS,
  DROPS,
  GEMS,
  LIVES,
  MODE_LOST,
  MODE_PAUSED,
  MODE_PLAY,
  MODE_TITLE,
  MODE_WON,
  PLACEABLE,
  START_CARRY,
  STEP,
  TILE,
  VIEW,
} from './config.js';
import { createCrumble } from './crumble.js';
import { createPlayer } from './player.js';
import { createWorld } from './world.js';

export { MODE_LOST, MODE_PAUSED, MODE_PLAY, MODE_TITLE, MODE_WON };

const MINE_COOLDOWN = 0.16;
const PLACE_COOLDOWN = 0.12;

export function createGame(random) {
  const world = createWorld(random);
  const player = createPlayer(world);
  const crumble = createCrumble(world, random);
  const camera = { x: 0, y: 0, shake: 0 };
  const run = {
    mode: MODE_TITLE,
    time: 0,
    gems: 0,
    mined: 0,
    placed: 0,
    lit: 0,
    lives: LIVES,
    slot: 0,
    carry: { ...START_CARRY },
    message: '',
    messageTimer: 0,
    invuln: 0,
    hit: { x: -1, y: -1, progress: 0, cooldown: 0 },
    placeCooldown: 0,
    cause: '',
    score: 0,
    warned: false,
  };
  const events = [];
  const pops = [];

  const pick = (list) => list[Math.floor(random() * list.length)];

  function announce(text, seconds = 2.4) {
    run.message = text;
    run.messageTimer = seconds;
  }

  function reset() {
    world.generate();
    crumble.reset();
    player.spawn(world.state.spawnX);
    Object.assign(run, {
      time: 0,
      gems: 0,
      mined: 0,
      placed: 0,
      lit: 0,
      lives: LIVES,
      slot: 0,
      carry: { ...START_CARRY },
      message: '',
      messageTimer: 0,
      invuln: 1,
      hit: { x: -1, y: -1, progress: 0, cooldown: 0 },
      placeCooldown: 0,
      cause: '',
      score: 0,
    });
    events.length = 0;
    pops.length = 0;
    snapCamera();
  }

  /** Where the camera wants to be: the explorer a little above centre, so the island's underside shows. */
  function cameraTarget() {
    const b = player.body;
    return {
      x: (b.x + 0.4) * TILE - VIEW.width / 2 + b.facing * 26,
      y: (b.y + 0.9) * TILE - VIEW.height * 0.4,
    };
  }

  function snapCamera() {
    const target = cameraTarget();
    camera.x = target.x;
    camera.y = target.y;
    clampCamera();
  }

  function clampCamera() {
    camera.x = Math.max(0, Math.min(world.width * TILE - VIEW.width, camera.x));
    camera.y = Math.max(0, Math.min(world.height * TILE - VIEW.height, camera.y));
  }

  function follow(rate) {
    const target = cameraTarget();
    camera.x += (target.x - camera.x) * rate;
    camera.y += (target.y - camera.y) * rate;
    clampCamera();
  }

  function cellAt(px, py) {
    return { x: Math.floor((px + camera.x) / TILE), y: Math.floor((py + camera.y) / TILE) };
  }

  function spawnPop(x, y, color, count = 5) {
    for (let i = 0; i < count; i += 1) {
      pops.push({ x: x + 0.15 + random() * 0.7, y: y + 0.15 + random() * 0.7, vx: (random() - 0.5) * 4, vy: -1.5 - random() * 3, life: 0.45 + random() * 0.3, color, size: 3 + random() * 4 });
    }
  }

  /** Break the block at a cell (rules applied: drops, gems, beacons untouched). */
  function digAt(cx, cy, silent = false, free = false) {
    if (!free && !player.reaches(cx, cy)) return false;
    const id = world.get(cx, cy);
    if (id === AIR || !BLOCKS[id].solid || BLOCKS[id].hardness === 0) return false;
    world.dig(cx, cy);
    crumble.forget(cx, cy);
    run.mined += 1;
    const drop = DROPS[id] ?? AIR;
    if (drop !== AIR && drop in run.carry) run.carry[drop] += 1;
    if (GEMS[id]) {
      run.gems += GEMS[id];
      announce(id === 10 ? `Gold seam +${GEMS[id]} gems` : `Ore +${GEMS[id]} gems`, 1.4);
      if (!silent) events.push('gem');
    } else if (!silent) events.push('break');
    spawnPop(cx, cy, BLOCKS[id].color ?? '#999999');
    run.hit = { x: -1, y: -1, progress: 0, cooldown: 0 };
    return true;
  }

  /** Place the selected block at a cell, if it is carried, adjacent to land, and clear of the body. */
  function placeAt(cx, cy, id = PLACEABLE[run.slot], free = false) {
    if (!free) {
      if (!PLACEABLE.includes(id)) return false;
      if (run.carry[id] <= 0) return false;
      if (player.overlaps(cx, cy)) return false;
      if (!player.reaches(cx, cy)) return false;
      if (!world.hasSupport(cx, cy)) return false;
    }
    if (!world.place(cx, cy, id)) return false;
    if (!free) run.carry[id] -= 1;
    run.placed += 1;
    events.push('place');
    spawnPop(cx, cy, BLOCKS[id].color ?? '#999999', 3);
    return true;
  }

  function lightBeacon() {
    const b = player.body;
    const px = b.x + 0.36;
    const py = b.y + 0.9;
    for (const beacon of world.state.beacons) {
      if (beacon.lit) continue;
      if (Math.abs(beacon.x + 0.5 - px) > 1.4) continue;
      if (Math.abs(beacon.y + 0.5 - py) > 1.8) continue;
      beacon.lit = true;
      beacon.glow = 1;
      run.lit += 1;
      events.push('beacon');
      announce(`Beacon lit — ${run.lit} of ${BEACON_TOTAL}`, 3);
      if (run.lit >= BEACON_TOTAL) {
        run.mode = MODE_WON;
        events.push('win');
      }
      return true;
    }
    announce('Stand on a beacon and press E', 1.6);
    return false;
  }

  function nearestSpawn() {
    const home = world.state.spawnX;
    for (let d = 0; d < 40; d += 1) {
      for (const x of [home - d, home + d]) {
        if (!world.inside(x, 0)) continue;
        const top = world.topAt(x);
        if (top < world.height && world.solid(x, top)) return x;
      }
    }
    return home;
  }

  function loseLife(cause) {
    run.lives -= 1;
    run.cause = cause;
    events.push('lost');
    if (run.lives <= 0) {
      run.mode = MODE_LOST;
      run.message = '';
      return;
    }
    announce(`Fell into the void — ${run.lives} ${run.lives === 1 ? 'life' : 'lives'} left`, 3);
    player.spawn(nearestSpawn());
    run.invuln = 1.6;
    snapCamera();
  }

  function score() {
    const base = run.gems * 40 + run.placed * 3 + run.lit * 150;
    const speed = run.mode === MODE_WON ? Math.max(0, Math.round(900 - run.time * 3)) : 0;
    return base + speed;
  }

  /** One fixed step of play. */
  function step(dt, controls) {
    if (run.mode !== MODE_PLAY) return;
    run.time += dt;
    run.messageTimer = Math.max(0, run.messageTimer - dt);
    if (run.messageTimer === 0) run.message = '';
    run.invuln = Math.max(0, run.invuln - dt);
    run.hit.cooldown = Math.max(0, run.hit.cooldown - dt);
    run.placeCooldown = Math.max(0, run.placeCooldown - dt);

    const b = player.body;
    const dropped = crumble.update(dt, b.x + 0.36, b.y + 0.84);
    if (dropped > 0) events.push('fall');
    camera.shake = crumble.state.shake;
    if (crumble.state.warn && !run.warned) {
      run.warned = true;
      events.push('warn');
    } else if (!crumble.state.warn) run.warned = false;

    const wasPlay = run.mode;
    player.update(dt, controls.move, controls.jump);

    if (b.y > world.height + 1.5) {
      loseLife('void');
      if (run.mode !== MODE_PLAY) return;
    }

    for (const beacon of world.state.beacons) beacon.glow = beacon.lit ? Math.min(1, beacon.glow + dt * 2) : 0;

    if (controls.slot >= 0 && controls.slot < PLACEABLE.length) run.slot = controls.slot;

    const cell = cellAt(controls.mouse.x, controls.mouse.y);
    if (controls.mine) {
      const id = world.get(cell.x, cell.y);
      if (id !== AIR && BLOCKS[id].solid && BLOCKS[id].hardness > 0 && player.reaches(cell.x, cell.y)) {
        if (run.hit.x !== cell.x || run.hit.y !== cell.y) run.hit = { x: cell.x, y: cell.y, progress: 0, cooldown: 0 };
        if (run.hit.cooldown === 0) {
          run.hit.cooldown = MINE_COOLDOWN;
          run.hit.progress += 1;
          events.push('chip');
          spawnPop(cell.x, cell.y, BLOCKS[id].color ?? '#999999', 2);
          if (run.hit.progress >= BLOCKS[id].hardness) digAt(cell.x, cell.y);
        }
      } else run.hit = { x: -1, y: -1, progress: 0, cooldown: 0 };
    } else run.hit = { x: -1, y: -1, progress: 0, cooldown: 0 };

    if (controls.place && run.placeCooldown === 0) {
      const id = PLACEABLE[run.slot];
      if (run.carry[id] > 0 && !world.solid(cell.x, cell.y) && !player.overlaps(cell.x, cell.y) && world.hasSupport(cell.x, cell.y) && player.reaches(cell.x, cell.y)) {
        placeAt(cell.x, cell.y, id);
        run.placeCooldown = PLACE_COOLDOWN;
      }
    }

    if (controls.light) lightBeacon();

    for (const p of pops) {
      p.life -= dt;
      p.vy += 14 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }
    for (let i = pops.length - 1; i >= 0; i -= 1) if (pops[i].life <= 0) pops.splice(i, 1);
    follow(0.12);
    if (wasPlay === MODE_PLAY && run.mode !== MODE_PLAY) run.score = score();
  }

  reset();

  return {
    world,
    player,
    crumble,
    camera,
    run,
    events,
    pops,
    reset,
    step,
    follow,
    cellAt,
    digAt,
    placeAt,
    lightBeacon,
    score,
    announce,
    snapCamera,
    time: STEP,
  };
}
