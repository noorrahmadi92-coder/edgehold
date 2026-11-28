// The sky the island floats in: a twilight gradient from night blue through a warm sunset band into
// the dark of the void, a low sun with its halo, seeded stars and slow drifting clouds. Everything
// here is background only (parallax, never solid) and drawn from code with no assets.
import { VIEW, PALETTE } from './config.js';
import { cellNoise } from './random.js';

const CLOUDS = [
  { x: 120, y: 132, w: 190, h: 26, speed: 5 },
  { x: 520, y: 96, w: 140, h: 20, speed: 3.4 },
  { x: 880, y: 178, w: 240, h: 30, speed: 6.2 },
  { x: 1280, y: 110, w: 160, h: 22, speed: 4.2 },
  { x: 1680, y: 196, w: 210, h: 28, speed: 5.4 },
  { x: 2060, y: 88, w: 120, h: 18, speed: 2.8 },
  { x: 2360, y: 154, w: 250, h: 34, speed: 6.8 },
  { x: 2820, y: 120, w: 170, h: 24, speed: 3.8 },
];

export function drawSky(g, camera, time) {
  const lift = (camera.y - 380) * 0.06;
  const sky = g.createLinearGradient(0, 0, 0, VIEW.height);
  sky.addColorStop(0, '#0a1424');
  sky.addColorStop(0.3, '#1b3750');
  sky.addColorStop(0.56, '#4c6874');
  sky.addColorStop(0.68, '#b97e58');
  sky.addColorStop(0.75, '#3a3f4b');
  sky.addColorStop(1, '#070b13');
  g.fillStyle = sky;
  g.fillRect(0, 0, VIEW.width, VIEW.height);

  // Stars, only in the high cold band, twinkling on their own clocks.
  for (let i = 0; i < 54; i += 1) {
    const sx = cellNoise(i, 3, 11) * VIEW.width - camera.x * 0.015;
    const sy = cellNoise(i, 9, 4) * VIEW.height * 0.34 + lift * 0.4;
    if (sx < -4 || sx > VIEW.width + 4) continue;
    const twinkle = 0.35 + 0.5 * Math.abs(Math.sin(time * (0.5 + cellNoise(i, 1, 7)) + i));
    g.fillStyle = `rgba(233, 240, 255, ${twinkle * 0.7})`;
    const size = 1 + Math.round(cellNoise(i, 5, 2) * 1.6);
    g.fillRect(sx, sy, size, size);
  }

  // The sun, low and warm, with a wide halo.
  const sunX = VIEW.width * 0.72 - camera.x * 0.05;
  const sunY = VIEW.height * 0.55 + lift;
  const halo = g.createRadialGradient(sunX, sunY, 10, sunX, sunY, 240);
  halo.addColorStop(0, 'rgba(255, 216, 160, 0.55)');
  halo.addColorStop(0.35, 'rgba(255, 180, 120, 0.18)');
  halo.addColorStop(1, 'rgba(255, 160, 110, 0)');
  g.fillStyle = halo;
  g.beginPath();
  g.arc(sunX, sunY, 240, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#ffd9a1';
  g.beginPath();
  g.arc(sunX, sunY, 44, 0, Math.PI * 2);
  g.fill();

  // Clouds drift slowly and parallax with the camera.
  g.fillStyle = 'rgba(233, 224, 210, 0.11)';
  for (const cloud of CLOUDS) {
    const span = 3200;
    let cx = ((cloud.x + time * cloud.speed - camera.x * 0.22) % span + span) % span - 320;
    const cy = cloud.y + lift * 0.6;
    g.beginPath();
    g.roundRect(cx, cy, cloud.w, cloud.h, cloud.h / 2);
    g.fill();
    g.beginPath();
    g.roundRect(cx + cloud.w * 0.22, cy - cloud.h * 0.7, cloud.w * 0.46, cloud.h, cloud.h / 2);
    g.fill();
  }

  // A soft vignette pulls the eye to the middle of the frame.
  const vignette = g.createRadialGradient(VIEW.width / 2, VIEW.height * 0.48, VIEW.height * 0.34, VIEW.width / 2, VIEW.height * 0.48, VIEW.height * 0.92);
  vignette.addColorStop(0, 'rgba(0,0,0,0)');
  vignette.addColorStop(1, 'rgba(3, 6, 12, 0.55)');
  g.fillStyle = vignette;
  g.fillRect(0, 0, VIEW.width, VIEW.height);
}

/** A soft dark wash for the title, win and game-over screens. */
export function drawWash(g, alpha = 0.55) {
  const wash = g.createLinearGradient(0, 0, 0, VIEW.height);
  wash.addColorStop(0, `rgba(5, 9, 16, ${alpha * 0.92})`);
  wash.addColorStop(0.6, `rgba(5, 9, 16, ${alpha})`);
  wash.addColorStop(1, `rgba(5, 9, 16, ${Math.min(1, alpha + 0.2)})`);
  g.fillStyle = wash;
  g.fillRect(0, 0, VIEW.width, VIEW.height);
}

/** A thin amber rule used under headings. */
export function drawRule(g, cx, y, width) {
  g.fillStyle = PALETTE.accent;
  g.fillRect(cx - width / 2, y, width, 2);
}
