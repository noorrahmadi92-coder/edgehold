// The explorer: a small body that walks, jumps and falls through the block grid, stopped by solid
// cells one axis at a time, with coyote time so a jump off a crumbling ledge still feels fair.
import { PLAYER } from './config.js';

export function createPlayer(world) {
  const body = { x: 0, y: 0, vx: 0, vy: 0, onGround: false, facing: 1, coyote: 0, walk: 0 };
  let spawnColumn = 0;

  function spawn(x) {
    spawnColumn = x;
    body.x = x + 0.5 - PLAYER.width / 2;
    const top = world.topAt(x);
    body.y = Math.min(top, world.height) - PLAYER.height - 0.01;
    body.vx = 0;
    body.vy = 0;
    body.facing = 1;
    body.coyote = 0;
    body.walk = 0;
    body.onGround = false;
  }

  function blocked(x, y) {
    const x0 = Math.floor(x);
    const x1 = Math.floor(x + PLAYER.width - 1e-4);
    const y0 = Math.floor(y);
    const y1 = Math.floor(y + PLAYER.height - 1e-4);
    for (let cy = y0; cy <= y1; cy += 1) for (let cx = x0; cx <= x1; cx += 1) if (world.solid(cx, cy)) return true;
    return false;
  }

  /** Advance one 1/60 s step with `move` (-1..1) and a jump held; returns true when the body is stuck. */
  function update(dt, move, jump) {
    body.vx = move * PLAYER.speed;
    if (move !== 0) {
      body.facing = move;
      body.walk += dt * 9;
    } else body.walk += dt * 2;

    if (jump && (body.onGround || body.coyote > 0)) {
      body.vy = -PLAYER.jump;
      body.onGround = false;
      body.coyote = 0;
    }
    body.coyote = body.onGround ? PLAYER.coyote : Math.max(0, body.coyote - dt);
    body.vy = Math.min(body.vy + PLAYER.gravity * dt, 34);

    const nx = body.x + body.vx * dt;
    if (!blocked(nx, body.y)) body.x = nx;
    else if (!blocked(nx, body.y - 0.2) && body.onGround) body.x = nx;

    const ny = body.y + body.vy * dt;
    const wasGround = body.onGround;
    body.onGround = false;
    if (!blocked(body.x, ny)) body.y = ny;
    else if (body.vy > 0) {
      body.y = Math.floor(ny + PLAYER.height) - PLAYER.height - 0.001;
      body.onGround = true;
      body.vy = 0;
    } else {
      body.y = Math.ceil(ny);
      body.vy = 0;
    }
    if (!wasGround && body.onGround) body.walk = 0;
    if (blocked(body.x, body.y)) {
      body.y = Math.floor(body.y) - 0.01;
      body.vy = 0;
      return true;
    }
    return false;
  }

  /** Whether a block's centre is inside the explorer's reach. */
  function reaches(cx, cy) {
    const mx = body.x + PLAYER.width / 2;
    const my = body.y + PLAYER.height / 2;
    return Math.hypot(cx + 0.5 - mx, cy + 0.5 - my) <= PLAYER.reach;
  }

  /** Whether a block would overlap the explorer's body. */
  function overlaps(cx, cy) {
    return cx + 1 > body.x && cx < body.x + PLAYER.width && cy + 1 > body.y && cy < body.y + PLAYER.height;
  }

  function getSpawnColumn() {
    return spawnColumn;
  }

  return { body, spawn, update, reaches, overlaps, getSpawnColumn };
}
