// Boot and the one loop: input is read each frame, the game advances in fixed 1/60 s slices, and the
// renderer paints whatever is there. Also the screen flow (title, play, pause, win, game over), the
// best score kept between visits, and the ?shot= scenes that screenshots are taken from.
//
// ?seed=N fixes the island. ?shot=start|play|twist|end (with &seed=N) stages that scene, paints it
// twice and sets window.__shotReady for the screenshot runner.
import { BEST_KEY, ISLAND, STEP, TILE, VIEW } from './config.js';
import { createAudio } from './audio.js';
import { createGame, MODE_LOST, MODE_PAUSED, MODE_PLAY, MODE_TITLE, MODE_WON } from './game.js';
import { ACTION_CONFIRM, ACTION_LIGHT, ACTION_MUTE, ACTION_PAUSE, ACTION_RESTART, createInput } from './input.js';
import { createRandom } from './random.js';
import { createRenderer } from './render.js';
import { stageShot } from './shots.js';

const MAX_FRAME = 0.25;
const DEFAULT_SEED = 1337;
const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const parsedSeed = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(parsedSeed) ? parsedSeed : DEFAULT_SEED;

const canvas = document.getElementById('game');
const game = createGame(createRandom(seed));
const renderer = createRenderer(canvas);
const audio = createAudio();
const input = createInput(canvas, VIEW);

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function writeBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off; the best then lasts only this visit.
  }
}

function clampCameraX(x) {
  return Math.max(0, Math.min(game.world.width * TILE - VIEW.width, x));
}

function runShot(name) {
  const scene = stageShot(name, game);
  let painted = 0;
  function paint() {
    renderer.draw(game, { mouse: scene.mouse, best: scene.best, time: 3.4, muted: false });
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const ui = { mouse: input.mouse, best: readBest(), time: 0, muted: false };
  let accumulator = 0;
  let last = performance.now();
  let lastMode = game.run.mode;
  let lightPending = false;

  function start() {
    game.reset();
    game.run.mode = MODE_PLAY;
    lightPending = false;
    game.announce('Bridge the void — light 3 beacons before the rim gives way', 5);
  }

  function finishIfOver() {
    const mode = game.run.mode;
    if (mode === lastMode) return;
    if ((mode === MODE_WON || mode === MODE_LOST) && game.run.score > ui.best) {
      ui.best = game.run.score;
      writeBest(ui.best);
    }
    lastMode = mode;
  }

  function frame(now) {
    requestAnimationFrame(frame);
    const elapsed = Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    ui.time += elapsed;
    accumulator += elapsed;

    const actions = input.takeActions();
    if (actions & ACTION_MUTE) ui.muted = audio.toggleMute();
    if (actions & ACTION_RESTART) {
      start();
      audio.unlock();
    }
    if (actions & ACTION_PAUSE) {
      if (game.run.mode === MODE_PLAY) game.run.mode = MODE_PAUSED;
      else if (game.run.mode === MODE_PAUSED) game.run.mode = MODE_PLAY;
    }
    if (actions & ACTION_CONFIRM) {
      audio.unlock();
      if (game.run.mode === MODE_TITLE || game.run.mode === MODE_WON || game.run.mode === MODE_LOST) start();
      else if (game.run.mode === MODE_PAUSED) game.run.mode = MODE_PLAY;
    }
    if (actions & ACTION_LIGHT) lightPending = true;

    while (accumulator >= STEP) {
      const before = game.run.mode;
      game.step(STEP, {
        move: input.move(),
        jump: input.jump(),
        mine: input.mine(),
        place: input.place(),
        mouse: input.mouse,
        slot: input.takeSlot(),
        light: lightPending && before === MODE_PLAY,
      });
      lightPending = false;
      accumulator -= STEP;
    }
    for (const event of game.events.splice(0)) audio.play(event);
    finishIfOver();

    if (game.run.mode === MODE_TITLE) {
      game.camera.x = clampCameraX(ISLAND.center * TILE - VIEW.width / 2 + Math.sin(ui.time * 0.16) * 34);
    }
    renderer.draw(game, ui);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && game.run.mode === MODE_PLAY) game.run.mode = MODE_PAUSED;
  });
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
