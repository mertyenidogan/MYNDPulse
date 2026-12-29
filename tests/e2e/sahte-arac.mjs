#!/usr/bin/env node
/** Köprü testinde Claude Code ve Codex CLI yerine geçer: aynı bağımsız değişkenleri alır, aynı biçimde yazar. */
import assert from 'node:assert/strict';
import { readFileSync, statSync } from 'node:fs';
import { AI_YANIT } from './sahte.mjs';
const A = process.argv.slice(2), yaz = (o) => process.stdout.write(JSON.stringify(o) + '\n');
if (A.join(' ') === 'auth status') process.exit(0);
if (A.join(' ') === 'login status') process.exit(process.env.SAHTE_CODEX_GIRIS === '0' ? 1 : 0);
const istem = readFileSync(0, 'utf8'); assert.ok(statSync('eskiz.png').size > 1000, 'görsel klasörde'); assert.match(istem, /mimarsın/); assert.ok(!process.env.ANTHROPIC_API_KEY, 'API anahtarı araca geçmez');
await new Promise((r) => setTimeout(r, 250));
if (/HATA VER/.test(istem)) { if (A[0] === 'exec') yaz({ type: 'turn.failed', error: { message: 'Kota doldu.' } }); else yaz({ type: 'result', subtype: 'success', is_error: true, result: 'Not logged in · Please run /login' }); process.exit(1); }
const t = AI_YANIT('yok');
if (A[0] === 'exec') { assert.deepEqual(A.slice(0, 3), ['exec', '--image', 'eskiz.png']); assert.ok(A.includes('read-only')); process.stderr.write('Reading prompt from stdin...\n'); yaz({ type: 'thread.started', thread_id: 'x' }); yaz({ type: 'item.completed', item: { id: 'i', type: 'reasoning', text: 'düşünce' } }); yaz({ type: 'item.completed', item: { id: 'j', type: 'agent_message', text: t } }); yaz({ type: 'turn.completed', usage: {} }); }
else { assert.equal(A[0], '-p'); assert.equal(A[A.indexOf('--tools') + 1], 'Read'); yaz({ type: 'system', subtype: 'init' }); yaz({ type: 'stream_event', event: { type: 'message_start' } }); for (let i = 0; i < t.length; i += 400) yaz({ type: 'stream_event', event: { type: 'content_block_delta', delta: { type: 'text_delta', text: t.slice(i, i + 400) } } }); yaz({ type: 'result', subtype: 'success', is_error: false, result: t }); }
