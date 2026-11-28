// Development check, not part of the entry: reads each screenshots/*.jpg's pixel size from its JPEG
// header and its byte size, and checks the intake caps (long side <= 1280, short side >= 480,
// each file <= 262144 bytes, 3 to 4 images).
//   node tools/image-check.mjs
import { readdirSync, readFileSync, statSync } from 'node:fs';

const dir = 'screenshots';
const files = readdirSync(dir).filter((f) => f.toLowerCase().endsWith('.jpg')).sort();
let failures = 0;

function sizeOf(buffer) {
  let i = 2;
  while (i < buffer.length) {
    if (buffer[i] !== 0xff) {
      i += 1;
      continue;
    }
    const marker = buffer[i + 1];
    if (marker === 0xd8 || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) {
      i += 2;
      continue;
    }
    const length = buffer.readUInt16BE(i + 2);
    const isSof = marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc;
    if (isSof) return { height: buffer.readUInt16BE(i + 5), width: buffer.readUInt16BE(i + 7) };
    i += 2 + length;
  }
  return null;
}

if (files.length < 3 || files.length > 4) {
  failures += 1;
  console.log(`FAIL screenshots: want 3 or 4 images, found ${files.length}`);
}
for (const file of files) {
  const path = `${dir}/${file}`;
  const buffer = readFileSync(path);
  const bytes = statSync(path).size;
  const size = sizeOf(buffer);
  if (!size) {
    failures += 1;
    console.log(`FAIL ${file}: not a readable JPEG`);
    continue;
  }
  const long = Math.max(size.width, size.height);
  const short = Math.min(size.width, size.height);
  const ok = long <= 1280 && short >= 480 && bytes <= 262144;
  if (!ok) failures += 1;
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${file}: ${size.width}x${size.height}, ${bytes} bytes`);
}
if (files[0] !== '1-start.jpg') {
  failures += 1;
  console.log(`FAIL cover: first image by name is ${files[0]}, want 1-start.jpg`);
}
console.log(failures === 0 ? '\nscreenshots within caps' : `\n${failures} screenshot problem(s)`);
process.exit(failures === 0 ? 0 : 1);
