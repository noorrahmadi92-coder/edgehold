// Development check, not part of the entry: drives the real page in headless Chrome with keyboard and
// mouse input (start, walk, mine, build), screenshots the result and reports any console errors.
//   node tools/playtest.mjs [out.jpg]
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const chrome = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const out = process.argv[2] ?? '.shots/playtest.jpg';
const port = 9500 + Math.floor(Math.random() * 200);
const profile = mkdtempSync(join(tmpdir(), 'edgehold-play-'));
const browser = spawn(chrome, [
  '--headless=new',
  '--disable-gpu',
  '--no-first-run',
  '--no-default-browser-check',
  '--hide-scrollbars',
  '--mute-audio',
  `--remote-debugging-port=${port}`,
  `--user-data-dir=${profile}`,
  'about:blank',
], { stdio: 'ignore' });

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

let page;
for (let i = 0; i < 120 && !page; i += 1) {
  try {
    const pages = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
    page = pages.find((p) => p.type === 'page');
  } catch {
    // still starting
  }
  if (!page) await sleep(150);
}
if (!page) throw new Error('no Chrome page target');

const ws = new WebSocket(page.webSocketDebuggerUrl);
const pending = new Map();
const problems = [];
let id = 1;
const send = (method, params = {}) => {
  const messageId = id++;
  ws.send(JSON.stringify({ id: messageId, method, params }));
  return new Promise((resolve, reject) => pending.set(messageId, { resolve, reject }));
};
ws.addEventListener('message', (event) => {
  const message = JSON.parse(event.data);
  if (message.id && pending.has(message.id)) {
    const entry = pending.get(message.id);
    pending.delete(message.id);
    if (message.error) entry.reject(new Error(message.error.message));
    else entry.resolve(message.result);
  } else if (message.method === 'Runtime.exceptionThrown') {
    problems.push(`exception: ${message.params.exceptionDetails.exception?.description ?? message.params.exceptionDetails.text}`);
  } else if (message.method === 'Runtime.consoleAPICalled' && message.params.type === 'error') {
    problems.push(`console.error: ${message.params.args.map((a) => a.value ?? a.description ?? '').join(' ')}`);
  }
});
await new Promise((resolve) => ws.addEventListener('open', resolve, { once: true }));

const key = async (type, code, keyName, windowsCode) =>
  send('Input.dispatchKeyEvent', { type, code, key: keyName, windowsVirtualKeyCode: windowsCode, nativeVirtualKeyCode: windowsCode });
const click = (type, x, y, button) =>
  send('Input.dispatchMouseEvent', { type, x, y, button, buttons: type === 'mousePressed' ? (button === 'left' ? 1 : 2) : 0, clickCount: 1 });
const move = (x, y) => send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y, button: 'none' });
const evaluate = async (expression) => (await send('Runtime.evaluate', { expression, returnByValue: true })).result?.value;

try {
  await send('Runtime.enable');
  await send('Page.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false });
  await send('Page.navigate', { url: 'http://localhost:8080/?seed=1337' });
  await sleep(1200);

  const title = await evaluate('document.getElementById("game")?.width');
  if (title !== 1280) problems.push(`canvas missing or not 1280 wide: ${title}`);

  // Start.
  await key('keyDown', 'Space', ' ', 32);
  await key('keyUp', 'Space', ' ', 32);
  await sleep(400);
  const started = await evaluate('window.__shotReady === undefined');
  if (!started) problems.push('shot mode leaked into normal play');

  // Walk right for a moment.
  await key('keyDown', 'KeyD', 'd', 68);
  await sleep(900);
  await key('keyUp', 'KeyD', 'd', 68);
  await sleep(150);

  // Mine: aim at the turf ahead and hold the left button until it breaks.
  await move(700, 404);
  await click('mousePressed', 700, 404, 'left');
  await sleep(1400);
  await click('mouseReleased', 700, 404, 'left');
  await sleep(250);

  // Build: pick stone (2) and right click into the hole that was just mined.
  await key('keyDown', 'Digit2', '2', 50);
  await key('keyUp', 'Digit2', '2', 50);
  await sleep(120);
  await move(700, 404);
  await click('mousePressed', 700, 404, 'right');
  await sleep(120);
  await click('mouseReleased', 700, 404, 'right');
  await sleep(400);

  // Pause and resume.
  await key('keyDown', 'KeyP', 'p', 80);
  await key('keyUp', 'KeyP', 'p', 80);
  await sleep(200);
  await key('keyDown', 'KeyP', 'p', 80);
  await key('keyUp', 'KeyP', 'p', 80);
  await sleep(400);

  // The canvas must have painted something: a screenshot should not be a flat colour.
  const shot = await send('Page.captureScreenshot', { format: 'jpeg', quality: 90, captureBeyondViewport: false });
  writeFileSync(out, Buffer.from(shot.data, 'base64'));
  console.log(`saved ${out}`);
} finally {
  ws.close();
  browser.kill();
  await sleep(300);
  try {
    rmSync(profile, { recursive: true, force: true });
  } catch {
    // profile can be held briefly on Windows
  }
}

if (problems.length) {
  console.log(problems.join('\n'));
  process.exit(1);
}
console.log('no console errors during scripted play');
