#!/usr/bin/env node
/** Köprü testinde Claude Code yerine geçer: aynı bağımsız değişkenleri alır, aynı biçimde yazar. */
import assert from 'node:assert/strict';
import { readFileSync, statSync } from 'node:fs';
import { AI_YANIT } from './sahte.mjs';
const A = process.argv.slice(2), yaz = (o) => process.stdout.write(JSON.stringify(o) + '\n');
if (A.join(' ') === 'auth status') process.exit(0);
const istem = readFileSync(0, 'utf8'); assert.ok(statSync('eskiz.png').size > 1000, 'görsel klasörde'); assert.match(istem, /mimarsın/); assert.ok(!process.env.ANTHROPIC_API_KEY, 'API anahtarı araca geçmez');
await new Promise((r) => setTimeout(r, 250));
if (/HATA VER/.test(istem)) { yaz({ type: 'result', subtype: 'success', is_error: true, result: /KOTA/.test(istem) ? 'Kota doldu.' : 'Not logged in · Please run /login' }); process.exit(1); }
const t = AI_YANIT('yok');
assert.equal(A[0], '-p'); assert.equal(A[A.indexOf('--tools') + 1], 'Read'); yaz({ type: 'system', subtype: 'init' }); yaz({ type: 'stream_event', event: { type: 'message_start' } }); for (let i = 0; i < t.length; i += 400) yaz({ type: 'stream_event', event: { type: 'content_block_delta', delta: { type: 'text_delta', text: t.slice(i, i + 400) } } }); yaz({ type: 'result', subtype: 'success', is_error: false, result: t });
