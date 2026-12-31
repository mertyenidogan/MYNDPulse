import { describe, expect, it } from 'vitest';
import { aksamMi, bildirimler, ekipBugun, gunlukIsle, type Gunluk } from '../../src/gun';
import { gorunum, type HamVeri, type Is } from '../../src/model';
import { BEN, denemeVerisi } from '../../src/deneme';
import { aksamSoz } from '../../src/yazi';
import { ekle } from '../../src/tarih';

const B = '2027-01-11', t = (s: string, g = B) => +new Date(`${g}T${s}`), hepsi = { toplanti: true, teslim: true, ekip: true, aksam: true };
const is = (anahtar: string, ek: Partial<Is> = {}): Is => ({ anahtar, yer: { proje: 'p', id: anahtar }, ad: anahtar, ustAd: '', kisi: '', bitti: false, gun: B, teslim: B, planli: false, saat: '', kod: '', altVar: false, basla: '', bittigi: '', ...ek });

describe('bugün bitenler', () => {
  const isle = (o: Gunluk | null, l: Is[], s = '10:00', g = B, uid = 'u') => gunlukIsle(o, l, g, uid, t(s, g));
  it('gün içinde açık görülüp biten sayılır, eskiden bitmiş olan sayılmaz', () => {
    let g = isle(null, [is('a'), is('b'), is('eski', { bitti: true })], '09:00'); expect(g.biten).toEqual([]);
    g = isle(g, [is('a', { bitti: true }), is('b'), is('eski', { bitti: true })]); expect(g.biten).toEqual(['a']);
    g = isle(g, [is('a'), is('b')]); expect(g.biten).toEqual([]); // yeniden açıldı
  });
  it('açılışta dünkü önbellekten sonra gelen bitmişler bugüne sayılmaz', () => {
    let g = isle(null, [is('a'), is('b')], '09:00'); g = isle(g, [is('a', { bitti: true }), is('b')], '09:01'); expect(g.biten).toEqual([]);
    g = isle(g, [is('a', { bitti: true }), is('b', { bitti: true })], '11:00'); expect(g.biten).toEqual(['b']);
  });
  it('widget’tan bitirilen ilk dakikada da sayılır', () => { let g = isle(null, [is('a')], '09:00'); g = isle({ ...g, biten: ['a'] }, [is('a', { bitti: true })], '09:00'); expect(g.biten).toEqual(['a']); expect(isle(g, [is('a', { bitti: true })], '15:00')).toBe(g); });
  it('kişisel işte Pulse’ın kendi bitiş günü esastır', () => { expect(isle(null, [is('k', { bitti: true, bittigi: B }), is('d', { bitti: true, bittigi: ekle(B, -1) })]).biten).toEqual(['k']); });
  it('gün ya da hesap değişince baştan başlar', () => { const g = { ...isle(null, [is('a')], '09:00'), biten: ['a'], bildirilen: ['x'] }; expect(isle(g, [is('a', { bitti: true })], '09:00', ekle(B, 1))).toMatchObject({ biten: [], bildirilen: [], acik: [] }); expect(isle(g, [], '10:00', B, 'baska').uid).toBe('baska'); });
});

describe('ekip bugün', () => {
  const ekip = [{ name: BEN.ad, email: BEN.eposta }, { name: 'Ece Örnek', email: 'ece@ornek.example' }, { name: 'Can Örnek', email: 'can@ornek.example' }, { name: 'Misafir', role: 'guest' }], sonuc = (l: Is[], e: unknown[] = ekip) => ekipBugun(l, e, BEN, B).map((x) => [x.ad, x.is?.ad ?? null, x.dahasi]);
  it('bugünkü iş önce gelir; kendi işim ve misafirler yoktur, boşta olan sona kalır', () => { expect(sonuc([is('geciken', { kisi: 'Ece Örnek', gun: ekle(B, -2) }), is('bugünkü', { kisi: 'Ece Örnek' }), is('ikinci', { kisi: 'ece örnek' }), is('benim', { kisi: BEN.ad })])).toEqual([['Ece', 'bugünkü', 1], ['Can', null, 0]]); });
  it('e-postayla atanmış iş aynı kişiye yazılır, listede olmayan kişi de görünür', () => { expect(sonuc([is('x', { kisi: 'can@ornek.example' }), is('y', { kisi: 'Ali Dış' })])).toEqual([['Ali', 'y', 0], ['Can', 'x', 0], ['Ece', null, 0]]); });
  it('uzak ve başlamamış iş bugünün işi değildir, başlamış olan öyledir', () => { const u = { kisi: 'Ece Örnek', gun: ekle(B, 30) }; expect(sonuc([is('uzak', { ...u, basla: ekle(B, 20) })])[1]).toEqual(['Ece', null, 0]); expect(sonuc([is('süren', { ...u, basla: ekle(B, -3) })])[0]).toEqual(['Ece', 'süren', 0]); });
  it('aynı adlılar soyadının başıyla ayrılır', () => { expect(sonuc([], ['Ece Ak', 'Ece Boz']).map((x) => x[0])).toEqual(['Ece A.', 'Ece B.']); });
  it('bozuk ekip kaydında çökmez', () => { expect(sonuc([], [null, 5, {}, '', { name: null }])).toEqual([]); });
});

describe('bildirimler', () => {
  const v = (): HamVeri => denemeVerisi(B), bak = (saat: string, veri = v(), secim = hepsi, eski: string[] = []) => bildirimler(gorunum(veri, BEN, B), B, t(saat), secim, eski);
  it('toplantıya on dakika kala, bir kez', () => {
    expect(bak('10:19')).toEqual([]); const b = bak('10:20'); expect(b).toEqual([{ anahtar: 't|p1/m1|2027-01-11|10:30', baslik: 'Yerleşim görüşmesi', metin: '10 dakika sonra, saat 10:30\nSahil Konutları' }]);
    expect(bak('10:27:30')[0]!.metin).toMatch(/^3 dakika/); expect(bak('10:22', v(), hepsi, [b[0]!.anahtar])).toEqual([]); expect(bak('10:30')).toEqual([]);
  });
  it('başkasının toplantısı ve kapatılan bildirim gelmez', () => { const x = v(); (x.projeler[0]!.meetings as Record<string, unknown>[])[0]!.participantsUsers = ['Ece Örnek']; expect(bak('10:22', x)).toEqual([]); expect(bak('10:22', v(), { ...hepsi, toplanti: false })).toEqual([]); });
  it('teslim günü sabahı', () => {
    const x = v(); x.projeler[1]!.deadline = B; expect(bak('08:00', x)).toEqual([]); expect(bak('08:30', x)).toEqual([{ anahtar: 'p|p2|2027-01-11', baslik: 'Bugün teslim: Bağ Evleri', metin: 'Şematik Tasarım\n4 açık iş var' }]);
    expect(bak('18:00', x)).toEqual([]); expect(bak('09:00', x, { ...hepsi, teslim: false })).toEqual([]); expect(bak('09:00')).toEqual([]);
  });
});

it('akşam cümleleri', () => {
  expect([aksamMi(t('17:29')), aksamMi(t('17:30')), aksamMi(t('23:59')), aksamMi(t('00:10'))]).toEqual([false, true, true, false]);
  const s = (...a: [number, number, number, boolean]) => { const x = aksamSoz(...a); return [x.baslik?.duz ?? null, x.kapanis && [x.kapanis.duz, x.kapanis.ek].filter(Boolean).join(', ')]; };
  expect(s(4, 2, 3, true)).toEqual(['Bugün dört iş bitirdin.', 'İki iş yarına kaldı, yarın üç iş daha var']); expect(s(4, 0, 0, false)).toEqual(['Ekip bugün dört iş bitirdi.', 'Bugünün işleri tamam']);
  expect(s(0, 1, 0, true)).toEqual([null, 'Bir iş yarına kaldı']); expect(s(0, 0, 1, true)).toEqual([null, 'Yarın bir işin var']); expect(s(0, 0, 0, true)).toEqual([null, null]);
});
