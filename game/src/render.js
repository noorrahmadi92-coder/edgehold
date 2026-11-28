// Painting the island: every visible block as a shaded, speckled tile (grass tufts, wood grain,
// ore pockets, glowing stone, beacon runes), the cracked rim shaking before it falls, the falling
// debris, the aim bracket and the explorer herself. The HUD and the screens live in hud.js.
import { AIR, BLOCKS, COAL, GLOW, GOLD, GRASS, IRON, ISLAND, LEAF, PLANK, PLAYER, TILE, VIEW, WOOD } from './config.js';
import { shakeOffset } from './crumble.js';
import { MODE_LOST, MODE_PAUSED, MODE_PLAY, MODE_TITLE, MODE_WON } from './game.js';
import { drawHud, drawLost, drawPaused, drawTitle, drawWin } from './hud.js';
import { cellNoise } from './random.js';
import { drawSky, drawWash } from './sky.js';

function shade(hex, amount) {
  const n = Number.parseInt(hex.slice(1), 16);
  const r = Math.max(0, Math.min(255, ((n >> 16) & 255) + amount));
  const gg = Math.max(0, Math.min(255, ((n >> 8) & 255) + amount));
  const b = Math.max(0, Math.min(255, (n & 255) + amount));
  return `rgb(${r}, ${gg}, ${b})`;
}

export function createRenderer(canvas) {
  canvas.width = VIEW.width;
  canvas.height = VIEW.height;
  const g = canvas.getContext('2d');
  if (!g) throw new Error('EDGEHOLD needs a 2D canvas');

  function tile(x, y, id, px, py, world) {
    const block = BLOCKS[id];
    g.fillStyle = block.color;
    g.fillRect(px, py, TILE, TILE);
    g.fillStyle = shade(block.color, 18);
    g.fillRect(px, py, TILE, 3);
    g.fillStyle = shade(block.color, -16);
    g.fillRect(px, py + TILE - 3, TILE, 3);

    if (id === GRASS) {
      g.fillStyle = BLOCKS[2].color;
      g.fillRect(px, py, TILE, TILE);
      g.fillStyle = block.top;
      g.fillRect(px, py, TILE, 9);
      g.fillStyle = block.color;
      g.fillRect(px, py + 9, TILE, 3);
      if (world.get(x, y - 1) === AIR) {
        g.fillStyle = block.top;
        for (let i = 0; i < 3; i += 1) {
          const bx = px + 4 + Math.floor(cellNoise(x, y, i + 1) * 24);
          const bh = 3 + Math.floor(cellNoise(x, y, i + 4) * 4);
          g.fillRect(bx, py - bh, 2, bh);
        }
      }
    } else if (id === WOOD) {
      g.strokeStyle = 'rgba(45, 28, 14, 0.35)';
      g.lineWidth = 1;
      for (let i = 0; i < 3; i += 1) {
        const bx = px + 5 + Math.floor(cellNoise(x, y, i) * 22);
        g.beginPath();
        g.moveTo(bx, py + 2);
        g.lineTo(bx + 2, py + TILE - 2);
        g.stroke();
      }
      g.fillStyle = 'rgba(255, 226, 170, 0.16)';
      g.fillRect(px + 13, py + 8, 5, 5);
    } else if (id === PLANK) {
      g.strokeStyle = 'rgba(84, 56, 28, 0.4)';
      g.lineWidth = 1.5;
      for (let i = 1; i < 3; i += 1) {
        g.beginPath();
        g.moveTo(px + 2, py + (TILE / 3) * i);
        g.lineTo(px + TILE - 2, py + (TILE / 3) * i);
        g.stroke();
      }
      g.fillStyle = 'rgba(84, 56, 28, 0.5)';
      g.fillRect(px + 6, py + 5, 2, 2);
      g.fillRect(px + 24, py + 22, 2, 2);
    } else if (id === LEAF) {
      for (let i = 0; i < 4; i += 1) {
        g.fillStyle = i % 2 ? 'rgba(20, 52, 32, 0.35)' : 'rgba(150, 210, 140, 0.35)';
        g.fillRect(px + 2 + cellNoise(x, y, i) * 26, py + 3 + cellNoise(x, y, i + 3) * 24, 4, 3);
      }
    } else if (id === GLOW) {
      const glow = g.createRadialGradient(px + TILE / 2, py + TILE / 2, 2, px + TILE / 2, py + TILE / 2, TILE * 0.8);
      glow.addColorStop(0, 'rgba(255, 245, 190, 0.85)');
      glow.addColorStop(0.5, 'rgba(240, 192, 76, 0.35)');
      glow.addColorStop(1, 'rgba(240, 192, 76, 0)');
      g.fillStyle = glow;
      g.fillRect(px - 4, py - 4, TILE + 8, TILE + 8);
      g.fillStyle = '#fff3c4';
      g.fillRect(px + 10, py + 10, 5, 5);
      g.fillRect(px + 19, py + 17, 4, 4);
    } else if (id === COAL || id === IRON || id === GOLD) {
      const ore = id === COAL ? '#2f3945' : id === IRON ? '#d1926a' : '#f2c14e';
      for (let i = 0; i < 3; i += 1) {
        const ox = px + 5 + Math.floor(cellNoise(x, y, i + 1) * 18);
        const oy = py + 5 + Math.floor(cellNoise(x, y, i + 5) * 18);
        g.fillStyle = ore;
        g.fillRect(ox, oy, 7, 6);
        g.fillStyle = id === COAL ? 'rgba(0,0,0,0.35)' : 'rgba(255, 255, 255, 0.35)';
        g.fillRect(ox + 1, oy + 1, 2, 2);
      }
    } else if (id === 11) {
      const beacon = world.beaconAt(x, y);
      const lit = beacon?.lit;
      if (lit) {
        const glow = g.createRadialGradient(px + TILE / 2, py + TILE / 2, 2, px + TILE / 2, py + TILE / 2, TILE * 1.1);
        glow.addColorStop(0, 'rgba(190, 250, 255, 0.8)');
        glow.addColorStop(1, 'rgba(143, 240, 255, 0)');
        g.fillStyle = glow;
        g.fillRect(px - 8, py - 8, TILE + 16, TILE + 16);
      }
      g.fillStyle = lit ? '#3f7f8c' : block.color;
      g.fillRect(px + 3, py + 2, TILE - 6, TILE - 4);
      g.fillStyle = lit ? '#9ff5ff' : '#6b7196';
      g.fillRect(px + 6, py + 4, TILE - 12, 3);
      g.save();
      g.strokeStyle = lit ? '#e9ffff' : 'rgba(190, 200, 235, 0.45)';
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(px + TILE / 2, py + 10);
      g.lineTo(px + TILE - 10, py + TILE / 2);
      g.lineTo(px + TILE / 2, py + TILE - 9);
      g.lineTo(px + 10, py + TILE / 2);
      g.closePath();
      g.stroke();
      g.restore();
    } else {
      // Stone, soil and anything plain: two or three quiet speckles.
      for (let i = 0; i < 3; i += 1) {
        g.fillStyle = i % 2 ? 'rgba(255, 245, 225, 0.07)' : 'rgba(10, 16, 24, 0.14)';
        g.fillRect(px + 4 + cellNoise(x, y, i + 2) * 22, py + 6 + cellNoise(x, y, i + 6) * 18, 4, 3);
      }
    }

    // Deeper blocks sink into shadow, which gives the island its volume.
    const depth = Math.max(0, y - ISLAND.surface - 1);
    if (depth > 0) {
      g.fillStyle = `rgba(5, 9, 16, ${Math.min(0.32, depth * 0.028)})`;
      g.fillRect(px, py, TILE, TILE);
    }
  }

  function drawBeams(world, camera) {
    for (const beacon of world.state.beacons) {
      if (!beacon.lit) continue;
      const x = beacon.x * TILE - camera.x + TILE / 2;
      const y = beacon.y * TILE - camera.y;
      const beam = g.createLinearGradient(0, y, 0, y - TILE * 8);
      beam.addColorStop(0, 'rgba(170, 250, 255, 0.5)');
      beam.addColorStop(0.55, 'rgba(143, 240, 255, 0.18)');
      beam.addColorStop(1, 'rgba(143, 240, 255, 0)');
      g.fillStyle = beam;
      g.fillRect(x - 22, y - TILE * 8, 44, TILE * 8);
      g.fillStyle = 'rgba(235, 255, 255, 0.75)';
      g.fillRect(x - 2.5, y - TILE * 8, 5, TILE * 8);
    }
  }

  function drawCracks(state, camera, time, world) {
    for (const cell of state.cracked) {
      const id = world.get(cell.x, cell.y);
      if (id === AIR) continue;
      const off = shakeOffset(cell, time);
      const px = cell.x * TILE - camera.x + off.x;
      const py = cell.y * TILE - camera.y + off.y;
      const strength = Math.min(1, 0.35 + cell.age / 2.4);
      g.save();
      g.strokeStyle = `rgba(10, 14, 20, ${0.55 + strength * 0.4})`;
      g.lineWidth = 1.6 + strength;
      g.beginPath();
      for (let line = 0; line < 3; line += 1) {
        const sx = px + 4 + cellNoise(cell.x, cell.y, line) * 22;
        g.moveTo(sx, py + 1);
        g.lineTo(sx - 4 + cellNoise(cell.x, cell.y, line + 4) * 8, py + 11);
        g.lineTo(sx + 6 - cellNoise(cell.x, cell.y, line + 7) * 10, py + 20);
        g.lineTo(sx - 2 + cellNoise(cell.x, cell.y, line + 9) * 8, py + 31);
      }
      g.stroke();
      g.save();
      g.translate(-1.5, -1.5);
      g.strokeStyle = `rgba(242, 178, 74, ${0.35 + strength * 0.4})`;
      g.lineWidth = 1;
      g.stroke();
      g.restore();
      g.fillStyle = `rgba(242, 178, 74, ${0.07 + strength * 0.15})`;
      g.fillRect(px, py, TILE, TILE);
      g.restore();
    }
  }

  function drawAim(game, mouse) {
    const cell = game.cellAt(mouse.x, mouse.y);
    const id = game.world.get(cell.x, cell.y);
    const reachable = game.player.reaches(cell.x, cell.y);
    const target = id !== AIR && BLOCKS[id].hardness > 0 && reachable;
    const px = cell.x * TILE - game.camera.x;
    const py = cell.y * TILE - game.camera.y;
    const len = 9;
    g.save();
    g.strokeStyle = target ? '#fff6e0' : reachable ? 'rgba(242, 178, 74, 0.55)' : 'rgba(243, 234, 214, 0.22)';
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(px + 2, py + 2 + len);
    g.lineTo(px + 2, py + 2);
    g.lineTo(px + 2 + len, py + 2);
    g.moveTo(px + TILE - 2 - len, py + 2);
    g.lineTo(px + TILE - 2, py + 2);
    g.lineTo(px + TILE - 2, py + 2 + len);
    g.moveTo(px + TILE - 2, py + TILE - 2 - len);
    g.lineTo(px + TILE - 2, py + TILE - 2);
    g.lineTo(px + TILE - 2 - len, py + TILE - 2);
    g.moveTo(px + 2 + len, py + TILE - 2);
    g.lineTo(px + 2, py + TILE - 2);
    g.lineTo(px + 2, py + TILE - 2 - len);
    g.stroke();
    g.restore();

    if (game.run.hit.progress > 0 && game.run.hit.x === cell.x && game.run.hit.y === cell.y) {
      const hardness = BLOCKS[id].hardness || 1;
      const frac = Math.min(1, game.run.hit.progress / hardness);
      g.fillStyle = 'rgba(242, 178, 74, 0.85)';
      g.fillRect(px + 4, py + TILE - 7, (TILE - 8) * frac, 3);
    }
  }

  function drawExplorer(game, exitFlash) {
    const b = game.player.body;
    const w = PLAYER.width * TILE;
    const h = PLAYER.height * TILE;
    const cx = Math.round((b.x + w / TILE / 2) * TILE - game.camera.x);
    const feet = Math.round((b.y + PLAYER.height) * TILE - game.camera.y);
    const face = b.facing >= 0 ? 1 : -1;
    const walk = Math.sin(b.walk) * (b.onGround ? 5 : 1.5);
    const cloak = '#35586b';
    const cloakDark = '#27414f';
    const trim = '#e8a44c';
    const skin = '#f0d3ad';

    g.save();
    g.translate(cx, feet);
    if (exitFlash > 0 && Math.floor(exitFlash * 20) % 2 === 0) g.globalAlpha = 0.55;

    // A soft shadow on the block beneath.
    g.fillStyle = 'rgba(0, 0, 0, 0.22)';
    g.beginPath();
    g.ellipse(0, 1, 13, 4, 0, 0, Math.PI * 2);
    g.fill();

    g.scale(face, 1);

    // Legs and boots.
    g.fillStyle = cloakDark;
    g.fillRect(-8, -16 + walk * 0.3, 7, 14);
    g.fillRect(2, -16 - walk * 0.3, 7, 14);
    g.fillStyle = '#1d2b33';
    g.fillRect(-9, -4 + walk * 0.3, 9, 4);
    g.fillRect(2, -4 - walk * 0.3, 9, 4);

    // The cloak, a little wider at the hem, flapping when airborne.
    const flap = b.onGround ? 0 : Math.sin(game.time * 9) * 3;
    g.beginPath();
    g.moveTo(-9, -42);
    g.quadraticCurveTo(-12 - flap, -28, -12 - flap * 1.4, -13);
    g.lineTo(10, -13);
    g.quadraticCurveTo(12 + flap, -28, 9, -42);
    g.closePath();
    g.fillStyle = cloak;
    g.fill();
    g.strokeStyle = cloakDark;
    g.lineWidth = 1.5;
    g.stroke();
    g.fillStyle = 'rgba(255, 255, 255, 0.08)';
    g.beginPath();
    g.moveTo(-6, -40);
    g.lineTo(-2, -40);
    g.lineTo(-6, -18);
    g.lineTo(-10, -18);
    g.closePath();
    g.fill();

    // Scarf and head under a hood.
    g.fillStyle = trim;
    g.fillRect(-8, -44, 16, 5);
    g.fillStyle = '#d18c39';
    g.fillRect(4, -42, 7, 3);
    g.fillStyle = cloakDark;
    g.beginPath();
    g.arc(0, -52, 10.5, Math.PI * 0.95, Math.PI * 2.05);
    g.fill();
    g.fillStyle = skin;
    g.beginPath();
    g.ellipse(1, -51, 7.6, 8.4, 0, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#23313b';
    g.fillRect(4, -53, 2.4, 3);
    g.fillStyle = 'rgba(0, 0, 0, 0.18)';
    g.fillRect(-4, -47, 10, 2);

    // The pick: hangs at rest, swings while a block is being mined.
    const mining = game.run.hit.progress > 0 || game.run.hit.cooldown > 0;
    const swing = mining ? -0.7 + Math.sin(game.time * 26) * 0.5 : 0.35;
    g.save();
    g.translate(8, -30);
    g.rotate(swing);
    g.fillStyle = '#7a5330';
    g.fillRect(-1.5, -2, 3, 22);
    g.fillStyle = '#c9d2db';
    g.beginPath();
    g.moveTo(-9, -4);
    g.lineTo(9, -4);
    g.lineTo(6, 2);
    g.lineTo(-6, 2);
    g.closePath();
    g.fill();
    g.restore();
    g.restore();
  }

  function drawDebris(state, camera) {
    for (const d of state.debris) {
      const px = d.x * TILE - camera.x;
      const py = d.y * TILE - camera.y;
      g.save();
      g.translate(px, py);
      g.rotate(d.rot);
      g.globalAlpha = Math.max(0, Math.min(1, d.life));
      g.fillStyle = d.color;
      g.fillRect(-d.size / 2, -d.size / 2, d.size, d.size * 0.8);
      g.restore();
    }
  }

  /** Slow motes of dust drifting up through the void, to give the sky some air. */
  function drawMotes(camera, time) {
    g.save();
    for (let i = 0; i < 34; i += 1) {
      const baseX = cellNoise(i, 2, 21) * 4200;
      const rise = (cellNoise(i, 6, 8) * 900 + time * (6 + cellNoise(i, 4, 3) * 10)) % 900;
      const x = baseX - camera.x * 0.6;
      const y = 240 + cellNoise(i, 8, 5) * 480 - rise * 0.35;
      if (x < -20 || x > VIEW.width + 20 || y < -20 || y > VIEW.height + 20) continue;
      const alpha = 0.06 + 0.16 * Math.abs(Math.sin(time * 0.7 + i));
      g.fillStyle = `rgba(180, 225, 235, ${alpha})`;
      const size = 1.5 + cellNoise(i, 1, 9) * 2.2;
      g.beginPath();
      g.arc(x, y, size, 0, Math.PI * 2);
      g.fill();
    }
    g.restore();
  }

  function drawPops(pops, camera) {
    for (const p of pops) {
      g.save();
      g.globalAlpha = Math.max(0, Math.min(1, p.life * 2));
      g.fillStyle = p.color;
      g.fillRect(p.x * TILE - camera.x, p.y * TILE - camera.y, p.size, p.size);
      g.restore();
    }
  }

  function drawWorld(game, time) {
    const { world, camera } = game;
    const x0 = Math.floor(camera.x / TILE) - 1;
    const y0 = Math.floor(camera.y / TILE) - 1;
    const x1 = x0 + VIEW.width / TILE + 3;
    const y1 = y0 + VIEW.height / TILE + 3;
    for (let y = y0; y <= y1; y += 1) {
      for (let x = x0; x <= x1; x += 1) {
        const id = world.get(x, y);
        if (id === AIR) continue;
        const cell = game.crumble.crackedAt(x, y);
        const off = cell ? shakeOffset(cell, time) : { x: 0, y: 0 };
        tile(x, y, id, Math.round(x * TILE - camera.x + off.x), Math.round(y * TILE - camera.y + off.y), world);
      }
    }
    drawBeams(world, camera);
    drawCracks(game.crumble.state, camera, time, world);
  }

  function scrim() {
    const gradient = g.createLinearGradient(0, VIEW.height - 190, 0, VIEW.height);
    gradient.addColorStop(0, 'rgba(5, 9, 16, 0)');
    gradient.addColorStop(1, 'rgba(5, 9, 16, 0.72)');
    g.fillStyle = gradient;
    g.fillRect(0, VIEW.height - 190, VIEW.width, 190);
  }

  function draw(game, ui) {
    const { run } = game;
    drawSky(g, game.camera, ui.time);
    g.save();
    g.translate(Math.sin(ui.time * 63) * game.camera.shake * 5, Math.cos(ui.time * 47) * game.camera.shake * 4);
    drawWorld(game, ui.time);
    drawMotes(game.camera, ui.time);
    drawPops(game.pops, game.camera);
    drawDebris(game.crumble.state, game.camera);
    if (run.mode === MODE_PLAY || run.mode === MODE_PAUSED) drawExplorer(game, run.invuln);
    g.restore();
    if (run.mode === MODE_PLAY) {
      drawAim(game, ui.mouse);
      scrim();
      drawHud(g, game, ui);
    } else if (run.mode === MODE_PAUSED) {
      scrim();
      drawHud(g, game, ui);
      drawWash(g, 0.5);
      drawPaused(g, game);
    } else if (run.mode === MODE_TITLE) {
      drawWash(g, 0.62);
      drawTitle(g, game, ui);
    } else if (run.mode === MODE_WON) {
      drawWash(g, 0.66);
      drawWin(g, game, ui);
    } else if (run.mode === MODE_LOST) {
      drawWash(g, 0.66);
      drawLost(g, game, ui);
    }
  }

  return { draw };
}
