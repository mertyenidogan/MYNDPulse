// Derleme sonrası: service worker'a dosya listesini ve sürümü yazar.
import { createHash } from 'node:crypto';
import { cpSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
const kok = 'dist'; cpSync('kopru/kopru.mjs', join(kok, 'kopru', 'kopru.mjs')); // Ayarlar'dan indirilen köprü
const gez = (d) => readdirSync(d).flatMap((f) => { const p = join(d, f); return statSync(p).isDirectory() ? gez(p) : [p]; });
const l = gez(kok).map((p) => relative(kok, p).split(sep).join('/')).filter((p) => !/^(sw\.js|index\.html)$/.test(p) && !/\.map$/.test(p)).sort();
const h = createHash('sha256'); for (const p of [...l, 'index.html']) h.update(p).update(readFileSync(join(kok, p)));
const yol = join(kok, 'sw.js'); writeFileSync(yol, readFileSync(yol, 'utf8').replace('__YAPI__', h.digest('hex').slice(0, 12)).replace('/*__LISTE__*/', ['./', ...l.map((p) => './' + p)].map((p) => JSON.stringify(p)).join(', ')));
console.log(`service worker: ${l.length + 1} dosya`);
