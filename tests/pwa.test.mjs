// node --test tests/pwa.test.mjs  -- the offline copy must match the files that are really there
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'fs'; import path from 'path'; import { files, source } from '../tools/build-sw.mjs';
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..'), read = (f) => fs.readFileSync(path.join(root, f), 'utf8');
test('sw.js is up to date (run: node tools/build-sw.mjs)', () => assert.equal(read('sw.js'), source()));
test('everything the game loads is in the offline list', () => {
  const list = new Set(files()), need = new Set(); for (const f of list) if (/^js\/.*\.js$/.test(f)) for (const m of read(f).matchAll(/from '(\.[^']+)'/g)) need.add(path.posix.normalize(path.posix.join('js', m[1])));
  for (const m of read('index.html').matchAll(/(?:src|href)="(?!https?:|data:|#)([^"]+)"/g)) need.add(m[1].replace(/^\.\//, '')); for (const m of read('css/style.css').matchAll(/url\(["']?(?!data:)([^)"']+)/g)) need.add(path.posix.normalize(path.posix.join('css', m[1])));
  for (const id of ['kazoomi', 'pawl', 'subwoofer', 'scorgion', 'woof', 'swe']) for (const f of [`models/${id}.bin`, `art/face-${id}.webp`, `art/full-${id}.webp`]) need.add(f); for (const s of ['garden', 'tub', 'office']) need.add(`art/stage-${s}.webp`); need.add('audio/voice.mp3');
  for (const f of need) assert.ok(list.has(f), f + ' is missing from the offline list');
});
test('manifest is installable: relative start, standalone, icons exist at their stated size', () => {
  const m = JSON.parse(read('manifest.webmanifest')); assert.ok(m.name && m.short_name); assert.match(m.start_url, /^\.?\/?/); assert.ok(!/^\/|^http/.test(m.start_url)); assert.ok(['fullscreen', 'standalone'].includes(m.display)); const sizes = [];
  for (const i of m.icons) { const b = fs.readFileSync(path.join(root, i.src)); assert.equal(`${b.readUInt32BE(16)}x${b.readUInt32BE(20)}`, i.sizes); sizes.push(i.sizes); } assert.ok(sizes.includes('192x192') && sizes.includes('512x512') && m.icons.some((i) => /maskable/.test(i.purpose || '')));
});
