import { describe, expect, it } from 'vitest';
import { coz, ekle, fark, haftaGunu, kisaTarih } from '../../src/tarih';
import { benimIsim, bitirebilir, degistirebilir, dizi, gorunum, ilerleme, kodBul, type Ham, type HamVeri, type Kisi } from '../../src/model';
import { uygula, veriyeUygula, type Islem } from '../../src/islem';
import { projeBul, satirCoz } from '../../src/satir';
import { nabiz } from '../../src/nabiz';
import { BEN, denemeKaynagi, denemeVerisi } from '../../src/deneme';

const B = '2027-01-11'; // Pazartesi
const ben: Kisi = BEN;

describe('tarih', () => {
  it('Pulse’taki tarih biçimlerini okur', () => {
    expect(coz('2027-01-15')).toEqual({ gun: '2027-01-15', saat: '' });
    expect(coz('15.01.2027').gun).toBe('2027-01-15');
    expect(coz(new Date(2027, 0, 15, 14, 30).toISOString())).toEqual({ gun: '2027-01-15', saat: '14:30' });
    expect(coz({ seconds: +new Date(2027, 0, 15, 9) / 1000 })).toEqual({ gun: '2027-01-15', saat: '09:00' });
    for (const x of ['', null, undefined, 'yarın', '2027-02-31', {}]) expect(coz(x).gun).toBe('');
  });
  it('gün hesabı ay, yıl ve yaz saati geçişinde kaymaz', () => {
    expect(ekle('2026-12-31', 1)).toBe('2027-01-01'); expect(ekle('2028-02-28', 1)).toBe('2028-02-29'); expect(fark('2027-04-01', '2027-03-01')).toBe(31);
    expect([haftaGunu(B), haftaGunu('2027-01-17')]).toEqual([0, 6]); expect(kisaTarih('2027-01-02', '2026-12-31')).toBe('2 Ocak'); expect(kisaTarih('2028-01-02', B)).toBe('2 Ocak 2028');
  });
});

describe('Pulse kayıtları', () => {
  it('proje kodu', () => {
    expect(kodBul({ projectCode: '014_ABC', name: 'x' })).toEqual({ kod: 'ABC', no: '014', tam: '014_ABC' });
    expect(kodBul({ projectCode: '001_MYND', name: 'Göl Evi' }).kod).toBe('GÖL'); // Pulse’ın doldurulmamış varsayılanı
    expect(kodBul({ name: 'İnce Uzun Yol Projesi' }).kod).toBe('İUY');
    expect(kodBul({}).kod).toBe('?');
  });
  it('görev, alt görev, toplantı, kişisel iş ve arşiv', () => {
    const v = denemeVerisi(B); v.projeler.push({ id: 'z', name: 'Biten', isFinished: true, objectives: [{ id: 1, text: 'eski' }] }); dizi(v.projeler[0]!.objectives).push({ id: 'mt', text: 'Toplantı: x', isMeetingTask: true, assignee: ben.ad });
    const g = gorunum(v, ben, B); expect(g.projeler.map((p) => p.kod)).toEqual(['SHL', 'BGE', 'ATL', 'KTP', 'KRM']); expect(g.projeler[0]!.asama).toBe('Uygulama Projesi');
    expect(g.isler.some((i) => /eski|Toplantı/.test(i.ad))).toBe(false);
    const alt = g.isler.find((i) => i.ad === 'Cephe malzeme paftası')!; expect([alt.ustAd, alt.yer.ust !== undefined, benimIsim(alt, ben)]).toEqual(['Cephe', true, true]);
    expect(benimIsim(g.isler.find((i) => i.ad === 'Cephe')!, ben)).toBe(false);
    expect(g.toplantilar.map((t) => [t.saat, t.benim])).toEqual([['10:30', true], ['15:00', true]]);
    expect(g.isler.find((i) => i.yer.proje === null)!.saat).toBe('14:30');
  });
  it('ekip listesindeki ad Google adından farklı olsa da görev benimdir', () => {
    const v: HamVeri = { projeler: [{ id: 'a', name: 'A', objectives: [{ id: '1', text: 'x', assignee: 'Deniz Ö.' }] }], kisisel: null, ayar: null, ekip: [] };
    expect(benimIsim(gorunum(v, { ...ben, adlar: [ben.ad, 'Deniz Ö.'] }, B).isler[0]!, { ...ben, adlar: [ben.ad, 'Deniz Ö.'] })).toBe(true);
  });
  it('bozuk kayıtlarda çökmez', () => {
    const v = { projeler: [{ id: 'a' }, { id: 'b', name: null, objectives: [null, {}, 'x', { subTasks: 'yok' }], meetings: {}, deadline: {} }], kisisel: { todos: null }, ayar: { phases: 'x' }, ekip: [null, 'a@b.example', {}] } as unknown as HamVeri;
    expect(gorunum(v, ben, B).isler).toHaveLength(2);
  });
  it('ilerleme Pulse ile aynı hesaplanır', () => {
    expect(ilerleme([])).toBe(0); expect(ilerleme([{ isCompleted: true }, { isCompleted: false }, { subTasks: [{ isCompleted: true }, {}] }])).toBe(50); expect(ilerleme([{ isCompleted: true, subTasks: [{}] }])).toBe(0);
  });
});

describe('işlemler', () => {
  const l = (): Ham[] => [{ id: '1', text: 'a', deadline: '2027-01-01', gizli: { k: 1 } }, { id: 2, text: 'b', subTasks: [{ id: '21', text: 'ba' }, { id: '22', text: 'bb' }] }, { text: 'kimliksiz' }];
  const yer = (id: string, ust?: string) => ({ proje: 'p', id, ...(ust ? { ust } : {}) });
  const hepsi: [string, Islem][] = [
    ['bitir', { tur: 'bitir', yer: yer('1'), deger: true }], ['alt görevi bitir', { tur: 'bitir', yer: yer('22', '2'), deger: true }], ['tarih', { tur: 'tarih', yer: yer('1'), deger: '2027-02-02' }],
    ['sil', { tur: 'sil', yer: yer('1') }], ['alt görevi sil', { tur: 'sil', yer: yer('21', '2') }], ['kimliksizi sil', { tur: 'sil', yer: yer('~2~kimliksiz') }], ['ekle', { tur: 'ekle', proje: 'p', kayit: { id: '9', text: 'yeni' } }], ['alt görev ekle', { tur: 'ekle', proje: 'p', ust: '2', kayit: { id: '9', text: 'yeni' } }],
  ];
  it.each(hepsi)('%s: yalnız ilgili satır değişir, geri alınır, kaynak dizi bozulmaz', (_, i) => {
    const a = l(), s = uygula(a, {}, i)!, y = s.liste!; expect(a).toEqual(l()); expect(y).not.toEqual(a); expect(s.plan).toBeNull();
    expect(y.filter((x) => a.includes(x)).length).toBeGreaterThanOrEqual(2); // öbür satırlar aynı nesne
    const g = uygula(y, {}, s.ters)!.liste!; if (i.tur === 'tarih') expect(g[0]!.deadline).toBe('2027-01-01'); else if (i.tur === 'bitir') expect(dizi(g[1]!.subTasks).concat(g).some((x) => x.isCompleted)).toBe(false); else expect(g).toEqual(a);
  });
  it('olmayan görevde null, ikinci kez eklemede null', () => {
    expect(uygula(l(), {}, { tur: 'sil', yer: yer('77') })).toBeNull(); expect(uygula(l(), {}, { tur: 'bitir', yer: yer('77', '2'), deger: true })).toBeNull(); expect(uygula(l(), {}, { tur: 'ekle', proje: 'p', kayit: { id: '1' } })).toBeNull(); expect(uygula(l(), {}, { tur: 'ekle', proje: 'p', ust: '5', kayit: { id: '9' } })).toBeNull();
  });
  it('araya başkasının değişikliği girerse o da kalır', () => {
    const s = uygula(l(), {}, { tur: 'sil', yer: yer('1') })!, baskasi = [...s.liste!, { id: '5', text: 'başkasının işi' }];
    expect(uygula(baskasi, {}, s.ters)!.liste!.map((x) => x.text)).toEqual(['a', 'b', 'kimliksiz', 'başkasının işi']);
  });
});

describe('Kişisel Alan (Pulse v7): ajanda', () => {
  const g = (id: string, deadline: string, assignee = ben.ad): Ham => ({ id, text: id, assignee, deadline, subTasks: [{ id: id + 'a', text: id + 'a', assignee: ben.ad }] });
  const v = (plan: unknown, todos: Ham[] = [], gorevler = [g('1', '2027-01-20')]): HamVeri => ({ projeler: [{ id: 'p', name: 'P', projectCode: '101_SHL', objectives: gorevler }], kisisel: { todos, plan, notes: 'not', focus: { d: B, k: [] } }, ayar: null, ekip: [] });
  const is = (x: HamVeri, ad: string) => { const i = gorunum(x, ben, B).isler.find((y) => y.ad === ad)!; return [i.gun, i.saat, i.planli]; };
  it('bugüne planlanan görev bugün görünür; planlanmayan teslim gününde durur', () => {
    expect(is(v({ 't|p|1': { d: B, h: 15.5 }, 't|p|1|1a': { d: '2027-01-13', h: null } }), '1')).toEqual([B, '15:30', true]); expect(is(v({ 't|p|1|1a': { d: '2027-01-13', h: null } }), '1a')).toEqual(['2027-01-13', '', true]);
    expect(is(v(undefined), '1')).toEqual(['2027-01-20', '', false]); expect(is(v({ 't|p|1': { d: '2027-01-05', h: 9 } }), '1')).toEqual(['2027-01-20', '', false]); // geçmiş plan teslimi öne çekmez
    expect(is(v({ 't|p|1': { d: '2027-01-25', h: null } }), '1')).toEqual(['2027-01-20', '', false]); // teslimden sonraya planlanmış: teslim günü unutturulmaz
    expect(is(v({ 't|p|1': { d: B, h: null } }, [], [g('1', '2027-01-08')]), '1')).toEqual([B, '', true]);
  });
  it('kişisel iş: günü plannedDate, eski kayıt bugün, boşsa tarihsiz', () => {
    const x = v({ 'd|a': { d: '2027-01-12', h: 14 } }, [{ id: 'a', text: 'a', plannedDate: '2027-01-12', remindAt: '14:45' }, { id: 'b', text: 'b' }, { id: 'c', text: 'c', plannedDate: '' }]);
    expect([is(x, 'a'), is(x, 'b'), is(x, 'c')]).toEqual([['2027-01-12', '14:45', true], [B, '', true], ['', '', true]]);
  });
  it('kişisel işlemler günü hem işte hem ajandada değiştirir, notlara ve odağa dokunmaz', () => {
    const x = v({ 'd|a': { d: B, h: 14 }, baska: { eski: 1 } }, [{ id: 'a', text: 'a', plannedDate: B, remindAt: '14:00' }]), yer = { proje: null, id: 'a' };
    const e = veriyeUygula(x, { tur: 'tarih', yer, deger: '2027-01-12' })!; expect(e.veri.kisisel).toEqual({ ...x.kisisel, todos: [{ id: 'a', text: 'a', plannedDate: '2027-01-12', remindAt: '14:00' }], plan: { 'd|a': { d: '2027-01-12', h: 14 }, baska: { eski: 1 } } }); expect(veriyeUygula(e.veri, e.ters)!.veri).toEqual(x);
    const s = veriyeUygula(x, { tur: 'sil', yer })!; expect(s.veri.kisisel).toMatchObject({ todos: [], plan: { baska: { eski: 1 } }, notes: 'not' }); expect(veriyeUygula(s.veri, s.ters)!.veri).toEqual(x);
    const b = veriyeUygula(x, { tur: 'bitir', yer, deger: true })!.veri.kisisel!; expect(dizi(b.todos)[0]).toMatchObject({ isCompleted: true, completedAt: expect.any(Number) }); expect(b.plan).toEqual(x.kisisel!.plan);
    const y = veriyeUygula(x, { tur: 'ekle', proje: null, sira: 0, kayit: { id: 'n', text: 'n', plannedDate: B }, plan: { d: B, h: 9 } })!; expect(dizi(y.veri.kisisel!.todos).map((t) => t.id)).toEqual(['n', 'a']); expect(veriyeUygula(y.veri, y.ters)!.veri).toEqual(x);
  });
  it('görevi ajandada kaydırmak projedeki son tarihe dokunmaz', () => {
    const x = v({ 't|p|1': { d: B, h: 10 } }), s = veriyeUygula(x, { tur: 'plan', yer: { proje: 'p', id: '1' }, deger: { d: '2027-01-12', h: null } })!; expect(s.veri.projeler).toBe(x.projeler); expect(s.veri.kisisel!.plan).toEqual({ 't|p|1': { d: '2027-01-12', h: null } }); expect(veriyeUygula(s.veri, s.ters)!.veri).toEqual(x);
    const sil = veriyeUygula(x, { tur: 'sil', yer: { proje: 'p', id: '1' } })!; expect(sil.veri.kisisel!.plan).toEqual({}); expect(veriyeUygula(sil.veri, sil.ters)!.veri).toEqual(x);
  });
  it('yetki: başkasının görevini yalnız yönetici tamamlar', () => {
    const l = gorunum(v({}, [], [g('1', B, 'Ece Örnek')]), ben, B).isler, bas = l.find((i) => i.ad === '1')!, kendi = l.find((i) => i.ad === '1a')!, r = (rol: string) => ({ ...ben, rol });
    expect(['admin', 'editor', 'freelancer', 'guest'].map((k) => [bitirebilir(bas, r(k)), bitirebilir(kendi, r(k)), degistirebilir(bas, r(k)), degistirebilir(kendi, r(k))])).toEqual([[true, true, true, true], [false, true, true, true], [false, true, false, true], [false, false, false, false]]);
    const e = gorunum(v({}, [], [g('1', B, 'DENIZ')]), ben, B).isler[0]!; expect(benimIsim(e, ben)).toBe(true); // e-postanın başıyla atanmış
  });
});

describe('tek satırdan görev', () => {
  const p = gorunum(denemeVerisi(B), ben, B).projeler, c = (s: string) => { const r = satirCoz(s, p, B, null); return [r.ad, r.proje?.kod ?? '', r.gun, r.saat]; };
  it.each([
    ['Elektrik projesini sor #SHL yarın 15:00', 'Elektrik projesini sor', 'SHL', '2027-01-12', '15:00'],
    ['#101 kat planı cuma', 'kat planı', 'SHL', '2027-01-15', ''],
    ['Şantiye #bağ pazartesi', 'Şantiye', 'BGE', '2027-01-18', ''],
    ['Maket haftaya salı', 'Maket', '', '2027-01-19', ''],
    ['Rapor 5 Şubat #atl', 'Rapor', 'ATL', '2027-02-05', ''],
    ['Rapor 05.02 saat 9:30', 'Rapor', '', '2027-02-05', '09:30'],
    ['ÇARŞAMBA toplantı notu', 'toplantı notu', '', '2027-01-13', ''],
    ['Kot 12.50 olacak', 'Kot 12.50 olacak', '', B, ''],
    ['Kapı 10.5 cm kaysın', 'Kapı 10.5 cm kaysın', '', B, ''],
    ['Bugünkü çizimler', 'Bugünkü çizimler', '', B, ''],
    ['Işık İzni yarın', 'Işık İzni', '', '2027-01-12', ''],
    ['İş 3 aralık 2027', 'İş', '', '2027-12-03', ''],
  ])('%s', (s, ...b) => expect(c(s)).toEqual(b));
  it('bilinmeyen kod yazıda kalır ve bildirilir', () => { const r = satirCoz('x #YOK', p, B, null); expect([r.bilinmeyen, r.proje]).toEqual(['YOK', null]); });
  it('seçili proje varsayılandır', () => expect(satirCoz('x', p, B, p[1]!).proje!.kod).toBe('BGE'));
  it('proje arama', () => { expect(projeBul('sahil', p)!.kod).toBe('SHL'); expect(projeBul('k', p)).toBeNull(); expect(projeBul('', p)).toBeNull(); });
});

it('nabız: vuruşlar çizimin içinde, geçmiş ilk günde toplanır', () => {
  const n = nabiz([...Array(12).fill({ gun: B }), { gun: '2026-01-01' }, { gun: '' }, { gun: '2030-01-01' }], [{ gun: '2027-01-14', kod: 'A' }, { gun: '2027-01-14', kod: 'B' }, { gun: '2027-01-15', kod: 'C' }], B, 328, 15);
  const y = [...n.yol.matchAll(/[ML][\d.]+ ([\d.]+)/g)].map((m) => +m[1]!); expect(Math.min(...y)).toBeGreaterThanOrEqual(19); expect(n.gecmis.match(/M/g)).toHaveLength(1); expect(n.yazilar.filter((x) => x.tur === 'teslim').map((x) => x.t)).toEqual(['A +1']);
});

it('deneme kaynağı: yaz, geri al', async () => {
  const k = denemeKaynagi(B); let v!: HamVeri; k.dinle((h) => { v = h.veri; }); const once = structuredClone(v), i = gorunum(v, ben, B).isler[0]!;
  const t = await k.yaz({ tur: 'sil', yer: i.yer }); expect(gorunum(v, ben, B).isler.some((x) => x.ad === i.ad)).toBe(false); await k.yaz(t); expect(v).toEqual(once);
  await expect(k.yaz({ tur: 'sil', yer: { proje: 'p1', id: 'yok' } })).rejects.toThrow('artık yok');
});
