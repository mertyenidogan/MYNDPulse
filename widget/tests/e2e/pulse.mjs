/**
 * Pulse bağlantısını Google'ın yerel benzeticisinde dener: giriş, yetki, yazma, aynı anda iki yerden değişiklik, internetsiz açılış.
 * Canlı Pulse'a dokunmaz. Çalıştırma (Java 25 ve firebase-tools ister), tests/e2e/emulator içinde:
 *   npx firebase-tools emulators:exec --project demo-pulse --only auth,firestore "node ../pulse.mjs"
 */
import assert from 'node:assert/strict';
import { mkdirSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { initializeApp } from 'firebase/app';
import { connectAuthEmulator, getAuth, GoogleAuthProvider, signInWithCredential } from 'firebase/auth';
import { connectFirestoreEmulator, doc, getDoc, initializeFirestore, runTransaction, terminate } from 'firebase/firestore';
import { sun } from './ortak.mjs';
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT ?? 'playwright');
const E = dirname(fileURLToPath(import.meta.url)), SS = join(E, 'cikti'), DIST = join(E, '..', '..', 'dist'), AUTH = 'http://127.0.0.1:9099', FS = '127.0.0.1:8085', KOK = `http://${FS}/v1/projects/demo-pulse/databases/(default)/documents/`; mkdirSync(SS, { recursive: true });
const gun = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const deger = (v) => v === null ? { nullValue: null } : Array.isArray(v) ? { arrayValue: { values: v.map(deger) } } : typeof v === 'object' ? { mapValue: { fields: Object.fromEntries(Object.entries(v).map(([k, x]) => [k, deger(x)])) } } : typeof v === 'boolean' ? { booleanValue: v } : typeof v === 'number' ? { integerValue: String(v) } : { stringValue: v };
const koy = async (yol, v) => { const y = await fetch(KOK + yol, { method: 'PATCH', headers: { authorization: 'Bearer owner', 'content-type': 'application/json' }, body: JSON.stringify({ fields: deger(v).mapValue.fields }) }); assert.equal(y.status, 200, await y.text()); };
const g = (id, text, n, ek = {}) => ({ id, text, isCompleted: false, subTasks: [], assignee: 'Deniz Örnek', startDate: gun(-9), deadline: gun(n), ...ek });
await koy('projects/a', { name: 'Sahil Konutları', projectCode: '101_SHL', phase: 'const-docs', deadline: gun(4), progress: 0, client: 'Örnek İşveren', objectives: [g('1', 'Kat planlarını yayınla', 0, { renk: 'x' }), g('2', 'Cephe', 1, { assignee: 'Ece Örnek', subTasks: [g('21', 'Cephe malzemesi', 1)] }), g('3', 'Ece’nin işi', 0, { assignee: 'Ece Örnek' })], meetings: [{ id: 'm1', title: 'Görüşme', startAt: new Date(new Date().setHours(23, 0, 0, 0)).toISOString(), durationMins: 30, participantsUsers: ['Deniz Örnek'] }] });
await koy('projects/kilitli', { name: 'Kilitli', projectCode: '102_KLT', objectives: [g('9', 'Kilitli iş', 0)] });
await koy('settings/team', { members: [{ name: 'Deniz Örnek', email: 'deniz@ornek.example', role: 'editor' }, { name: 'Ece Örnek', email: 'ece@ornek.example', role: 'editor' }] });
await koy('settings/config', { phases: [{ id: 'const-docs', label: 'Uygulama (özel ad)' }] });

const ayar = { firebase: { apiKey: 'deneme', projectId: 'demo-pulse', authDomain: 'demo-pulse.firebaseapp.com' }, yoneticiler: [], emulator: { auth: AUTH, firestore: FS } }, csp = (s) => s.replace("connect-src 'self'", "connect-src 'self' http://127.0.0.1:*");
const { adres, kapat } = await sun(DIST, { 'pulse-ayar.json': JSON.stringify(ayar), 'index.html': csp(readFileSync(join(DIST, 'index.html'), 'utf8')) }), b = await chromium.launch(), hata = [];
const kimlik = (sub, name, email) => JSON.stringify({ sub, name, email, email_verified: true });
/** Windows programının yerine geçer: sayfanın isteklerini kaydeder, girişte kimlik yollar */
const kabuk = (kim) => { const l = []; window.__istek = []; window.__olay = (o) => l.forEach((f) => f({ data: o })); window.chrome = { ...window.chrome, webview: { addEventListener: (_, f) => l.push(f), postMessage: (s) => { const m = JSON.parse(s); window.__istek.push(m); setTimeout(() => { window.__olay({ n: m.n, ok: m.is === 'basla' ? { mod: 'normal', kapsam: 'ben', en: 1400, boy: 1000, sunucu: null } : null }); if (m.is === 'giris') window.__olay({ olay: 'kimlik', idToken: kim }); }, 5); } } }; };
const ac = async (c, kim) => { const p = await c.newPage(); p.on('pageerror', (e) => hata.push(String(e))); await p.addInitScript(kabuk, kim); await p.goto(adres); await p.waitForSelector('.w'); return p; };
const okuYol = async (yol) => { const y = await (await fetch(KOK + yol, { headers: { authorization: 'Bearer owner' } })).json(), c = (v) => 'mapValue' in v ? Object.fromEntries(Object.entries(v.mapValue.fields ?? {}).map(([k, x]) => [k, c(x)])) : 'arrayValue' in v ? (v.arrayValue.values ?? []).map(c) : 'integerValue' in v ? +v.integerValue : Object.values(v)[0]; return c({ mapValue: y }); }, oku = () => okuYol('projects/a');
let kisiselYol = ''; const kisisel = async () => { kisiselYol ||= 'personal_data/' + (await (await fetch(KOK + 'personal_data?pageSize=5', { headers: { authorization: 'Bearer owner' } })).json()).documents[0].name.split('/').pop(); return okuYol(kisiselYol); };
const bekle = async (ne, f, sure = 8000) => { const t = Date.now(); let son; for (;;) { try { son = await f(); if (son) return son; } catch (e) { son = e; } if (Date.now() - t > sure) throw new Error(`${ne} olmadı: ${son}`); await new Promise((r) => setTimeout(r, 60)); } };
let n = 0; const dene = async (ad, f) => { await f(); console.log(`  ✓ ${ad}`); n++; };
try {
  const c = await b.newContext({ viewport: { width: 380, height: 1000 } }); c.setDefaultTimeout(9000); const p = await ac(c, kimlik('u1', 'Deniz Örnek', 'deniz@ornek.example')), is = (t) => p.locator('.liste li', { hasText: t }), tik = (t) => is(t).getByRole('button', { name: /^(Tamamla|Yeniden)/ });
  await dene('giriş: kimlik gelince işler dolar, yalnız benim işlerim', async () => { await p.getByRole('button', { name: 'Google ile giriş yap' }).click(); await is('Kat planlarını yayınla').waitFor(); assert.equal(await is('Ece’nin işi').count(), 0); assert.equal(await is('Cephe malzemesi').count(), 1); assert.match(await p.locator('.w').innerText(), /Görüşme/); });
  await dene('ekle: Pulse’ın görev biçiminde yazılır, öbür alanlar kalır', async () => {
    await p.locator('#yeni').fill('Mahal listesi #shl yarın 15:00'); await p.keyboard.press('Enter');
    const d = await bekle('ekleme', async () => { const d = await oku(); return d.objectives.length === 4 && d; }), y = d.objectives[3]; assert.deepEqual([y.text, y.assignee, y.deadline, y.endDate, y.startDate, y.isCompleted, y.subTasks, y.passiveAssignees, typeof y.id], ['Mahal listesi', 'Deniz Örnek', gun(1), gun(1), gun(0), false, [], [], 'string']); assert.deepEqual((await kisisel()).plan[`t|a|${y.id}`], { d: gun(1), h: 15 }); assert.deepEqual([d.objectives[0].renk, d.client, d.lastEditedBy], ['x', 'Örnek İşveren', 'Deniz Örnek']); assert.ok(d.updatedAt > '2026');
  });
  await dene('tamamla ve geri al: ilerleme Pulse gibi hesaplanır', async () => {
    await tik('Kat planlarını').click(); await bekle('tamamlama', async () => { const d = await oku(); return d.objectives[0].isCompleted === true && d.progress === 25; }); const geri = p.getByRole('button', { name: 'Geri al' }); await bekle('geri al düğmesi', () => geri.isEnabled()); await geri.click(); await bekle('geri alma', async () => { const d = await oku(); return d.objectives[0].isCompleted === false && d.progress === 0; });
  });
  await dene('alt görev: üst görev bozulmadan tamamlanır', async () => { await tik('Cephe malzemesi').click(); await bekle('alt görev', async () => { const d = await oku(); return d.objectives[1].subTasks[0].isCompleted === true && d.objectives[1].isCompleted === false && d.progress === 25; }); });
  await dene('aynı anda başka bilgisayardan 12 görev eklenirken widget 4 değişiklik yapar: hiçbiri kaybolmaz', async () => {
    const app = initializeApp(ayar.firebase), au = getAuth(app); connectAuthEmulator(au, AUTH, { disableWarnings: true }); const db = initializeFirestore(app, {}); connectFirestoreEmulator(db, '127.0.0.1', 8085); await signInWithCredential(au, GoogleAuthProvider.credential(kimlik('u2', 'Ece Örnek', 'ece@ornek.example')));
    const obur = (async () => { for (let i = 0; i < 12; i++) await runTransaction(db, async (t) => { const r = doc(db, 'projects', 'a'), d = (await t.get(r)).data(); t.update(r, { objectives: [...d.objectives, g('e' + i, 'Ece ' + i, 2, { assignee: 'Ece Örnek' })] }); }); })();
    for (const t of ['Bir', 'İki', 'Üç']) { await p.locator('#yeni').fill(`${t} #shl`); await p.keyboard.press('Enter'); } await tik('Kat planlarını').click(); await obur;
    const d = await bekle('birleşme', async () => { const d = (await getDoc(doc(db, 'projects', 'a'))).data(); return d.objectives.length === 19 && d.objectives[0].isCompleted && d; }, 15000); assert.equal(new Set(d.objectives.map((o) => o.id)).size, 19); await terminate(db);
  });
  await dene('başka yerde değişen iş widget’ta kendiliğinden görünür', async () => { const d = await oku(); d.objectives.find((o) => o.id === '3').assignee = 'Deniz Örnek'; await koy('projects/a', d); await is('Ece’nin işi').waitFor(); });
  await dene('ertele, sil, geri al', async () => {
    await is('Ece’nin işi').locator('.is').click(); await p.getByRole('button', { name: 'Yarına al' }).click(); await bekle('erteleme', async () => (await oku()).objectives.find((o) => o.id === '3').deadline === gun(1));
    const sira = (await oku()).objectives.findIndex((o) => o.id === '3'); await is('Ece’nin işi').locator('.is').click(); await p.getByRole('button', { name: /^Sil/ }).click(); await bekle('silme', async () => !(await oku()).objectives.some((o) => o.id === '3')); const geri = p.getByRole('button', { name: 'Geri al' }); await bekle('geri al düğmesi', () => geri.isEnabled()); await geri.click(); await bekle('yerine dönme', async () => (await oku()).objectives.findIndex((o) => o.id === '3') === sira);
  });
  await dene('Pulse izin vermezse iş eski hâline döner ve söylenir', async () => { await tik('Kilitli iş').click(); await p.getByText('Pulse bu değişikliğe izin vermedi.').waitFor(); await bekle('eski hâl', async () => (await is('Kilitli iş').locator('.bitti').count()) === 0); });
  await dene('kişisel iş ajandasıyla yazılır, notlar kalır; ertelenince ikisi birden değişir', async () => {
    const once = await kisisel(); await koy(kisiselYol, { ...once, notes: 'notlarım', focus: { d: gun(0), k: [] } }); await p.locator('#yeni').fill('Evrak listesi 14:30'); await p.keyboard.press('Enter'); await is('Evrak listesi').waitFor();
    const k = await bekle('kişisel kayıt', async () => { const k = await kisisel(); return k.todos.length === 1 && k; }), t = k.todos[0]; assert.deepEqual([t.text, t.remindAt, t.plannedDate, t.isCompleted, typeof t.createdAt], ['Evrak listesi', '14:30', gun(0), false, 'number']); assert.deepEqual([k.plan['d|' + t.id], k.notes, k.focus.d], [{ d: gun(0), h: 14 }, 'notlarım', gun(0)]);
    await is('Evrak listesi').locator('.is').click(); await p.getByRole('button', { name: 'Yarına al' }).click(); await bekle('erteleme', async () => { const y = await kisisel(); return y.todos[0].plannedDate === gun(1) && y.plan['d|' + t.id].d === gun(1); });
  });
  await dene('Pulse’ta bugüne alınan görev bugün görünür; yarına almak son tarihi değiştirmez', async () => {
    const d = await oku(); d.objectives.push(g('u', 'Uzak teslim', 40)); await koy('projects/a', d); const k = await kisisel(); await koy(kisiselYol, { ...k, plan: { ...k.plan, 't|a|u': { d: gun(0), h: 11 } } });
    const bugun = p.locator('.grup', { has: p.getByRole('heading', { name: 'Bugün', exact: true }) }); await bugun.locator('li', { hasText: 'Uzak teslim' }).filter({ hasText: '11:00' }).waitFor(); await is('Uzak teslim').locator('.is').click(); await p.getByRole('button', { name: 'Yarına al' }).click();
    await bekle('ajanda', async () => (await kisisel()).plan['t|a|u'].d === gun(1)); assert.equal((await oku()).objectives.find((o) => o.id === 'u').deadline, gun(40));
  });
  await dene('ekip bugün: Pulse’taki ekipten, kendi işlerim dışında', async () => { const e = p.locator('.ekipte li'); assert.equal(await e.count(), 1); assert.match(await e.innerText(), /^Ece\s/); });
  await dene('başkasının görevi tamamlanamaz (Pulse’taki kural)', async () => { await p.evaluate(() => window.__olay({ olay: 'kapsam', kapsam: 'ekip' })); const t = is('Ece 1').first().getByRole('button', { name: /^Tamamla/ }); await t.waitFor(); assert.ok(await t.isDisabled()); await p.evaluate(() => window.__olay({ olay: 'kapsam', kapsam: 'ben' })); });
  await dene('internet kesilince değişiklik kabul edilmez, liste durur', async () => { await c.setOffline(true); await tik('Evrak listesi').click(); await p.getByText('İnternet yok, değişiklik kaydedilmedi.').waitFor(); assert.equal(await is('Evrak listesi').count(), 1); await c.setOffline(false); });
  await dene('yeniden açılınca giriş istemez', async () => { await p.reload(); await is('Mahal listesi').waitFor(); assert.equal(await p.getByRole('button', { name: 'Google ile giriş yap' }).count(), 0); assert.equal(await p.getByText('İnternet yok').count(), 0); await p.screenshot({ path: join(SS, 'pulse-normal.png') }); });
  await dene('hesaptan çıkınca giriş ekranı gelir', async () => { await p.evaluate(() => window.__olay({ olay: 'cikis' })); await p.getByRole('button', { name: 'Google ile giriş yap' }).waitFor(); });
  await dene('ekipte olmayan hesap yalnız görüntüler', async () => { const m = await ac(await b.newContext(), kimlik('u3', 'Yabancı', 'yabanci@ornek.example')); await m.getByRole('button', { name: 'Google ile giriş yap' }).click(); await m.getByText('yalnız görüntüleyebiliyor').waitFor(); assert.equal(await m.locator('#yeni').count(), 0); });
  assert.deepEqual(hata, []); console.log(`${n} deneme geçti`);
} finally { await b.close(); kapat(); }
