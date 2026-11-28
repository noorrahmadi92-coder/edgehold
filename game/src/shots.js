// The scenes behind ?shot=start|play|twist|end. Each one resets the world from the seed and shapes
// it through the game's own rules (digging, building, lighting) so the frame a screenshot catches is
// the real game in a real state, and the same seed always gives the same picture.
import { BEACON_TOTAL, GOLD, ISLAND, PLACEABLE, PLAYER, STONE, TILE, VIEW } from './config.js';
import { MODE_LOST, MODE_PLAY, MODE_TITLE, MODE_WON } from './game.js';
import { KIND_ISLAND } from './world.js';

function clampCamera(game) {
  const { camera, world } = game;
  camera.x = Math.max(0, Math.min(world.width * TILE - VIEW.width, camera.x));
  camera.y = Math.max(0, Math.min(world.height * TILE - VIEW.height, camera.y));
}

/** Point the camera at a tile, clamped to the sky volume. */
function focus(game, tx, ty) {
  game.camera.x = tx * TILE - VIEW.width / 2;
  game.camera.y = ty * TILE - VIEW.height * 0.4;
  clampCamera(game);
}

function screenOf(game, x, y) {
  return { x: (x + 0.5) * TILE - game.camera.x, y: (y + 0.5) * TILE - game.camera.y };
}

function standOn(game, x, y) {
  game.player.body.x = x + 0.14;
  game.player.body.y = y - PLAYER.height - 0.01;
  game.player.body.vy = 0;
  game.player.body.onGround = true;
}

/** The right rim of the main island on a row, or -1. */
/** The right rim of the main island, counting any block near the given row. */
function rimAt(world, y) {
  let rim = -1;
  for (let x = 0; x < world.width; x += 1) {
    for (let dy = 0; dy <= 1; dy += 1) {
      if (world.kindAt(x, y + dy) === KIND_ISLAND && world.get(x, y + dy) !== 0) {
        rim = Math.max(rim, x);
        break;
      }
    }
  }
  return rim;
}

/** Build a plank-and-stone walkway from x0 to x1 on a row, only through empty cells. */
function walkway(game, x0, x1, y, id) {
  for (let x = x0; x <= x1; x += 1) {
    if (game.world.get(x, y) !== 0) continue;
    if (game.world.place(x, y, id)) game.run.placed += 1;
  }
}

function mineSome(game, wanted) {
  const { world } = game;
  const found = [];
  for (let y = 0; y < world.height && found.length < wanted; y += 1) {
    for (let x = 0; x < world.width && found.length < wanted; x += 1) {
      if (world.get(x, y) === GOLD && world.kindAt(x, y) === KIND_ISLAND) found.push([x, y]);
    }
  }
  for (const [x, y] of found) game.digAt(x, y, true, true);
  return found;
}

export function stageShot(name, game) {
  game.reset();
  game.run.invuln = 0;
  const mouse = { x: VIEW.width / 2, y: VIEW.height / 2 };

  if (name === 'lost') {
    game.run.mode = MODE_LOST;
    game.run.time = 203;
    game.run.gems = 14;
    game.run.placed = 22;
    game.run.lit = 1;
    game.run.lives = 0;
    game.run.score = game.score();
    focus(game, ISLAND.center, ISLAND.surface - 1);
    return { mouse, best: 0 };
  }

  if (name !== 'play' && name !== 'twist' && name !== 'end') {
    game.run.mode = MODE_TITLE;
    game.run.time = 42;
    focus(game, ISLAND.center, ISLAND.surface - 1.5);
    return { mouse, best: 0 };
  }

  game.run.mode = MODE_PLAY;
  const { world, run } = game;
  const rim = rimAt(world, ISLAND.surface);

  if (name === 'play') {
    mineSome(game, 2);
    const deck = world.topAt(rim);
    walkway(game, rim + 1, rim + 7, deck, STONE);
    // A gold seam exposed in the island's cut face, where the explorer is working.
    const seamX = rim - 1;
    const seamY = world.topAt(seamX) + 3;
    if (world.get(seamX, seamY) !== 0) world.set(seamX, seamY, GOLD, KIND_ISLAND);
    run.carry[STONE] = Math.max(1, run.carry[STONE]);
    run.carry[PLACEABLE[0]] = 6;
    run.placed = 9;
    run.time = 78;
    run.hit = { x: -1, y: -1, progress: 0, cooldown: 0 };
    standOn(game, rim - 3, world.topAt(rim - 3));
    focus(game, rim - 2, ISLAND.surface - 2);
    run.message = 'Gold seam +6 gems';
    run.messageTimer = 3;
    const point = screenOf(game, seamX, seamY);
    mouse.x = point.x;
    mouse.y = point.y;
    run.hit = { x: seamX, y: seamY, progress: 1, cooldown: 0.05 };
    game.crumble.state.timer = 5.2;
    return { mouse, best: 0 };
  }

  // Both remaining scenes need the first beacon lit.
  const first = world.state.beacons[0];
  first.lit = true;
  first.glow = 1;
  run.lit = 1;
  const deck = world.topAt(rim);
  walkway(game, rim + 1, first.x - 5, deck, STONE);
  run.placed = 12;
  run.gems = 8;
  standOn(game, Math.round((rim + first.x) / 2), deck);
  run.message = 'Beacon lit — 1 of 3';
  run.messageTimer = 4;

  if (name === 'twist') {
    legend(game);
    run.time = 96;
    focus(game, rim + 7, ISLAND.surface - 2);
    const crackRows = [ISLAND.surface, ISLAND.surface + 2, ISLAND.surface + 4, ISLAND.surface + 6, ISLAND.surface + 8];
    for (const row of crackRows) {
      const x = rimAt(world, row);
      if (x >= 0) game.crumble.addCrack(x, row);
    }
    // A bite already missing from the rim, with the chip that broke off hanging in the air.
    for (const row of [ISLAND.surface + 1, ISLAND.surface + 3]) {
      const x = rimAt(world, row);
      if (x >= 0 && world.kindAt(x, row) === KIND_ISLAND) world.dig(x, row);
    }
    game.crumble.state.cracked.forEach((cell) => {
      cell.age = 6;
    });
    // A few chips already breaking loose from the rim, caught in the air.
    for (let i = 0; i < 7; i += 1) {
      game.crumble.state.debris.push({
        x: rim + 0.4 + (i % 3) * 0.4,
        y: ISLAND.surface + 2 + i * 0.75,
        vx: 0.6 + i * 0.18,
        vy: -1.4 + i * 0.12,
        size: 5 + (i % 3) * 3,
        color: i % 2 ? '#8d6242' : '#6fae62',
        rot: i * 0.7,
        spin: 2.4 - i * 0.3,
        life: 1.8,
      });
    }
    game.crumble.state.timer = 1.7;
    game.crumble.state.warn = true;
    game.crumble.state.flash = 2.2;
    game.crumble.state.shake = 0.5;
    const target = screenOf(game, rim + 1, ISLAND.surface + 2);
    mouse.x = target.x;
    mouse.y = target.y;
    return { mouse, best: 0 };
  }

  // end: every beacon lit, the score screen over the last islet.
  for (const beacon of world.state.beacons) {
    beacon.lit = true;
    beacon.glow = 1;
  }
  run.lit = BEACON_TOTAL;
  run.time = 168;
  run.gems = 21;
  run.placed = 37;
  run.mined = 44;
  run.mode = MODE_WON;
  run.score = game.score();
  focus(game, world.state.beacons[2].x - 3, world.state.beacons[2].y - 3);
  return { mouse, best: 0 };
}

/** Line the scene with a little already-mined clutter, so the HUD reads mid-run. */
function legend(game) {
  game.run.gems = 11;
  game.run.placed = 18;
  game.run.mined = 26;
  game.run.carry = { 2: 5, 3: 4, 4: 2, 5: 7, 7: 1 };
}
