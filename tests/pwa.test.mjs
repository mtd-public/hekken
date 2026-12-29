// node --test tests/pwa.test.mjs  -- the offline copy must match the files that are really there
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'fs'; import path from 'path'; import { files, source } from '../tools/build-sw.mjs'; import { ROSTER, STAGES, KENNEL } from '../js/data.js';
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..'), read = (f) => fs.readFileSync(path.join(root, f), 'utf8');
test('sw.js is up to date (run: node tools/build-sw.mjs)', () => assert.equal(read('sw.js'), source()));
test('everything the game loads is in the offline list', () => {
  const list = new Set(files()), need = new Set(); for (const f of list) if (/^js\/.*\.js$/.test(f)) for (const m of read(f).matchAll(/from '(\.[^']+)'/g)) need.add(path.posix.normalize(path.posix.join('js', m[1])));
  for (const m of read('index.html').matchAll(/(?:src|href)="(?!https?:|data:|#)([^"]+)"/g)) need.add(m[1].replace(/^\.\//, '')); for (const m of read('css/style.css').matchAll(/url\(["']?(?!data:)([^)"']+)/g)) need.add(path.posix.normalize(path.posix.join('css', m[1])));
  for (const { id } of ROSTER) for (const f of [`models/${id}.bin`, `art/face-${id}.webp`, `art/full-${id}.webp`]) need.add(f); for (const s of STAGES) need.add(`art/stage-${s.id}.webp`); need.add('audio/voice.mp3'); need.add('art/crowd.webp'); for (const n of ['barkworth', 'reginald', 'purr', ...KENNEL.map((k) => k + '-k')]) need.add(`models/${n}.bin`);
  for (const f of need) assert.ok(list.has(f), f + ' is missing from the offline list');
});
test('every announcer line, song and sound the game asks for exists', () => {
  const js = fs.readdirSync(path.join(root, 'js')).map((f) => read('js/' + f)).join('\n'), voice = read('js/voice.js'), audio = read('js/audio.js'), has = (k) => new RegExp(`\\b${k}: \\[`).test(voice);
  for (const m of js.matchAll(/audio\.say\('([a-z0-9]+)'[),]/g)) assert.ok(has(m[1]), 'voice ' + m[1]); for (const c of ROSTER) assert.ok(has(c.say), 'voice ' + c.say); for (const j of 'abc') for (let i = 1; i <= 10; i++) assert.ok(has(j + i), 'judge ' + j + i);
  for (const s of STAGES) assert.match(audio, new RegExp(`\\n  ${s.music}: \\{ bpm`), 'song ' + s.music); for (const m of js.matchAll(/(?:snd|play)\('([a-z]+)'/g)) assert.ok(audio.includes(`case '${m[1]}'`), 'sound ' + m[1]);
});
test('manifest is installable: relative start, standalone, icons exist at their stated size', () => {
  const m = JSON.parse(read('manifest.webmanifest')); assert.ok(m.name && m.short_name); assert.match(m.start_url, /^\.?\/?/); assert.ok(!/^\/|^http/.test(m.start_url)); assert.ok(['fullscreen', 'standalone'].includes(m.display)); const sizes = [];
  for (const i of m.icons) { const b = fs.readFileSync(path.join(root, i.src)); assert.equal(`${b.readUInt32BE(16)}x${b.readUInt32BE(20)}`, i.sizes); sizes.push(i.sizes); } assert.ok(sizes.includes('192x192') && sizes.includes('512x512') && m.icons.some((i) => /maskable/.test(i.purpose || '')));
});
