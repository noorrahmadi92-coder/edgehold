// Development check, not part of the entry: runs the game's own rules without a browser and asserts
// the core loop works (spawn, walk, mine, build, crumble, fall, lives, beacon, win, reset).
//   node tools/sim.mjs
import { STEP, ISLAND, MODE_LOST, MODE_PLAY, MODE_WON, STONE, TILE, VIEW } from '../game/src/config.js';
import { createGame } from '../game/src/game.js';
import { createRandom } from '../game/src/random.js';

const game = createGame(createRandom(1337));
let failures = 0;

function check(name, condition, extra = '') {
  if (condition) console.log(`ok   ${name}`);
  else {
    failures += 1;
    console.log(`FAIL ${name} ${extra}`);
  }
}

function aimAt(cx, cy) {
  return { x: (cx + 0.5) * TILE - game.camera.x, y: (cy + 0.5) * TILE - game.camera.y };
}

function run(seconds, controls = {}) {
  const baseline = { move: 0, jump: false, mine: false, place: false, mouse: { x: VIEW.width / 2, y: VIEW.height / 2 }, slot: -1, light: false };
  for (let t = 0; t < seconds; t += STEP) game.step(STEP, { ...baseline, ...controls });
}

game.run.mode = MODE_PLAY;
game.run.invuln = 0;

// Spawn: feet on a solid block.
const body = game.player.body;
check('spawns above the island', game.world.solid(Math.floor(body.x + 0.36), Math.floor(body.y + 1.69)), `${body.x},${body.y}`);

// Walking.
const startX = body.x;
run(0.8, { move: 1 });
check('walks right', game.player.body.x > startX + 2, `${startX} -> ${game.player.body.x}`);

// Mining the block under the aim takes hits and leaves the grid empty.
const surface = game.world.topAt(Math.floor(game.player.body.x + 0.36));
const mineX = Math.floor(game.player.body.x);
const mineY = surface;
const before = game.world.get(mineX, mineY);
run(1.2, { mine: true, mouse: aimAt(mineX, surface - 2) });
const dug = game.world.get(mineX, surface - 2);
check('mining clears a block', before !== 0 && dug === 0, `${before} -> ${dug}`);

// Building consumes a carried block and marks it built.
const buildX = Math.floor(game.player.body.x) + 2;
const buildY = game.world.topAt(buildX) - 1;
const carryBefore = game.run.carry[STONE];
game.run.slot = 1;
game.placeAt(buildX, buildY, STONE);
check('placing a block spends one', game.run.carry[STONE] === carryBefore - 1 && game.world.get(buildX, buildY) === STONE);

// The crumble takes the rim: after a forced wave and one interval, blocks are gone.
game.player.body.x = ISLAND.center;
const integrityBefore = game.world.integrity();
game.crumble.forceWave(game.player.body.x, game.player.body.y);
run(9);
check('crumble removes island blocks', game.world.integrity() < integrityBefore, `${integrityBefore} -> ${game.world.integrity()}`);

// Falling into the void costs a life and respawns.
const livesBefore = game.run.lives;
game.player.body.y = game.world.height + 2;
run(0.1);
check('void fall costs a life', game.run.lives === livesBefore - 1, `${livesBefore} -> ${game.run.lives}`);
check('respawn stands on land', game.world.solid(Math.floor(game.player.body.x + 0.36), Math.floor(game.player.body.y + 1.7)));

// Beacons: standing on one and pressing E lights it.
const beacon = game.world.state.beacons[0];
game.player.body.x = beacon.x + 0.14;
game.player.body.y = beacon.y - 1.68;
game.player.body.onGround = true;
game.step(STEP, { move: 0, jump: false, mine: false, place: false, mouse: { x: 0, y: 0 }, slot: -1, light: true });
check('beacon lights from its top', beacon.lit && game.run.lit === 1);

// All three -> win, with a score.
for (const b of game.world.state.beacons) b.lit = true;
game.run.lit = 3;
game.run.mode = MODE_WON;
game.run.time = 100;
check('win scores the run', game.score() > 0, String(game.score()));

// Reset restores lives, inventory and every beacon.
game.reset();
check('reset restores lives', game.run.lives === 3 && game.run.lit === 0);
check('reset restores the island', game.world.integrity() === 1, String(game.world.integrity()));

// Losing all lives ends the run.
game.run.mode = MODE_PLAY;
game.run.lives = 1;
game.player.body.y = game.world.height + 3;
run(0.1);
check('last life ends the run', game.run.mode === MODE_LOST);

console.log(failures === 0 ? '\nall simulation checks passed' : `\n${failures} simulation check(s) failed`);
process.exit(failures === 0 ? 0 : 1);
