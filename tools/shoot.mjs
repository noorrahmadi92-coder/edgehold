// Development helper, not part of the entry: opens a page of the local server in headless Chrome,
// waits for window.__shotReady, saves a 1280x720 JPEG and prints every console error or exception.
//   node tools/shoot.mjs <url> <out.jpg> [timeoutSeconds]
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const chrome = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const url = process.argv[2];
const out = process.argv[3];
const timeout = Number(process.argv[4] ?? 20);
const port = 9300 + Math.floor(Math.random() * 200);
const profile = mkdtempSync(join(tmpdir(), 'edgehold-shot-'));

if (!url || !out) {
  console.error('usage: node tools/shoot.mjs <url> <out.jpg> [timeoutSeconds]');
  process.exit(2);
}

const browser = spawn(chrome, [
  '--headless=new',
  '--disable-gpu',
  '--no-first-run',
  '--no-default-browser-check',
  '--disable-extensions',
  '--hide-scrollbars',
  '--mute-audio',
  `--remote-debugging-port=${port}`,
  `--user-data-dir=${profile}`,
  'about:blank',
], { stdio: 'ignore' });

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function target() {
  const started = Date.now();
  while (Date.now() - started < 20000) {
    try {
      const pages = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
      const page = pages.find((p) => p.type === 'page');
      if (page) return page;
    } catch {
      // Chrome is still coming up.
    }
    await sleep(150);
  }
  throw new Error('Chrome did not expose a page target');
}

const page = await target();
const ws = new WebSocket(page.webSocketDebuggerUrl);
const pending = new Map();
const problems = [];
let nextId = 1;

function send(method, params = {}) {
  const id = nextId++;
  ws.send(JSON.stringify({ id, method, params }));
  return new Promise((resolve, reject) => pending.set(id, { resolve, reject }));
}

ws.addEventListener('message', (event) => {
  const message = JSON.parse(event.data);
  if (message.id && pending.has(message.id)) {
    const { resolve, reject } = pending.get(message.id);
    pending.delete(message.id);
    if (message.error) reject(new Error(`${message.error.message} (${message.error.code})`));
    else resolve(message.result);
    return;
  }
  if (message.method === 'Runtime.exceptionThrown') {
    problems.push(`exception: ${message.params.exceptionDetails.exception?.description ?? message.params.exceptionDetails.text}`);
  }
  if (message.method === 'Runtime.consoleAPICalled' && ['error', 'warning'].includes(message.params.type)) {
    problems.push(`console.${message.params.type}: ${message.params.args.map((a) => a.value ?? a.description ?? '').join(' ')}`);
  }
  if (message.method === 'Log.entryAdded' && ['error', 'warning'].includes(message.params.entry.level)) {
    problems.push(`log.${message.params.entry.level}: ${message.params.entry.text} ${message.params.entry.url ?? ''}`);
  }
});

await new Promise((resolve, reject) => {
  ws.addEventListener('open', resolve, { once: true });
  ws.addEventListener('error', reject, { once: true });
});

try {
  await send('Runtime.enable');
  await send('Log.enable');
  await send('Page.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false });
  await send('Page.navigate', { url });

  const started = Date.now();
  let ready = false;
  while (Date.now() - started < timeout * 1000) {
    const result = await send('Runtime.evaluate', { expression: 'window.__shotReady === true', returnByValue: true });
    if (result.result?.value === true) {
      ready = true;
      break;
    }
    await sleep(120);
  }
  if (!ready) problems.push(`timed out after ${timeout}s waiting for window.__shotReady`);
  await sleep(250);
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
    // Windows can hold the profile briefly; harmless.
  }
}

if (problems.length) {
  console.log(problems.join('\n'));
  process.exit(1);
}
